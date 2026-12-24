"""Pelindung SSRF: crawler hanya boleh membuka 6 situs simulasi milik tim."""

from app.config import get_settings


class ScanNotAllowed(Exception):
    pass


def build_scan_url(host: str) -> str:
    """Terima NAMA HOST SAJA (mis. 'glowra-official'), bukan URL bebas.

    Dengan begitu pengguna/AI tidak bisa menyuntikkan alamat lain
    (localhost, 169.254.169.254, dll). URL dibangun oleh server dari
    SIM_BASE_URL + host yang ada di daftar izin.
    """
    s = get_settings()
    host = (host or "").strip().lower()
    if host not in s.allowed_hosts:
        raise ScanNotAllowed(f"Host '{host}' tidak ada di ALLOWED_SCAN_HOSTS")
    return f"{s.sim_base_url.rstrip('/')}/{host}/"
