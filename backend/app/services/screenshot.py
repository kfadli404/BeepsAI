"""Robot screenshot (headless browser Playwright) — 'mata' AI.

Alur: nama host -> ssrf_guard (daftar izin) -> buka halaman -> ambil teks +
screenshot -> hitung SHA256. Situs error (HTTP >= 400, mati, timeout) dicatat
sebagai UNREACHABLE tanpa melempar error, supaya patroli tetap lanjut.

Memakai Playwright versi *sync* di thread terpisah. Alasannya: versi async
sering error di Windows saat uvicorn dijalankan dengan --reload.
"""

import asyncio
import hashlib
import sys
import time
from pathlib import Path
from urllib.parse import urlparse

from app.config import get_settings
from app.services.ssrf_guard import build_scan_url

EVIDENCE_DIR = Path(__file__).resolve().parents[2] / "evidence"  # backend/evidence
TEXT_LIMIT = 8000  # batasi teks yang diserahkan ke AI
TIMEOUT_MS = 15000


def screenshot_path(host: str) -> Path:
    return EVIDENCE_DIR / f"{host}.png"


def _capture_sync(host: str, url: str) -> dict:
    from playwright.sync_api import sync_playwright

    started = time.perf_counter()
    result = {
        "host": host,
        "url": url,
        "status": "UNREACHABLE",
        "http_status": None,
        "error": None,
        "title": None,
        "text": "",
        "screenshot_path": None,
        "screenshot_sha256": None,
    }
    allowed_netloc = urlparse(get_settings().sim_base_url).netloc

    if sys.platform == "win32":  # uvicorn memakai loop yang tak bisa membuka proses; Playwright butuh Proactor
        asyncio.set_event_loop_policy(asyncio.WindowsProactorEventLoopPolicy())

    with sync_playwright() as p:
        browser = p.chromium.launch()
        try:
            ctx = browser.new_context(viewport={"width": 1280, "height": 900})

            # Pertahanan berlapis: halaman tidak boleh memuat apa pun
            # dari luar server simulasi (termasuk lewat redirect).
            def guard(route):
                req_url = route.request.url
                scheme = urlparse(req_url).scheme
                if scheme in ("data", "about", "blob") or urlparse(req_url).netloc == allowed_netloc:
                    route.continue_()
                else:
                    route.abort()

            ctx.route("**/*", guard)
            page = ctx.new_page()
            resp = page.goto(url, wait_until="load", timeout=TIMEOUT_MS)
            status = resp.status if resp else None
            result["http_status"] = status
            if status is None or status >= 400:
                result["error"] = f"HTTP {status}"
            else:
                EVIDENCE_DIR.mkdir(parents=True, exist_ok=True)
                out = screenshot_path(host)
                page.screenshot(path=str(out), full_page=True)
                result["status"] = "OK"
                result["title"] = page.title()
                result["text"] = page.inner_text("body")[:TEXT_LIMIT]
                result["screenshot_path"] = str(out)
                result["screenshot_sha256"] = hashlib.sha256(out.read_bytes()).hexdigest()
        except Exception as e:  # timeout, koneksi ditolak, dll -> UNREACHABLE
            result["error"] = f"{type(e).__name__}: {e}"[:300]
        finally:
            browser.close()

    result["duration_ms"] = int((time.perf_counter() - started) * 1000)
    return result


async def capture_site(host: str) -> dict:
    """Dipanggil Anggota 3 sebagai tool `capture_site`.

    Raises ScanNotAllowed bila host tidak ada di ALLOWED_SCAN_HOSTS.
    """
    url = build_scan_url(host)  # <- gerbang SSRF
    return await asyncio.to_thread(_capture_sync, host.strip().lower(), url)
