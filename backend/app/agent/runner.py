"""Pemindai MODE LIVE — agen penilaian risiko menggunakan Gemini 2.5 Flash.

Mengikuti kontrak event yang sama dengan demo_runner.py:
  {"type":"step","step":1..4,"state":"active"|"done","detail":str|None}
  {"type":"progress","done":int,"total":int}
  {"type":"trace","tool":str,"summary":str,"status":str,"ms":int}
"""

import asyncio
import base64
import json
import time
from collections.abc import Awaitable, Callable
from datetime import datetime, timezone
from pathlib import Path

import httpx

from app.config import get_settings
from app.db import get_db
from app.services.screenshot import capture_site

Emit = Callable[[dict], Awaitable[None]]

STEP_TITLES = [
    "Membaca profil merek",
    "Memeriksa enam situs",
    "Membandingkan identitas (Gemini AI)",
    "Menghitung risiko",
]

GEMINI_MODEL = "gemini-3.5-flash-lite"
GEMINI_ENDPOINT = (
    f"https://generativelanguage.googleapis.com/v1beta/models/{GEMINI_MODEL}:generateContent"
)


async def _db(fn):
    """Jalankan panggilan database (sinkron) tanpa memblokir event loop."""
    return await asyncio.to_thread(fn)


async def _analyze_with_gemini(
    api_key: str,
    instruction: str,
    brand: dict,
    official_text: str,
    host: str,
    site_result: dict,
) -> dict:
    """Minta Gemini menilai risiko peniruan merek untuk satu situs dan kembalikan JSON terstruktur."""
    prompt = f"""Kamu adalah analis keamanan merek (Brand Protection AI).
Instruksi pengguna: {instruction}

Profil Merek Resmi:
- Nama merek: {brand['name']}
- Domain resmi: {brand['official_domain']}
- Rentang harga resmi: Rp{brand['price_min']:,} - Rp{brand['price_max']:,}
- Ringkasan isi situs resmi:
{official_text[:2000]}

Situs yang diperiksa:
- Host: {host}
- URL: {site_result.get('url')}
- Judul halaman: {site_result.get('title')}
- Teks halaman:
{(site_result.get('text') or '')[:3500]}

Tugas:
Nilai apakah situs ini meniru merek / mencurigakan / distributor tidak resmi.
Berikan respons HANYA dalam format JSON dengan field:
- "score": integer 0 sampai 100 (makin tinggi makin berisiko; >=60 perlu tinjauan manusia)
- "reasons": array berisi 1 sampai 3 alasan singkat dalam Bahasa Indonesia
- "offer": ringkasan singkat penawaran/harga/klaim utama situs (maksimal 60 karakter, Bahasa Indonesia)
- "report_reason": 1 kalimat singkat alasan laporan takedown dalam Bahasa Indonesia (maksimal 80 karakter)
"""

    payload = {
        "contents": [{"parts": [{"text": prompt}]}],
        "generationConfig": {
            "temperature": 0.2,
            "responseMimeType": "application/json",
            "responseSchema": {
                "type": "OBJECT",
                "properties": {
                    "score": {"type": "INTEGER"},
                    "reasons": {"type": "ARRAY", "items": {"type": "STRING"}},
                    "offer": {"type": "STRING"},
                    "report_reason": {"type": "STRING"},
                },
                "required": ["score", "reasons", "offer", "report_reason"],
            },
        },
    }

    async with httpx.AsyncClient(timeout=45.0) as client:
        resp = await client.post(
            GEMINI_ENDPOINT,
            params={"key": api_key},
            json=payload,
        )
        if resp.status_code != 200:
            detail = resp.text[:300]
            raise RuntimeError(f"Gemini API HTTP {resp.status_code}: {detail}")
        data = resp.json()

    text = data["candidates"][0]["content"]["parts"][0]["text"]
    parsed = json.loads(text)
    score = max(0, min(100, int(parsed.get("score", 0))))
    reasons = [str(r).strip() for r in parsed.get("reasons", []) if str(r).strip()][:4]
    offer = str(parsed.get("offer", "")).strip()[:120]
    report_reason = str(parsed.get("report_reason", "")).strip()[:160]
    return {
        "score": score,
        "reasons": reasons,
        "offer": offer,
        "report_reason": report_reason,
    }


