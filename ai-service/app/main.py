"""Beeps AI Agent Service — siap deploy ke Google Cloud Run.

Menyediakan 2 endpoint utama:
- POST /v1/analyze : analisis multimodal 1 situs (dipakai mode hybrid/demo lokal)
- POST /v1/patrol  : end-to-end discovery + safe crawler + multimodal Gemini untuk brand apa pun
"""

import asyncio
import time
from datetime import datetime, timezone

from fastapi import Depends, FastAPI, Header, HTTPException
from fastapi.middleware.cors import CORSMiddleware

from app.analyzer import analyze_candidate
from app.config import get_settings
from app.crawler import crawl_url
from app.discovery import discover_candidates, extract_domain
from app.schemas import (
    AnalyzeRequest,
    AnalyzeSitePayload,
    FindingResult,
    PatrolRequest,
    PatrolResponse,
    PatrolSummary,
)

app = FastAPI(
    title="Beeps AI Agent Service",
    version="1.0.0",
    description="Standalone Brand Protection Discovery, Safe Crawler & Multimodal Gemini Analyzer.",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)


def verify_api_key(x_api_key: str | None = Header(default=None)):
    expected = get_settings().ai_service_api_key
    if expected and x_api_key != expected:
        raise HTTPException(status_code=401, detail="Invalid or missing X-API-Key")


@app.get("/health")
def health():
    s = get_settings()
    return {
        "ok": True,
        "model": s.gemini_model,
        "gemini_configured": bool(s.gemini_api_key and not s.gemini_api_key.startswith("isi_")),
        "serper_configured": bool(s.serper_api_key),
    }


@app.post("/v1/analyze", response_model=FindingResult, dependencies=[Depends(verify_api_key)])
async def analyze_endpoint(req: AnalyzeRequest):
    """Analisis 1 situs yang sudah di-crawl menggunakan Gemini Multimodal + rubrik 4 dimensi."""
    try:
        return await analyze_candidate(req)
    except Exception as e:
        raise HTTPException(status_code=502, detail=f"Analisis AI gagal: {type(e).__name__}: {e}")


@app.post("/v1/patrol", response_model=PatrolResponse, dependencies=[Depends(verify_api_key)])
async def patrol_endpoint(req: PatrolRequest):
    """Patroli penuh untuk brand apa pun: crawl situs resmi -> discovery -> safe crawl -> analisis Gemini."""
    t0 = time.perf_counter()
    s = get_settings()
    brand = req.brand.model_copy(deep=True)

    # Normalisasi official_domains dari official_url jika belum diisi
    if brand.official_url:
        dom = extract_domain(brand.official_url)
        if dom and dom not in brand.official_domains:
            brand.official_domains.append(dom)

    # 1. Crawl situs resmi (jika official_url diberikan) sebagai baseline teks + screenshot
    official_text = ""
    official_shot: str | None = None
    official_meta: dict = {}
    if brand.official_url:
        off = await crawl_url(brand.official_url)
        if off["status"] == "OK":
            official_text = off["text"]
            official_shot = off["screenshot_base64"]
            official_meta = {
                "url": off["final_url"],
                "title": off["title"],
                "http_status": off["http_status"],
                "page_signals": off["page_signals"],
            }
        else:
            official_meta = {"url": brand.official_url, "error": off["error"]}

    # 2. Discovery kandidat situs mencurigakan
    candidates = await discover_candidates(
        brand=brand,
        checks=req.checks,
        max_candidates=req.max_candidates,
    )

    # 3. Safe crawl + analisis Gemini secara paralel (dibatasi concurrency)
    sem = asyncio.Semaphore(s.crawl_concurrency)

    async def process_one(cand) -> FindingResult:
        async with sem:
            crawled = await crawl_url(cand.url)
            now = datetime.now(timezone.utc).isoformat()
            if crawled["status"] != "OK":
                return FindingResult(
                    host=cand.host,
                    url=cand.url,
                    discovered_via=cand.discovered_via,
                    verdict="unreachable",
                    verdict_label="Tidak dapat diakses",
                    is_infringement=False,
                    risk_score=0,
                    confidence="high",
                    reasons=[f"Situs gagal diakses: {crawled['error'] or 'tidak merespons'}"],
                    http_status=crawled["http_status"],
                    ip_address=crawled["ip_address"] or cand.ip_address,
                    error=crawled["error"],
                    checked_at=now,
                )

            try:
                finding = await analyze_candidate(
                    AnalyzeRequest(
                        instruction=req.instruction,
                        brand=brand,
                        official_text=official_text,
                        official_screenshot_base64=official_shot,
                        target=AnalyzeSitePayload(
                            host=cand.host,
                            url=crawled["final_url"],
                            title=crawled["title"],
                            text=crawled["text"],
                            http_status=crawled["http_status"],
                            screenshot_base64=crawled["screenshot_base64"],
                            discovered_via=cand.discovered_via,
                            page_signals=crawled["page_signals"],
                        ),
                        min_risk_score=req.min_risk_score,
                    )
                )
            except Exception as e:
                finding = FindingResult(
                    host=cand.host,
                    url=crawled["final_url"],
                    discovered_via=cand.discovered_via,
                    verdict="unreachable",
                    verdict_label="Gagal dianalisis AI",
                    is_infringement=False,
                    risk_score=0,
                    confidence="low",
                    reasons=[f"Analisis AI gagal: {type(e).__name__}: {str(e)[:200]}"],
                    page_signals=crawled["page_signals"],
                    http_status=crawled["http_status"],
                    ip_address=crawled["ip_address"] or cand.ip_address,
                    screenshot_sha256=crawled["screenshot_sha256"],
                    screenshot_base64=crawled["screenshot_base64"] if req.include_screenshots else None,
                    error=f"{type(e).__name__}: {str(e)[:240]}",
                    checked_at=now,
                )
                return finding

            finding.ip_address = crawled["ip_address"] or cand.ip_address
            finding.screenshot_sha256 = crawled["screenshot_sha256"]
            if req.include_screenshots:
                finding.screenshot_base64 = crawled["screenshot_base64"]
            return finding

    findings = await asyncio.gather(*(process_one(c) for c in candidates))
    findings_sorted = sorted(findings, key=lambda f: f.risk_score, reverse=True)

    unreachable_count = sum(1 for f in findings_sorted if f.verdict == "unreachable")
    infringements = sum(1 for f in findings_sorted if f.is_infringement)
    source_counts: dict[str, int] = {}
    for c in candidates:
        source_counts[c.discovered_via] = source_counts.get(c.discovered_via, 0) + 1

    return PatrolResponse(
        summary=PatrolSummary(
            brand_name=brand.brand_name,
            candidates_discovered=len(candidates),
            candidates_screened=len(findings_sorted),
            infringements_found=infringements,
            unreachable_count=unreachable_count,
            duration_ms=int((time.perf_counter() - t0) * 1000),
            model=s.gemini_model,
            discovery_sources=source_counts,
        ),
        official_profile_extracted=official_meta,
        findings=findings_sorted,
    )
