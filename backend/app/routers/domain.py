"""Endpoint pemeriksaan kemiripan domain (Pindai Gratis dan Advanced Search).

Tanpa database dan tanpa membuka situs: hanya menghitung skor dari teks domain.
Akun, riwayat dan laporan disimpan di browser pengguna (sesuai desain).
"""

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field

from app.services import domain_score as ds

router = APIRouter(prefix="/api/domain", tags=["domain"])


class ScanOne(BaseModel):
    official: str = Field(min_length=3, max_length=253)
    target: str = Field(min_length=1, max_length=2048)
    partners: list[str] = Field(default_factory=list, max_length=200)


class ScanBulk(BaseModel):
    official: str = Field(min_length=3, max_length=253)
    domains: list[str] = Field(min_length=1, max_length=2000)
    partners: list[str] = Field(default_factory=list, max_length=200)
    keywords: list[str] = Field(default_factory=list, max_length=50)


@router.post("/scan")
def scan_one(body: ScanOne):
    try:
        return ds.score_domain(body.official, body.target, body.partners)
    except ValueError as e:
        raise HTTPException(422, str(e))


@router.post("/bulk")
def scan_bulk(body: ScanBulk):
    try:
        return ds.scan_many(body.official, body.domains, body.partners, body.keywords)
    except ValueError as e:
        raise HTTPException(422, str(e))
