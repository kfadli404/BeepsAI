"""Titik sambung untuk Anggota 3 (AI & Agent Engineer).

Anggota 2 hanya memanggil satu fungsi ini. Isi sementara = data tiruan
agar frontend/SSE bisa diuji sebelum Gemini tersambung.
"""

import asyncio
from collections.abc import Awaitable, Callable

Emit = Callable[[dict], Awaitable[None]]


async def run_patrol(run_id: str, instruction: str, emit: Emit) -> None:
    await emit({"type": "trace", "tool": "list_sim_hosts", "summary": "Mengambil 6 alamat simulasi", "status": "OK", "ms": 12})
    await asyncio.sleep(0.5)
    await emit({"type": "trace", "tool": "check_whitelist_db", "summary": "glowra-mitra-bandung -> COCOK (aman)", "status": "OK", "ms": 45})
    # TODO(Anggota 3): ganti dengan loop agen Gemini 2.5 Flash + 7 tool calling.
