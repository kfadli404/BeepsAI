"""Gembok HITL (hard guardrail): token persetujuan sekali pakai.

Aturan dikunci di kode server, bukan di prompt AI. Tanpa token valid,
endpoint pengiriman takedown selalu membalas 403.
"""

import hashlib
import secrets
from datetime import datetime, timedelta, timezone

from fastapi import HTTPException

from app.config import get_settings
from app.db import get_db


def _hash(token: str) -> str:
    return hashlib.sha256(token.encode()).hexdigest()


def issue_token(finding_id: str) -> str:
    """Dibuat HANYA saat manusia menekan 'Setujui & Kirim Takedown'."""
    token = secrets.token_urlsafe(32)
    ttl = get_settings().approval_token_ttl_seconds
    get_db().table("approval_tokens").insert(
        {
            "token_hash": _hash(token),
            "finding_id": finding_id,
            "expires_at": (datetime.now(timezone.utc) + timedelta(seconds=ttl)).isoformat(),
        }
    ).execute()
    return token


def consume_token(finding_id: str, token: str | None) -> None:
    """Validasi lalu hanguskan token. Gagal => HTTP 403."""
    if not token:
        raise HTTPException(403, "Dilarang: butuh persetujuan manusia")
    db = get_db()
    res = (
        db.table("approval_tokens")
        .select("*")
        .eq("token_hash", _hash(token))
        .eq("finding_id", finding_id)
        .is_("used_at", "null")
        .execute()
    )
    rows = res.data or []
    if not rows:
        raise HTTPException(403, "Dilarang: token tidak valid atau sudah dipakai")
    if datetime.fromisoformat(rows[0]["expires_at"]) < datetime.now(timezone.utc):
        raise HTTPException(403, "Dilarang: token kedaluwarsa")
    # Hanguskan sekali pakai (update bersyarat agar aman dari balapan).
    upd = (
        db.table("approval_tokens")
        .update({"used_at": datetime.now(timezone.utc).isoformat()})
        .eq("token_hash", _hash(token))
        .is_("used_at", "null")
        .execute()
    )
    if not upd.data:
        raise HTTPException(403, "Dilarang: token sudah dipakai")
