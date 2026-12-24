from datetime import datetime, timezone

from fastapi import APIRouter, Header, HTTPException
from pydantic import BaseModel

from app.db import get_db
from app.services import approval

router = APIRouter(prefix="/api/findings", tags=["findings"])


class Decision(BaseModel):
    action: str  # APPROVE | MARK_PARTNER | DISMISS


def _get_finding(finding_id: str) -> dict:
    res = get_db().table("findings").select("*").eq("id", finding_id).execute()
    if not res.data:
        raise HTTPException(404, "Temuan tidak ditemukan")
    return res.data[0]


@router.get("")
def list_findings(status: str | None = None):
    q = get_db().table("findings").select("*").order("created_at", desc=True)
    if status:
        q = q.eq("status", status)
    return q.execute().data


@router.post("/{finding_id}/decision")
def decide(finding_id: str, body: Decision):
    """Keputusan manusia dari halaman /review."""
    f = _get_finding(finding_id)
    if f["status"] != "AWAITING_HITL":
        raise HTTPException(409, "Temuan ini tidak sedang menunggu keputusan")
    now = datetime.now(timezone.utc).isoformat()
    db = get_db()

    if body.action == "APPROVE":
        token = approval.issue_token(finding_id)
        return {"approval_token": token, "next": f"POST /api/findings/{finding_id}/takedown"}

    if body.action == "MARK_PARTNER":
        brand = db.table("agent_runs").select("brand_id").eq("id", f["run_id"]).execute().data[0]
        db.table("whitelist").upsert(
            {"brand_id": brand["brand_id"], "host": f["host"], "note": "Ditandai manusia"},
            on_conflict="brand_id,host",
        ).execute()
        db.table("findings").update({"status": "MARKED_PARTNER", "decided_at": now}).eq(
            "id", finding_id
        ).execute()
        return {"status": "MARKED_PARTNER"}

    if body.action == "DISMISS":
        db.table("findings").update({"status": "DISMISSED", "decided_at": now}).eq(
            "id", finding_id
        ).execute()
        return {"status": "DISMISSED"}

    raise HTTPException(422, "action harus APPROVE, MARK_PARTNER, atau DISMISS")


@router.post("/{finding_id}/takedown")
def takedown(finding_id: str, x_approval_token: str | None = Header(default=None)):
    """Kirim laporan ke inbox simulasi. Tanpa token manusia => 403 (hard guardrail)."""
    f = _get_finding(finding_id)
    approval.consume_token(finding_id, x_approval_token)  # raise 403 jika gagal

    # TODO (hari 26-28 Des): bangun PDF bukti + hitung SHA256 di services/evidence.py
    payload = {
        "host": f["host"],
        "risk_score": f["risk_score"],
        "reasons": f["reasons"],
        "screenshot_sha256": f["screenshot_sha256"],
        "simulated": True,
    }
    db = get_db()
    msg = db.table("inbox_messages").insert({"finding_id": finding_id, "payload": payload}).execute()
    db.table("findings").update(
        {"status": "APPROVED_TAKEDOWN", "decided_at": datetime.now(timezone.utc).isoformat()}
    ).eq("id", finding_id).execute()
    return {"status": "APPROVED_TAKEDOWN", "inbox_id": msg.data[0]["id"]}