def _read_shot_b64(path_str: str | None) -> str | None:
    if not path_str:
        return None
    p = Path(path_str)
    if not p.exists():
        return None
    return base64.b64encode(p.read_bytes()).decode("ascii")


async def _analyze_via_ai_service(
    service_url: str,
    service_api_key: str,
    instruction: str,
    brand: dict,
    official_result: dict,
    host: str,
    site_result: dict,
    min_risk_score: int,
) -> dict:
    """Panggil standalone ai-service (lokal atau Google Cloud Run) dengan teks + screenshot."""
    headers = {"Content-Type": "application/json"}
    if service_api_key:
        headers["X-API-Key"] = service_api_key

    payload = {
        "instruction": instruction,
        "brand": {
            "brand_name": brand["name"],
            "official_domains": [brand["official_domain"]],
            "price_min": brand.get("price_min"),
            "price_max": brand.get("price_max"),
        },
        "official_text": (official_result or {}).get("text") or "",
        "official_screenshot_base64": _read_shot_b64((official_result or {}).get("screenshot_path")),
        "target": {
            "host": host,
            "url": site_result.get("url") or "",
            "title": site_result.get("title"),
            "text": site_result.get("text") or "",
            "http_status": site_result.get("http_status"),
            "screenshot_base64": _read_shot_b64(site_result.get("screenshot_path")),
            "discovered_via": "sim_store",
        },
        "min_risk_score": min_risk_score,
    }
    url = f"{service_url.rstrip('/')}/v1/analyze"
    async with httpx.AsyncClient(timeout=65.0) as client:
        resp = await client.post(url, headers=headers, json=payload)
        if resp.status_code != 200:
            raise RuntimeError(f"AI Service HTTP {resp.status_code}: {resp.text[:300]}")
        data = resp.json()

    return {
        "score": int(data.get("risk_score", 0)),
        "reasons": data.get("reasons", []),
        "offer": data.get("offer", ""),
        "report_reason": data.get("report_reason", ""),
        "verdict": data.get("verdict"),
        "recommended_action": data.get("recommended_action", ""),
        "breakdown": data.get("breakdown"),
    }


