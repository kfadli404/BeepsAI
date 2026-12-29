"""Safe Public Web Crawler (Playwright) dengan SSRF Guard berbasis IP & ekstraktor sinyal halaman."""

import asyncio
import base64
import hashlib
import ipaddress
import re
import socket
import sys
import time
from urllib.parse import urlparse

from app.config import get_settings

TEXT_LIMIT = 6000


class UnsafeUrlError(ValueError):
    pass


def validate_public_url(url: str) -> tuple[str, str]:
    """Validasi URL hanya http/https dan resolve ke IP publik (blokir localhost/private/metadata)."""
    raw = (url or "").strip()
    if "://" not in raw:
        raw = f"https://{raw}"
    parsed = urlparse(raw)
    if parsed.scheme not in ("http", "https"):
        raise UnsafeUrlError(f"Skema tidak diizinkan: {parsed.scheme}")
    host = (parsed.hostname or "").strip().lower()
    if not host or host in ("localhost", "metadata.google.internal"):
        raise UnsafeUrlError(f"Host tidak diizinkan: {host}")

    try:
        infos = socket.getaddrinfo(host, parsed.port or (443 if parsed.scheme == "https" else 80), type=socket.SOCK_STREAM)
    except OSError as e:
        raise UnsafeUrlError(f"DNS gagal untuk {host}: {e}") from e

    public_ip = None
    for info in infos:
        ip_str = info[4][0]
        ip_obj = ipaddress.ip_address(ip_str)
        if not ip_obj.is_global:
            raise UnsafeUrlError(f"IP non-publik diblokir ({host} -> {ip_str})")
        if public_ip is None:
            public_ip = ip_str

    if not public_ip:
        raise UnsafeUrlError(f"Tidak ada IP publik valid untuk {host}")
    return raw, public_ip


def extract_page_signals(text: str, html_or_links: str = "") -> list[str]:
    """Ekstrak sinyal heuristik umum situs scam/tiruan (termasuk pola lokal Indonesia)."""
    combined = f"{text}\n{html_or_links}".lower()
    signals: list[str] = []

    if re.search(r"\b(cod|bayar di tempat|cash on delivery)\b", combined):
        signals.append("cod-payment-claim")
    if re.search(r"(diskon|potongan|sale|off)\s*(5[0-9]|6[0-9]|7[0-9]|8[0-9]|9[0-9])\s*%|cuci gudang|flash\s*sale", combined):
        signals.append("extreme-discount")
    if re.search(r"wa\.me/|api\.whatsapp\.com|whatsapp|hubungi wa|chat wa", combined):
        signals.append("whatsapp-checkout")
    if re.search(r"official\s*store|situs\s*resmi|gudang\s*pusat|distributor\s*resmi|100%\s*original", combined):
        signals.append("official-claim")
    if re.search(r"hari ini saja|terbatas|sebelum kehabisan|sisa\s*\d+|promo berakhir", combined):
        signals.append("urgency-tactic")
    if re.search(r"transfer\s*manual|rekening\s*pribadi|wire\s*transfer", combined):
        signals.append("direct-transfer-only")

    prices = re.findall(r"rp\.?\s?\d{1,3}(?:[.,]\d{3})+", combined)
    if prices:
        unique_prices = list(dict.fromkeys(prices[:5]))
        signals.append(f"prices:{','.join(unique_prices)}")

    return signals


def _crawl_sync(url: str, timeout_ms: int) -> dict:
    from playwright.sync_api import sync_playwright

    started = time.perf_counter()
    result = {
        "url": url,
        "final_url": url,
        "status": "UNREACHABLE",
        "http_status": None,
        "ip_address": None,
        "title": None,
        "text": "",
        "page_signals": [],
        "screenshot_base64": None,
        "screenshot_sha256": None,
        "error": None,
    }

    try:
        clean_url, ip_addr = validate_public_url(url)
        result["url"] = clean_url
        result["ip_address"] = ip_addr
    except UnsafeUrlError as e:
        result["error"] = str(e)
        result["duration_ms"] = int((time.perf_counter() - started) * 1000)
        return result

    if sys.platform == "win32":
        asyncio.set_event_loop_policy(asyncio.WindowsProactorEventLoopPolicy())

    with sync_playwright() as p:
        browser = p.chromium.launch(headless=True)
        try:
            ctx = browser.new_context(
                viewport={"width": 1280, "height": 800},
                user_agent=(
                    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
                    "AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36"
                ),
            )

            # Blokir request ke IP private/loopback (anti-SSRF saat redirect atau sub-resource)
            def ssrf_route(route):
                req_url = route.request.url
                scheme = urlparse(req_url).scheme
                if scheme in ("data", "about", "blob"):
                    route.continue_()
                    return
                if route.request.resource_type in ("media", "font"):
                    route.abort()
                    return
                host = (urlparse(req_url).hostname or "").lower()
                if host in ("localhost", "127.0.0.1", "0.0.0.0", "169.254.169.254", "metadata.google.internal"):
                    route.abort()
                    return
                route.continue_()

            ctx.route("**/*", ssrf_route)
            page = ctx.new_page()
            resp = page.goto(clean_url, wait_until="domcontentloaded", timeout=timeout_ms)
            try:
                page.wait_for_load_state("networkidle", timeout=4000)
            except Exception:
                pass

            status = resp.status if resp else None
            result["http_status"] = status
            result["final_url"] = page.url

            if status is None or status >= 400:
                result["error"] = f"HTTP {status}"
            else:
                png_bytes = page.screenshot(type="png", full_page=False)
                text = (page.inner_text("body") or "")[:TEXT_LIMIT]
                links = " ".join(page.eval_on_selector_all("a[href]", "els => els.slice(0, 40).map(e => e.href)") or [])
                result["status"] = "OK"
                result["title"] = page.title()
                result["text"] = text
                result["page_signals"] = extract_page_signals(text, links)
                result["screenshot_sha256"] = hashlib.sha256(png_bytes).hexdigest()
                result["screenshot_base64"] = base64.b64encode(png_bytes).decode("ascii")
        except Exception as e:
            result["error"] = f"{type(e).__name__}: {e}"[:280]
        finally:
            browser.close()

    result["duration_ms"] = int((time.perf_counter() - started) * 1000)
    return result


async def crawl_url(url: str, timeout_ms: int | None = None) -> dict:
    s = get_settings()
    return await asyncio.to_thread(_crawl_sync, url, timeout_ms or s.crawl_timeout_ms)
