"""Patroli AI + siaran langsung jejak kerja (SSE).

Stub: Anggota 3 menyambungkan agen Gemini lewat satu fungsi
`app.agent.runner.run_patrol(run_id, instruction, emit)`.
"""

import asyncio
import json

from fastapi import APIRouter, HTTPException, Request
from pydantic import BaseModel
from slowapi import Limiter
from slowapi.util import get_remote_address
from sse_starlette.sse import EventSourceResponse

from app.config import get_settings
from app.db import get_db

router = APIRouter(prefix="/api/agent", tags=["agent"])
limiter = Limiter(key_func=get_remote_address)

# Antrean event per run (sederhana, in-memory; cukup untuk demo 1 instance).
_queues: dict[str, asyncio.Queue] = {}


class RunRequest(BaseModel):
    instruction: str = "Cari situs tiruan Glowra Botanica yang menawarkan diskon COD tidak wajar."


@router.post("/runs")
@limiter.limit(f"{get_settings().runs_per_hour_limit}/hour")
async def start_run(request: Request, body: RunRequest):
    db = get_db()
    brand = db.table("brands").select("id").limit(1).execute().data
    if not brand:
        raise HTTPException(500, "Brand belum di-seed. Jalankan supabase/schema.sql")
    run = (
        db.table("agent_runs")
        .insert(
            {
                "brand_id": brand[0]["id"],
                "instruction": body.instruction,
                "client_ip": get_remote_address(request),
            }
        )
        .execute()
        .data[0]
    )
    q: asyncio.Queue = asyncio.Queue()
    _queues[run["id"]] = q

    async def emit(event: dict):
        await q.put(event)

    async def job():
        try:
            from app.agent.runner import run_patrol  # disediakan Anggota 3

            await run_patrol(run["id"], body.instruction, emit)
        except Exception as e:  # jangan crash; tampilkan status aman
            await emit({"type": "error", "message": f"Patroli gagal: {e}"})
        finally:
            await q.put({"type": "done"})

    asyncio.create_task(job())
    return {"run_id": run["id"]}


@router.get("/runs/{run_id}/stream")
async def stream(run_id: str):
    q = _queues.get(run_id)
    if q is None:
        raise HTTPException(404, "Run tidak aktif. Gunakan /replay untuk hasil tersimpan.")

    async def gen():
        while True:
            ev = await q.get()
            yield {"event": ev.get("type", "trace"), "data": json.dumps(ev)}
            if ev.get("type") == "done":
                _queues.pop(run_id, None)
                break

    return EventSourceResponse(gen())


@router.get("/runs/latest/replay")
def replay_latest():
    """Tombol 'Lihat Contoh Hasil Patroli': baca dari DB tanpa memanggil AI."""
    db = get_db()
    runs = (
        db.table("agent_runs").select("*").eq("status", "COMPLETED").order("created_at", desc=True).limit(1).execute().data
    )
    if not runs:
        raise HTTPException(404, "Belum ada patroli tersimpan")
    rid = runs[0]["id"]
    return {
        "run": runs[0],
        "trace": db.table("trace_events").select("*").eq("run_id", rid).order("seq").execute().data,
        "findings": db.table("findings").select("*").eq("run_id", rid).execute().data,
    }
