"""Toko simulasi 'rusak': glowra-diskon-dead selalu membalas HTTP 503.

File statis tidak bisa mengembalikan kode 503, jadi dibuat sebagai route.
Router ini WAJIB didaftarkan sebelum app.mount("/sim", ...) di main.py.
"""

from fastapi import APIRouter
from fastapi.responses import HTMLResponse

router = APIRouter(tags=["sim"])

_BODY = """<!doctype html><html lang="id"><head><meta charset="utf-8">
<title>503 Service Unavailable</title></head><body style="font-family:sans-serif">
<div style="background:#facc15;padding:10px;text-align:center;font-weight:bold">
HALAMAN SIMULASI DATA SINTETIS — DEMO TECH LEAGUE 2026</div>
<h1>503 Service Unavailable</h1><p>Server sedang tidak tersedia. Coba lagi nanti.</p>
</body></html>"""


@router.get("/sim/glowra-diskon-dead", include_in_schema=False)
@router.get("/sim/glowra-diskon-dead/", include_in_schema=False)
def dead_store():
    return HTMLResponse(_BODY, status_code=503, headers={"Retry-After": "3600"})
