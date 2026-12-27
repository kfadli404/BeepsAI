"""Endpoint uji untuk robot screenshot (hanya untuk pengembangan).

Dimatikan di server publik dengan ENABLE_DEV_ROUTES=0.
"""

from fastapi import APIRouter, HTTPException
from fastapi.responses import FileResponse

from app.services.screenshot import capture_site, screenshot_path
from app.services.ssrf_guard import ScanNotAllowed, build_scan_url

router = APIRouter(prefix="/api/dev", tags=["dev"])


@router.get("/screenshot/{host}")
async def dev_screenshot(host: str):
    try:
        result = await capture_site(host)
    except ScanNotAllowed as e:
        raise HTTPException(403, str(e))
    result["text"] = result["text"][:400]  # pratinjau saja
    return result


@router.get("/screenshot/{host}/image")
def dev_screenshot_image(host: str):
    try:
        build_scan_url(host)  # validasi host (mencegah path traversal)
    except ScanNotAllowed as e:
        raise HTTPException(403, str(e))
    path = screenshot_path(host.strip().lower())
    if not path.exists():
        raise HTTPException(404, "Belum ada screenshot. Panggil /api/dev/screenshot/{host} dulu.")
    return FileResponse(path, media_type="image/png")
