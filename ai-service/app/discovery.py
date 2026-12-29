"""Discovery engine untuk mencari kandidat situs tiruan dari brand apa pun.

Sumber kandidat (modular & pluggable):
1. DuckDuckGo Web Search (gratis, tanpa API key, tanpa memakan kuota Gemini)
2. Typosquat generator + live DNS check (menangkap domain baru sebelum terindeks)
3. Gemini Google Search Grounding (dengan resolve redirect vertexaisearch)
4. Opsional Serper.dev (jika SERPER_API_KEY diisi)
5. Certificate Transparency logs via crt.sh
"""

import asyncio
import ipaddress
import re
import socket
import xml.etree.ElementTree as ET
from urllib.parse import urlparse

import httpx

from app.config import get_settings
from app.schemas import BrandProfile, CheckType, DiscoveredCandidate

NOISE_DOMAINS = {
    "google.com",
    "google.co.id",
    "duckduckgo.com",
    "youtube.com",
    "wikipedia.org",
    "linkedin.com",
    "twitter.com",
    "x.com",
    "facebook.com",
    "instagram.com",
    "tiktok.com",
    "pinterest.com",
    "reddit.com",
    "quora.com",
    "kompas.com",
    "detik.com",
    "tribunnews.com",
    "cnnindonesia.com",
    "tempo.co",
    "kumparan.com",
    "liputan6.com",
}

ALT_TLDS = [".com", ".id", ".co.id", ".my.id", ".shop", ".store", ".online", ".site"]
SCAM_SUFFIXES = ["promo", "official", "store", "id", "cod", "diskon", "outlet", "shop"]


def _clean_placeholder(val: str | None) -> str:
    s = (val or "").strip()
    return "" if s.lower() == "string" else s


def extract_domain(url_or_domain: str) -> str:
    raw = _clean_placeholder(url_or_domain).lower()
    if not raw or "." not in raw:
        return ""
    if "://" not in raw:
        raw = f"https://{raw}"
    host = (urlparse(raw).hostname or "").lower()
    if host.startswith("www."):
        host = host[4:]
    return host


def _all_excluded_domains(brand: BrandProfile) -> set[str]:
    excluded = set(NOISE_DOMAINS)
    if brand.official_url:
        d = extract_domain(brand.official_url)
        if d:
            excluded.add(d)
    for d in brand.official_domains + brand.ignored_domains:
        ed = extract_domain(d)
        if ed:
            excluded.add(ed)
    return excluded


def _is_excluded(host: str, excluded: set[str]) -> bool:
    h = host.lower().removeprefix("www.")
    return any(h == ex or h.endswith(f".{ex}") for ex in excluded)


def _split_domain(domain: str) -> tuple[str, str]:
    """Pisahkan label utama dan TLD (mendukung .co.id / .my.id / .com)."""
    parts = domain.split(".")
    if len(parts) >= 3 and parts[-2] in ("co", "my", "or", "ac", "go", "web", "biz"):
        return ".".join(parts[:-2]), "." + ".".join(parts[-2:])
    if len(parts) >= 2:
        return ".".join(parts[:-1]), "." + parts[-1]
    return domain, ".com"


def generate_typosquat_domains(brand: BrandProfile, max_variants: int = 80) -> list[str]:
    """Hasilkan variasi typosquat & keyword scam dari domain resmi + nama brand."""
    seeds: list[str] = []
    if brand.official_url:
        d = extract_domain(brand.official_url)
        if d:
            seeds.append(d)
    for d in brand.official_domains:
        ed = extract_domain(d)
        if ed and ed not in seeds:
            seeds.append(ed)

    slug = re.sub(r"[^a-z0-9]", "", brand.brand_name.lower())
    if not seeds and slug:
        seeds.append(f"{slug}.com")

    candidates: list[str] = []
    seen: set[str] = set()

    def add(dom: str):
        dom = dom.strip(".-").lower()
        if dom and "." in dom and dom not in seen:
            seen.add(dom)
            candidates.append(dom)

    for seed in seeds:
        base, tld = _split_domain(seed)
        clean_base = re.sub(r"[^a-z0-9-]", "", base)
        if len(clean_base) < 3:
            continue

        for alt in ALT_TLDS:
            if alt != tld:
                add(f"{clean_base}{alt}")

        for i in range(1, min(len(clean_base), 12)):
            add(f"{clean_base[:i]}{clean_base[i + 1:]}{tld}")

        for i in range(min(len(clean_base) - 1, 10)):
            if clean_base[i] != clean_base[i + 1]:
                swapped = (
                    clean_base[:i] + clean_base[i + 1] + clean_base[i] + clean_base[i + 2:]
                )
                add(f"{swapped}{tld}")

        if "c" in clean_base:
            add(f"{clean_base.replace('c', 'k', 1)}{tld}")
        if "k" in clean_base:
            add(f"{clean_base.replace('k', 'c', 1)}{tld}")

        for kw in SCAM_SUFFIXES:
            add(f"{clean_base}-{kw}{tld}")
            add(f"{clean_base}-{kw}.com")
            add(f"{clean_base}{kw}.com")
            if kw in ("promo", "official", "diskon"):
                add(f"{kw}-{clean_base}.com")

    if slug and len(slug) >= 3:
        for alt in (".com", ".id", ".co.id", ".store", ".shop"):
            add(f"{slug}{alt}")
        for kw in ("promo", "official", "store", "diskon", "cod", "shop"):
            add(f"{slug}-{kw}.com")
            add(f"{slug}-{kw}.id")
            add(f"{slug}{kw}.com")

    excluded = _all_excluded_domains(brand)
    return [c for c in candidates if not _is_excluded(c, excluded)][:max_variants]