async def run_patrol(run_id: str, instruction: str, emit: Emit) -> None:
    s = get_settings()
    use_service = bool(s.ai_service_url.strip())
    if not use_service and (not s.gemini_api_key or s.gemini_api_key.startswith("isi_")):
        raise RuntimeError("Isi AI_SERVICE_URL atau GEMINI_API_KEY di backend/.env")

    db = get_db()
    t0 = time.perf_counter()
    steps: list[dict] = []
    seq = 0

    async def trace(tool, inp, out, status, ms):
        nonlocal seq
        seq += 1
        row = {
            "run_id": run_id,
            "seq": seq,
            "tool_name": tool,
            "input": inp,
            "output": out,
            "status": status,
            "duration_ms": ms,
        }
        await _db(lambda: db.table("trace_events").insert(row).execute())
        await emit(
            {
                "type": "trace",
                "tool": tool,
                "summary": out.get("summary", ""),
                "status": status,
                "ms": ms,
            }
        )

    async def step(n, state, detail=None):
        await emit({"type": "step", "step": n, "state": state, "detail": detail})

    # ---- Langkah 1: baca profil merek ----
    await step(1, "active")
    t = time.perf_counter()
    brand = (await _db(lambda: db.table("brands").select("*").limit(1).execute())).data[0]
    wl = (
        await _db(lambda: db.table("whitelist").select("*").eq("brand_id", brand["id"]).execute())
    ).data
    partners = {w["host"] for w in wl}
    d1 = f"1 situs resmi dan {len(partners)} mitra terdaftar"
    await trace(
        "read_brand_profile",
        {"brand": brand["name"]},
        {"summary": d1},
        "OK",
        int((time.perf_counter() - t) * 1000),
    )
    steps.append({"title": STEP_TITLES[0], "detail": d1})
    await step(1, "done", d1)

    # ---- Langkah 2: periksa 6 situs (robot screenshot sungguhan) ----
    await step(2, "active")
    hosts = s.allowed_hosts_ordered
    results = {}
    for i, host in enumerate(hosts, start=1):
        r = await capture_site(host)
        results[host] = r
        await trace(
            "capture_site",
            {"host": host},
            {"summary": f"{host} → {r['status']}", "http_status": r["http_status"]},
            "OK" if r["status"] == "OK" else "UNREACHABLE",
            r.get("duration_ms", 0),
        )
        await emit({"type": "progress", "done": i, "total": len(hosts)})
    ok = sum(1 for r in results.values() if r["status"] == "OK")
    fail = len(hosts) - ok
    d2 = f"{ok} respons berhasil · {fail} server gagal"
    steps.append({"title": STEP_TITLES[1], "detail": d2})
    await step(2, "done", d2)

    # ---- Langkah 3: analisis identitas & risiko dengan Gemini 2.5 Flash ----
    await step(3, "active")
    official_text = (results.get(s.official_host) or {}).get("text") or ""
    findings = []
    analyzed_count = 0

    for host in hosts:
        r = results[host]
        row = {
            "run_id": run_id,
            "host": host,
            "reasons": [],
            "risk_score": None,
            "screenshot_path": f"{host}.png" if r["screenshot_path"] else None,
            "screenshot_sha256": r["screenshot_sha256"],
            "details": {
                "http_status": r["http_status"],
                "error": r["error"],
                "url": r["url"],
            },
        }
        if r["status"] != "OK":
            row["status"] = "UNREACHABLE"
        elif host == s.official_host:
            row["status"] = "OFFICIAL"
        elif host in partners:
            row["status"] = "WHITELISTED_AUTO"
        else:
            tg = time.perf_counter()
            if use_service:
                ai = await _analyze_via_ai_service(
                    service_url=s.ai_service_url,
                    service_api_key=s.ai_service_api_key,
                    instruction=instruction,
                    brand=brand,
                    official_result=results.get(s.official_host) or {},
                    host=host,
                    site_result=r,
                    min_risk_score=s.risk_threshold_hitl,
                )
                tool_name = "ai_service_multimodal"
            else:
                ai = await _analyze_with_gemini(
                    api_key=s.gemini_api_key,
                    instruction=instruction,
                    brand=brand,
                    official_text=official_text,
                    host=host,
                    site_result=r,
                )
                tool_name = "gemini_risk_analysis"
            analyzed_count += 1
            ms = int((time.perf_counter() - tg) * 1000)
            row["risk_score"] = ai["score"]
            row["reasons"] = ai["reasons"]
            row["details"].update(
                offer=ai["offer"],
                report_reason=ai["report_reason"],
                recommended_action=ai.get("recommended_action", ""),
                breakdown=ai.get("breakdown"),
            )
            row["status"] = "AWAITING_HITL" if ai["score"] >= s.risk_threshold_hitl else "SAFE"
            await trace(
                tool_name,
                {"host": host, "model": GEMINI_MODEL},
                {"summary": f"{host} → skor {ai['score']} ({row['status']})", "score": ai["score"]},
                "OK",
                ms,
            )
        findings.append(row)

    d3 = f"{analyzed_count} situs dianalisis oleh {GEMINI_MODEL}"
    steps.append({"title": STEP_TITLES[2], "detail": d3})
    await step(3, "done", d3)

    # ---- Langkah 4: simpan temuan & selesaikan patroli ----
    await step(4, "active")
    await _db(lambda: db.table("findings").insert(findings).execute())
    awaiting = sum(1 for f in findings if f["status"] == "AWAITING_HITL")
    d4 = f"{awaiting} temuan menunggu keputusan"
    steps.append({"title": STEP_TITLES[3], "detail": d4})
    await step(4, "done", d4)

    summary = {
        "steps": steps,
        "duration_ms": int((time.perf_counter() - t0) * 1000),
        "total_sites": len(hosts),
        "awaiting": awaiting,
        "unreachable": fail,
    }
    await _db(
        lambda: db.table("agent_runs")
        .update(
            {
                "status": "COMPLETED",
                "summary": summary,
                "finished_at": datetime.now(timezone.utc).isoformat(),
            }
        )
        .eq("id", run_id)
        .execute()
    )
