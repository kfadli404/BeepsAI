"""Skor kemiripan nama domain (tanpa membuka situs, tanpa AI).

Aturan mengikuti desain Figma. Skor maksimal 100 dari empat faktor:
  - Di luar daftar resmi        +60  (bukan domain resmi dan bukan mitra terdaftar)
  - Nama mirip atau tertanam    +20  (nama merek tertanam, atau salah ketik/huruf tiruan)
  - Domain acuan tersisip       +10  (domain resmi utuh muncul di dalam domain lain)
  - Karakter internasional      +10  (huruf non-ASCII atau punycode xn--)

Skor >= 60 masuk antrean Tinjauan. Isi situs dan pemilik domain TIDAK diperiksa.
"""

from __future__ import annotations

import re
from urllib.parse import urlsplit

THRESHOLD = 60
HIGH = 80
MAX_DOMAINS = 100

W_OUTSIDE = 60
W_SIMILAR = 20
W_INSERTED = 10
W_INTL = 10

# huruf/angka yang sering dipakai meniru huruf lain
_CONFUSABLE = str.maketrans({"0": "o", "1": "l", "3": "e", "5": "s", "4": "a", "7": "t", "$": "s", "@": "a"})


def normalize(raw: str) -> str:
    """Ambil nama host saja: huruf kecil, tanpa skema, jalur, port, 'www.' dan titik akhir."""
    s = (raw or "").strip().lower()
    if not s:
        return ""
    if "://" not in s:
        s = "//" + s
    try:
        host = urlsplit(s).hostname or ""
    except ValueError:
        return ""
    host = host.strip(".")
    if host.startswith("www."):
        host = host[4:]
    return host


def _is_valid(host: str) -> bool:
    if not host or len(host) > 253 or "." not in host:
        return False
    return all(0 < len(p) <= 63 for p in host.split("."))


def _brand_label(official: str) -> str:
    """Nama merek dari domain resmi: 'ronastudio.id' -> 'ronastudio'."""
    parts = official.split(".")
    if len(parts) >= 3 and len(parts[-1]) == 2 and parts[-2] in {"co", "or", "ac", "go", "sch", "web", "my"}:
        return parts[-3]
    return parts[-2] if len(parts) >= 2 else parts[0]


def _lev(a: str, b: str) -> int:
    if a == b:
        return 0
    if not a or not b:
        return max(len(a), len(b))
    prev = list(range(len(b) + 1))
    for i, ca in enumerate(a, 1):
        cur = [i]
        for j, cb in enumerate(b, 1):
            cur.append(min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (ca != cb)))
        prev = cur
    return prev[-1]


def _is_intl(host: str) -> bool:
    return any(ord(c) > 127 for c in host) or any(p.startswith("xn--") for p in host.split("."))


def _similar_or_embedded(brand: str, target: str, official: str) -> bool:
    labels = [l for l in re.split(r"[.]", target) if l]
    hay_parts = [target.replace(".", "")] + labels
    flat = re.sub(r"[-_]", "", " ".join(hay_parts))
    folded = flat.translate(_CONFUSABLE).replace("rn", "m").replace("vv", "w")
    b = brand
    # 1) nama merek tertanam (mis. ronastudio-promo, promo-ronastudio, ronastudio.toko.com)
    if b in target.replace("-", "").replace("_", "") or b in "".join(labels):
        return True
    if b in folded:
        return True
    # 2) salah ketik pada tiap label (jarak edit kecil)
    for lab in labels:
        core = re.sub(r"[-_]", "", lab).translate(_CONFUSABLE)
        if core == b:
            return True
        if len(b) >= 5 and _lev(core, b) <= (1 if len(b) < 8 else 2):
            return True
        # nama merek diikuti/diawali kata tambahan yang tersisip
        if len(b) >= 5 and any(_lev(core[i : i + len(b)], b) <= 1 for i in range(0, max(1, len(core) - len(b) + 1))):
            return True
    return False


def score_domain(official: str, target: str, partners: list[str] | None = None) -> dict:
    """Hitung skor satu domain terhadap domain resmi. Mengembalikan hasil terstruktur."""
    off = normalize(official)
    tgt = normalize(target)
    partner_set = {normalize(p) for p in (partners or []) if normalize(p)}

    result = {
        "target": tgt or (target or "").strip(),
        "official": off,
        "valid": _is_valid(tgt),
        "kind": "suspect",
        "score": 0,
        "level": "low",
        "verdict": "",
        "breakdown": {"outside": 0, "similar": 0, "inserted": 0, "intl": 0},
    }
    if not _is_valid(off):
        raise ValueError("Domain resmi tidak valid")
    if not result["valid"]:
        result.update(kind="invalid", verdict="Alamat tidak valid")
        return result

    if tgt == off:
        result.update(kind="official", verdict="Domain resmi sesuai acuan")
        return result
    if tgt in partner_set:
        result.update(kind="partner", verdict="Mitra terdaftar")
        return result

    brand = _brand_label(off)
    b = {"outside": W_OUTSIDE, "similar": 0, "inserted": 0, "intl": 0}
    if _similar_or_embedded(brand, tgt, off):
        b["similar"] = W_SIMILAR
    if off in tgt and tgt != off:
        b["inserted"] = W_INSERTED
    if _is_intl(tgt):
        b["intl"] = W_INTL
    score = min(100, sum(b.values()))
    result.update(
        breakdown=b,
        score=score,
        level="high" if score >= HIGH else "medium" if score >= THRESHOLD else "low",
        verdict="Nama mirip, domain berbeda" if b["similar"] else "Domain di luar daftar resmi",
    )
    return result


def scan_many(
    official: str,
    domains: list[str],
    partners: list[str] | None = None,
    keywords: list[str] | None = None,
) -> dict:
    """Periksa banyak domain (maks 100). Alamat sama dihitung sekali; filter kata kunci opsional."""
    kws = [k.strip().lower() for k in (keywords or []) if k.strip()]
    seen: set[str] = set()
    items: list[dict] = []
    skipped = 0
    for raw in domains:
        host = normalize(raw)
        if not host or host in seen:
            continue
        seen.add(host)
        if kws and not any(k in host for k in kws) and host != normalize(official) and host not in {
            normalize(p) for p in (partners or [])
        }:
            skipped += 1
            continue
        if len(items) >= MAX_DOMAINS:
            skipped += 1
            continue
        items.append(score_domain(official, host, partners))
    return {"items": items, "skipped": skipped, "threshold": THRESHOLD}