def _resolve_public_ip(host: str) -> str | None:
    """Resolve DNS dan hanya kembalikan IP publik (blokir IP internal/private)."""
    try:
        infos = socket.getaddrinfo(host, 443, type=socket.SOCK_STREAM)
        for info in infos:
            ip_str = info[4][0]
            ip_obj = ipaddress.ip_address(ip_str)
            if ip_obj.is_global:
                return ip_str
    except OSError:
        return None
    return None


async def discover_typosquats(brand: BrandProfile, max_variants: int = 80) -> list[DiscoveredCandidate]:
    """Cek DNS live secara paralel untuk domain typosquat yang aktif."""
    domains = generate_typosquat_domains(brand, max_variants=max_variants)
    sem = asyncio.Semaphore(20)

    async def check_one(dom: str) -> DiscoveredCandidate | None:
        async with sem:
            ip = await asyncio.to_thread(_resolve_public_ip, dom)
            if ip:
                return DiscoveredCandidate(
                    url=f"https://{dom}/",
                    host=dom,
                    discovered_via="typosquat",
                    ip_address=ip,
                    snippet=f"Live DNS typosquat domain ({ip})",
                )
            return None

    checked = await asyncio.gather(*(check_one(d) for d in domains))
    return [c for c in checked if c is not None]


async def discover_via_bing_rss(
    brand: BrandProfile,
    checks: list[CheckType],
    limit: int = 12,
) -> list[DiscoveredCandidate]:
    """Pencarian web gratis lewat Bing RSS (cepat, tanpa API key, tidak diblokir ISP Indonesia)."""
    excluded = _all_excluded_domains(brand)
    official_ex = " ".join(
        f"-site:{extract_domain(d)}"
        for d in ([brand.official_url] if brand.official_url else []) + brand.official_domains
        if extract_domain(d)
    )
    clean_kws = [_clean_placeholder(k) for k in brand.product_keywords if _clean_placeholder(k)]
    kw_part = f" {clean_kws[0]}" if clean_kws else ""

    queries: list[str] = []
    if "fake_shops" in checks:
        queries.append(f"{brand.brand_name}{kw_part} promo diskon store {official_ex}".strip())
        queries.append(f"{brand.brand_name} official store online {official_ex}".strip())
    if "marketplace_listings" in checks:
        queries.append(f"{brand.brand_name} shopee tokopedia lazada blibli")

    brand_token = re.sub(r"[^a-z0-9]", "", brand.brand_name.lower())
    out: list[DiscoveredCandidate] = []
    seen_hosts: set[str] = set()
    headers = {
        "User-Agent": (
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
            "AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36"
        )
    }

    try:
        async with httpx.AsyncClient(timeout=15.0, follow_redirects=True) as client:
            for q in queries:
                resp = await client.get(
                    "https://www.bing.com/search",
                    params={"format": "rss", "q": q},
                    headers=headers,
                )
                if resp.status_code != 200 or "<item>" not in resp.text:
                    continue
                try:
                    root = ET.fromstring(resp.text)
                except ET.ParseError:
                    continue
                for item in root.findall(".//item"):
                    url = (item.findtext("link") or "").strip()
                    title = (item.findtext("title") or "").strip()
                    desc = (item.findtext("description") or "").strip()
                    if not url.startswith(("http://", "https://")):
                        continue
                    # Filter relevansi: judul, deskripsi, atau URL harus menyebut nama brand
                    haystack = re.sub(r"[^a-z0-9]", "", f"{title} {desc} {url}".lower())
                    if brand_token and brand_token not in haystack:
                        continue
                    host = extract_domain(url)
                    if not host or host in seen_hosts or _is_excluded(host, excluded):
                        continue
                    seen_hosts.add(host)
                    out.append(
                        DiscoveredCandidate(
                            url=url,
                            host=host,
                            discovered_via="bing_search",
                            snippet=title[:160] or f"Web search hit for '{brand.brand_name}'",
                        )
                    )
                    if len(out) >= limit:
                        return out
    except Exception:
        return out
    return out


