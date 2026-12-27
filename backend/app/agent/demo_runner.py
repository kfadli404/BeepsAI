"""Pemindai MODE DEMO — pengganti sementara agen AI.

PENTING (jujur untuk juri/proposal): file ini BUKAN AI. Yang nyata di sini:
  - membaca profil merek + whitelist dari database,
  - membuka ke-6 situs simulasi dengan robot screenshot (teks, screenshot, SHA256, 503 -> UNREACHABLE),
  - menerapkan aturan whitelist.
Yang TIRUAN: skor risiko dan alasan (tabel SCRIPTED di bawah). Anggota 3 menggantinya
dengan penilaian Gemini di app/agent/runner.py, lalu AGENT_MODE=live.

Kontrak event untuk frontend (dikirim lewat `emit`, juga wajib diikuti runner.py asli):
  {"type":"step","step":1..4,"state":"active"|"done","detail":str|None}
  {"type":"progress","done":int,"total":int}
  {"type":"trace","tool":str,"summary":str,"status":str,"ms":int}
Setelah selesai runner WAJIB: insert baris `findings`, lalu update agent_runs
(status COMPLETED, finished_at, summary={"steps":[{title,detail}x4],"duration_ms",
"total_sites","awaiting","unreachable"}).
"""

import asyncio
import time
from datetime import datetime, timezone

from app.config import get_settings
from app.db import get_db
from app.services.screenshot import capture_site

STEP_TITLES = [
    "Membaca profil merek",
    "Memeriksa enam situs",
    "Membandingkan identitas",
    "Menghitung risiko",
]

# ---- SKOR TIRUAN (bukan hasil AI) ----
SCRIPTED = {
    "glowrabotanika-promo-cod": {
        "score": 96,
        "reasons": ["Ejaan merek berbeda, logo disalin", "Diskon 80% tidak wajar", "Tombol COD mendesak"],
        "offer": "Rp29.000 · Promo COD 80%",
        "report_reason": "Dugaan peniruan merek dan promo COD",
    },
    "flashsale-glowra-id": {
        "score": 89,
        "reasons": ["Nomor WhatsApp tidak sesuai profil", "Mengaku gudang pusat tanpa alamat"],
        "offer": "Klaim “Gudang Pusat”",
        "report_reason": "Dugaan klaim distributor palsu",
    },
    "glowra-store-surabaya": {
        "score": 63,
        "reasons": ["Toko belum terdaftar sebagai mitra"],
        "offer": "Diskon 10% · Toko Surabaya",
        "report_reason": "Identitas mitra belum terverifikasi",
    },
}


async def _db(fn):
    """Jalankan panggilan database (sinkron) tanpa memblokir event loop."""
    return await asyncio.to_thread(fn)


async def run_patrol(run_id: str, instruction: str, emit) -> None:
    s = get_settings()
    db = get_db()
    t0 = time.perf_counter()
    steps: list[dict] = []
    seq = 0

    async def trace(tool, inp, out, status, ms):
        nonlocal seq
        seq += 1
        row = {"run_id": run_id, "seq": seq, "tool_name": tool, "input": inp,
               "output": out, "status": status, "duration_ms": ms}
        await _db(lambda: db.table("trace_events").insert(row).execute())
        await emit({"type": "trace", "tool": tool, "summary": out.get("summary", ""), "status": status, "ms": ms})

    async def step(n, state, detail=None):
        await emit({"type": "step", "step": n, "state": state, "detail": detail})

    # ---- Langkah 1: baca profil merek ----
    await step(1, "active")
    await asyncio.sleep(0.6)
    t = time.perf_counter()
    brand = (await _db(lambda: db.table("brands").select("*").limit(1).execute())).data[0]
    wl = (await _db(lambda: db.table("whitelist").select("*").eq("brand_id", brand["id"]).execute())).data
    partners = {w["host"] for w in wl}
    d1 = f"1 situs resmi dan {len(partners)} mitra terdaftar"
    await trace("read_brand_profile", {"brand": brand["name"]},
                {"summary": d1}, "OK", int((time.perf_counter() - t) * 1000))
    steps.append({"title": STEP_TITLES[0], "detail": d1})
    await step(1, "done", d1)

    # ---- Langkah 2: periksa 6 situs (robot screenshot sungguhan) ----
    await step(2, "active")
    hosts = s.allowed_hosts_ordered
    results = {}
    for i, host in enumerate(hosts, start=1):
        r = await capture_site(host)
        results[host] = r
        await trace("capture_site", {"host": host},
                    {"summary": f"{host} → {r['status']}", "http_status": r["http_status"]},
                    "OK" if r["status"] == "OK" else "UNREACHABLE", r.get("duration_ms", 0))
        await emit({"type": "progress", "done": i, "total": len(hosts)})
    ok = sum(1 for r in results.values() if r["status"] == "OK")
    fail = len(hosts) - ok
    d2 = f"{ok} respons berhasil · {fail} server gagal"
    steps.append({"title": STEP_TITLES[1], "detail": d2})
    await step(2, "done", d2)

    # ---- Langkah 3: bandingkan identitas (whitelist = nyata, skor = tiruan) ----
    await step(3, "active")
    await asyncio.sleep(0.8)
    findings = []
    for host in hosts:
        r = results[host]
        row = {"run_id": run_id, "host": host, "reasons": [], "risk_score": None,
               "screenshot_path": f"{host}.png" if r["screenshot_path"] else None,
               "screenshot_sha256": r["screenshot_sha256"],
               "details": {"http_status": r["http_status"], "error": r["error"], "url": r["url"]}}
        if r["status"] != "OK":
            row["status"] = "UNREACHABLE"
        elif host == s.official_host:
            row["status"] = "OFFICIAL"
        elif host in partners:
            row["status"] = "WHITELISTED_AUTO"
        elif host in SCRIPTED:
            sc = SCRIPTED[host]
            row["risk_score"] = sc["score"]
            row["reasons"] = sc["reasons"]
            row["details"].update(offer=sc["offer"], report_reason=sc["report_reason"])
            row["status"] = "AWAITING_HITL" if sc["score"] >= s.risk_threshold_hitl else "SAFE"
        else:
            row["status"] = "SAFE"
            row["risk_score"] = 0
        findings.append(row)
    d3 = "Nama, logo, harga dan metode bayar"
    steps.append({"title": STEP_TITLES[2], "detail": d3})
    await step(3, "done", d3)

    # ---- Langkah 4: hitung risiko, simpan temuan ----
    await step(4, "active")
    await asyncio.sleep(0.6)
    await _db(lambda: db.table("findings").insert(findings).execute())
    awaiting = sum(1 for f in findings if f["status"] == "AWAITING_HITL")
    d4 = f"{awaiting} temuan menunggu keputusan"
    steps.append({"title": STEP_TITLES[3], "detail": d4})
    await step(4, "done", d4)

    summary = {"steps": steps, "duration_ms": int((time.perf_counter() - t0) * 1000),
               "total_sites": len(hosts), "awaiting": awaiting, "unreachable": fail}
    await _db(lambda: db.table("agent_runs").update({
        "status": "COMPLETED", "summary": summary,
        "finished_at": datetime.now(timezone.utc).isoformat(),
    }).eq("id", run_id).execute())
