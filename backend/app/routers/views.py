"""Endpoint baca untuk halaman frontend (brand, hasil, antrean, inbox) + reset demo."""

from fastapi import APIRouter, HTTPException

from app.config import get_settings
from app.db import get_db

router = APIRouter(prefix="/api", tags=["views"])

ZERO_UUID = "00000000-0000-0000-0000-000000000000"
DEMO_PARTNER = "glowra-mitra-bandung"


def _brand(db):
    rows = db.table("brands").select("*").limit(1).execute().data
    return rows[0] if rows else None


def _latest_run(db):
    rows = db.table("agent_runs").select("*").order("created_at", desc=True).limit(1).execute().data
    return rows[0] if rows else None


def _findings(db, run_id: str):
    return db.table("findings").select("*").eq("run_id", run_id).execute().data


@router.get("/brand")
def brand():
    db = get_db()
    b = _brand(db)
    if not b:
        raise HTTPException(404, "Brand belum di-seed. Jalankan supabase/schema.sql")
    partners = db.table("whitelist").select("*").eq("brand_id", b["id"]).order("created_at").execute().data
    return {"brand": b, "partners": partners, "official_host": get_settings().official_host}


@router.get("/runs/latest")
def latest_run():
    db = get_db()
    run = _latest_run(db)
    if not run:
        return {"run": None, "findings": []}
    return {"run": run, "findings": _findings(db, run["id"])}


@router.get("/runs/{run_id}")
def get_run(run_id: str):
    db = get_db()
    rows = db.table("agent_runs").select("*").eq("id", run_id).execute().data
    if not rows:
        raise HTTPException(404, "Pemindaian tidak ditemukan")
    return {"run": rows[0], "findings": _findings(db, run_id)}


@router.get("/queue")
def queue():
    """Temuan yang menunggu keputusan manusia (pemindaian terbaru)."""
    db = get_db()
    run = _latest_run(db)
    if not run:
        return {"run": None, "findings": []}
    items = [f for f in _findings(db, run["id"]) if f["status"] == "AWAITING_HITL"]
    items.sort(key=lambda f: f.get("risk_score") or 0, reverse=True)
    return {"run": run, "findings": items}


@router.get("/inbox")
def inbox():
    db = get_db()
    reports = db.table("inbox_messages").select("*").order("created_at", desc=True).execute().data
    run = _latest_run(db)
    pending = 0
    if run:
        pending = sum(1 for f in _findings(db, run["id"]) if f["status"] == "AWAITING_HITL")
    return {"reports": reports, "pending": pending, "latest_run_id": run["id"] if run else None}


@router.post("/demo/reset")
def reset_demo():
    """Kembalikan demo ke keadaan awal: tanpa pemindaian/laporan, mitra hanya Bandung."""
    db = get_db()
    db.table("inbox_messages").delete().neq("id", ZERO_UUID).execute()
    db.table("approval_tokens").delete().neq("token_hash", "").execute()
    db.table("trace_events").delete().neq("id", 0).execute()
    db.table("findings").delete().neq("id", ZERO_UUID).execute()
    db.table("agent_runs").delete().neq("id", ZERO_UUID).execute()
    db.table("whitelist").delete().neq("host", DEMO_PARTNER).execute()
    return {"ok": True}