async def discover_crt_sh(brand: BrandProfile, limit: int = 15) -> list[DiscoveredCandidate]:
    """Cari domain yang punya sertifikat SSL baru mengandung nama brand lewat crt.sh."""
    slug = re.sub(r"[^a-z0-9]", "", brand.brand_name.lower())
    if len(slug) < 5:  # slug terlalu pendek (<5 huruf) sering timeout di crt.sh
        return []
    excluded = _all_excluded_domains(brand)
    found: list[DiscoveredCandidate] = []
    seen: set[str] = set()
    try:
        async with httpx.AsyncClient(timeout=8.0) as client:
            resp = await client.get(
                "https://crt.sh/",
                params={"q": f"%{slug}%", "output": "json"},
                headers={"User-Agent": "BeepsAI-BrandProtection/1.0"},
            )
            if resp.status_code != 200:
                return []
            rows = resp.json()
    except Exception:
        return []

    for row in rows[:200]:
        names = str(row.get("name_value", "")).splitlines()
        for raw_name in names:
            host = raw_name.strip().lower().lstrip("*.")
            if not host or "." not in host or " " in host:
                continue
            if host in seen or _is_excluded(host, excluded):
                continue
            seen.add(host)
            found.append(
                DiscoveredCandidate(
                    url=f"https://{host}/",
                    host=host,
                    discovered_via="crt_sh",
                    snippet="Ditemukan di Certificate Transparency logs (crt.sh)",
                )
            )
            if len(found) >= limit:
                return found
    return found


async def _resolve_grounding_redirect(client: httpx.AsyncClient, uri: str) -> str:
    """Resolve URL redirect bawaan Gemini Grounding (vertexaisearch) ke URL tujuan asli."""
    if "vertexaisearch.cloud.google.com" not in uri:
        return uri
    try:
        r = await client.head(uri, follow_redirects=False, timeout=5.0)
        loc = r.headers.get("location")
        if loc and loc.startswith(("http://", "https://")):
            return loc
    except Exception:
        pass
    return ""


async def discover_via_gemini_search(
    brand: BrandProfile,
    checks: list[CheckType],
    limit: int = 10,
) -> list[DiscoveredCandidate]:
    """Cari kandidat situs menggunakan Google Search Grounding bawaan Gemini."""
    s = get_settings()
    if not s.gemini_api_key or s.gemini_api_key.startswith("isi_"):
        return []

    excluded = _all_excluded_domains(brand)
    official_hint = ", ".join(brand.official_domains) or (brand.official_url or "")
    clean_kws = [_clean_placeholder(k) for k in brand.product_keywords if _clean_placeholder(k)]
    endpoint = (
        f"https://generativelanguage.googleapis.com/v1beta/models/{s.gemini_model}:generateContent"
    )
    prompt = (
        f"Cari di Google toko online, situs webshop, atau halaman yang menjual produk merek '{brand.brand_name}' "
        f"(negara target: {brand.country_code.upper()}) selain domain resmi {official_hint or '-'}. "
        f"Kata kunci produk: {', '.join(clean_kws[:5]) or '-'}. "
        f"Sebutkan URL lengkap kandidat yang ditemukan."
    )
    payload = {
        "contents": [{"parts": [{"text": prompt}]}],
        "tools": [{"google_search": {}}],
        "generationConfig": {"temperature": 0.1},
    }

    raw_urls: list[tuple[str, str]] = []
    try:
        async with httpx.AsyncClient(timeout=20.0) as client:
            resp = await client.post(endpoint, params={"key": s.gemini_api_key}, json=payload)
            if resp.status_code != 200:
                return []
            data = resp.json()

            cand = (data.get("candidates") or [{}])[0]
            gm = cand.get("groundingMetadata") or {}
            for chunk in gm.get("groundingChunks") or []:
                web = chunk.get("web") or {}
                uri = web.get("uri")
                title = web.get("title") or ""
                if uri and uri.startswith(("http://", "https://")):
                    resolved = await _resolve_grounding_redirect(client, uri)
                    if resolved:
                        raw_urls.append((resolved, title))

            parts = (cand.get("content") or {}).get("parts") or []
            full_text = " ".join(p.get("text", "") for p in parts if isinstance(p, dict))
            for match in re.findall(r"https?://[^\s\)\]>\"']+", full_text):
                raw_urls.append((match.rstrip(".,;:"), "Gemini Search result"))
    except Exception:
        return []

    out: list[DiscoveredCandidate] = []
    seen_hosts: set[str] = set()
    for url, snippet in raw_urls:
        host = extract_domain(url)
        if not host or host in seen_hosts or _is_excluded(host, excluded):
            continue
        seen_hosts.add(host)
        out.append(
            DiscoveredCandidate(
                url=url,
                host=host,
                discovered_via="gemini_search",
                snippet=snippet[:160],
            )
        )
        if len(out) >= limit:
            break
    return out


