"""Pemindaian (patroli) + siaran langsung proses AI lewat SSE.

AGENT_MODE=demo -> app.agent.demo_runner (tanpa AI)
AGENT_MODE=live -> app.agent.runner      (agen Gemini, Anggota 3)
"""

import asyncio
import json
import logging
from datetime import datetime, timezone

from fastapi import APIRouter, HTTPException, Request
from pydantic import BaseModel, Field
from slowapi import Limiter
from slowapi.util import get_remote_address
from sse_starlette.sse import EventSourceResponse

from app.config import get_settings
from app.db import get_db

router = APIRouter(prefix="/api/agent", tags=["agent"])
limiter = Limiter(key_func=get_remote_address)

# Antrean event per run (in-memory; cukup untuk demo 1 instance).
# Event yang dikirim sebelum browser tersambung tetap tersimpan di antrean.
_queues: dict[str, asyncio.Queue] = {}

DEFAULT_INSTRUCTION = "Cari situs tiruan Glowra Botanica yang menawarkan promo COD."


class RunRequest(BaseModel):
    instruction: str = Field(default=DEFAULT_INSTRUCTION, max_length=300)


def _finalize(run_id: str, status: str) -> None:
    get_db().table("agent_runs").update(
        {"status": status, "finished_at": datetime.now(timezone.utc).isoformat()}
    ).eq("id", run_id).eq("status", "RUNNING").execute()


def _run_limit() -> str:
    s = get_settings()
    # Mode demo tidak memanggil AI, jadi tidak perlu dibatasi ketat (kuota AI hanya terpakai di mode live).
    return "200/hour" if s.agent_mode != "live" else f"{s.runs_per_hour_limit}/hour"


@router.post("/runs")
@limiter.limit(_run_limit)
async def start_run(request: Request, body: RunRequest):
    db = get_db()
    brand = db.table("brands").select("id").limit(1).execute().data
    if not brand:
        raise HTTPException(500, "Brand belum di-seed. Jalankan supabase/schema.sql")
    instruction = body.instruction.strip() or DEFAULT_INSTRUCTION
    run = (
        db.table("agent_runs")
        .insert({"brand_id": brand[0]["id"], "instruction": instruction,
                 "client_ip": get_remote_address(request)})
        .execute()
        .data[0]
    )
    run_id = run["id"]
    q: asyncio.Queue = asyncio.Queue()
    _queues[run_id] = q

    async def emit(event: dict):
        await q.put(event)

    async def job():
        try:
            if get_settings().agent_mode == "live":
                from app.agent.runner import run_patrol  # disediakan Anggota 3
            else:
                from app.agent.demo_runner import run_patrol
            await run_patrol(run_id, instruction, emit)
            await asyncio.to_thread(_finalize, run_id, "COMPLETED")  # jika runner lupa
        except Exception as e:  # jangan crash; tampilkan status aman
            logging.getLogger("uvicorn.error").exception("Pemindaian gagal")
            await asyncio.to_thread(_finalize, run_id, "FAILED")
            await emit({"type": "failed", "message": f"Pemindaian gagal: {type(e).__name__}: {e}"[:300]})
        finally:
            await q.put({"type": "done"})

    asyncio.create_task(job())
    return {"run_id": run_id, "run_number": run.get("run_number")}


@router.get("/runs/{run_id}/stream")
async def stream(run_id: str):
    q = _queues.get(run_id)
    if q is None:
        raise HTTPException(404, "Run tidak aktif (sudah selesai). Ambil hasilnya lewat GET /api/runs/{id}.")

    async def gen():
        while True:
            ev = await q.get()
            yield {"event": ev.get("type", "trace"), "data": json.dumps(ev)}
            if ev.get("type") == "done":
                _queues.pop(run_id, None)
                break

    return EventSourceResponse(gen())