async def discover_via_serper(brand: BrandProfile, limit: int = 10) -> list[DiscoveredCandidate]:
    """Opsional: jika SERPER_API_KEY diisi, ambil hasil Google SERP mentah."""
    s = get_settings()
    if not s.serper_api_key:
        return []

    excluded = _all_excluded_domains(brand)
    ex_query = " ".join(f"-site:{extract_domain(d)}" for d in brand.official_domains if extract_domain(d))
    clean_kws = [_clean_placeholder(k) for k in brand.product_keywords if _clean_placeholder(k)]
    queries = [
        f'"{brand.brand_name}" (promo OR diskon OR cod OR official OR outlet) {ex_query}'.strip(),
    ]
    if clean_kws:
        queries.append(f'"{brand.brand_name}" "{clean_kws[0]}" {ex_query}'.strip())

    out: list[DiscoveredCandidate] = []
    seen: set[str] = set()
    try:
        async with httpx.AsyncClient(timeout=15.0) as client:
            for q in queries:
                resp = await client.post(
                    "https://google.serper.dev/search",
                    headers={"X-API-KEY": s.serper_api_key, "Content-Type": "application/json"},
                    json={"q": q, "gl": brand.country_code.lower(), "num": 10},
                )
                if resp.status_code != 200:
                    continue
                for item in resp.json().get("organic") or []:
                    link = item.get("link") or ""
                    host = extract_domain(link)
                    if not host or host in seen or _is_excluded(host, excluded):
                        continue
                    seen.add(host)
                    out.append(
                        DiscoveredCandidate(
                            url=link,
                            host=host,
                            discovered_via="serper_search",
                            snippet=(item.get("snippet") or item.get("title") or "")[:160],
                        )
                    )
                    if len(out) >= limit:
                        return out
    except Exception:
        return out
    return out


async def discover_candidates(
    brand: BrandProfile,
    checks: list[CheckType],
    max_candidates: int = 10,
) -> list[DiscoveredCandidate]:
    """Jalankan semua sumber discovery secara paralel, gabungkan, dan deduplikasi per host."""
    tasks = []
    if "fake_shops" in checks or "marketplace_listings" in checks:
        tasks.append(discover_via_bing_rss(brand, checks, limit=max_candidates))
        tasks.append(discover_via_serper(brand, limit=max_candidates))
        tasks.append(discover_via_gemini_search(brand, checks, limit=max_candidates))
    if "typosquat_domains" in checks:
        tasks.append(discover_typosquats(brand, max_variants=60))
    if "crt_subdomains" in checks:
        tasks.append(discover_crt_sh(brand, limit=max_candidates))

    if not tasks:
        return []

    batches = await asyncio.gather(*tasks, return_exceptions=True)
    valid_batches = [list(b) for b in batches if isinstance(b, list) and b]
    merged: list[DiscoveredCandidate] = []
    seen_hosts: set[str] = set()
    excluded = _all_excluded_domains(brand)

    # Round-robin agar semua sumber (typosquat, bing_search, crt_sh, dll) terwakili seimbang
    idx = 0
    while len(merged) < max_candidates and valid_batches:
        added_this_round = False
        for batch in valid_batches:
            if idx < len(batch):
                item = batch[idx]
                added_this_round = True
                if item.host not in seen_hosts and not _is_excluded(item.host, excluded):
                    seen_hosts.add(item.host)
                    merged.append(item)
                    if len(merged) >= max_candidates:
                        return merged
        if not added_this_round:
            break
        idx += 1
    return merged
