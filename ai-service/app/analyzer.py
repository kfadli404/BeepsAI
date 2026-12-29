"""Multimodal Gemini Risk Analyzer (Teks + Screenshot) dengan rubrik berbobot 4 dimensi."""

import asyncio
import json
from datetime import datetime, timezone

import httpx

from app.config import get_settings
from app.schemas import AnalyzeRequest, FindingResult, RiskBreakdown

VERDICT_LABELS = {
    "fake_shop": "Toko tiruan (Fake webshop)",
    "counterfeit_listing": "Listing produk palsu",
    "typosquat_domain": "Domain typosquatting",
    "impersonation_profile": "Akun penyamaran merek",
    "authorized_retailer": "Mitra / penjual resmi",
    "unauthorized_reseller": "Reseller tidak terdaftar",
    "legitimate_unrelated": "Situs sah tidak terkait",
    "unreachable": "Tidak dapat diakses",
}


async def analyze_candidate(req: AnalyzeRequest) -> FindingResult:
    """Analisis 1 situs target terhadap profil brand menggunakan Gemini (teks + screenshot)."""
    s = get_settings()
    if not s.gemini_api_key or s.gemini_api_key.startswith("isi_"):
        raise RuntimeError("GEMINI_API_KEY belum diisi di ai-service/.env")

    now = datetime.now(timezone.utc).isoformat()
    b = req.brand
    t = req.target

    price_info = (
        f"Rp{b.price_min:,} - Rp{b.price_max:,}"
        if (b.price_min is not None and b.price_max is not None)
        else "Tidak ditentukan"
    )
    official_domains_str = ", ".join(b.official_domains) or (b.official_url or "-")
    signals_str = ", ".join(t.page_signals) if t.page_signals else "tidak ada sinyal otomatis"

    prompt = f"""Kamu adalah analis keamanan merek senior (Brand Protection AI).
Instruksi patroli: {req.instruction}

=== PROFIL MEREK RESMI ===
- Nama merek: {b.brand_name}
- Domain resmi: {official_domains_str}
- Rentang harga resmi: {price_info}
- Kata kunci produk: {', '.join(b.product_keywords) or '-'}
- Konteks tambahan brand: {b.brand_context or '-'}
- Cuplikan teks situs resmi:
{(req.official_text or '(tidak tersedia)')[:1800]}

=== SITUS TARGET YANG DIPERIKSA ===
- Host: {t.host}
- URL: {t.url}
- Sumber temuan: {t.discovered_via}
- Judul halaman: {t.title or '-'}
- Sinyal otomatis terdeteksi: {signals_str}
- Teks halaman:
{(t.text or '(kosong)')[:3200]}

=== RUBRIK PENILAIAN (WAJIB IKUTI) ===
Nilai 4 dimensi berikut (masing-masing 0 sampai 25; total = risk_score 0..100):
1. domain_similarity (0-25): typosquatting, ejaan mirip, TLD mencurigakan, atau menyisipkan kata promo/cod/official di domain tak resmi.
2. visual_brand_copy (0-25): jika screenshot dilampirkan, periksa apakah meniru logo, warna, layout, atau foto produk resmi. Jika tanpa screenshot, nilai dari klaim visual/branding di teks.
3. price_offer_anomaly (0-25): diskon ekstrem (50-90%), harga jauh di bawah rentang resmi, atau jebakan COD/flash sale mendesak.
4. identity_contact_mismatch (0-25): nomor WhatsApp/kontak tidak cocok, mengaku "gudang pusat/resmi" tanpa alamat jelas, atau tidak ada halaman legal/kontak resmi.

Aturan klasifikasi verdict:
- "fake_shop": toko tiruan yang menipu/meniru brand.
- "counterfeit_listing": listing produk palsu di marketplace.
- "typosquat_domain": domain plesetan/typosquat yang aktif/redirect.
- "impersonation_profile": akun medsos/profil penyamaran.
- "authorized_retailer": penjual resmi/terpercaya.
- "unauthorized_reseller": toko biasa yang menjual ulang tanpa status mitra (risiko sedang).
- "legitimate_unrelated": berita, review, atau situs sah yang tidak melanggar merek.

Berikan output HANYA dalam JSON valid sesuai schema. Semua penjelasan (reasons, offer, report_reason, recommended_action) WAJIB dalam Bahasa Indonesia yang ringkas dan faktual.
"""

    parts: list[dict] = [{"text": prompt}]
    if req.official_screenshot_base64:
        parts.append({"text": "Gambar 1: Screenshot situs RESMI sebagai pembanding."})
        parts.append(
            {
                "inlineData": {
                    "mimeType": "image/png",
                    "data": req.official_screenshot_base64,
                }
            }
        )
    if t.screenshot_base64:
        parts.append({"text": "Gambar 2: Screenshot situs TARGET yang sedang diperiksa."})
        parts.append(
            {
                "inlineData": {
                    "mimeType": "image/png",
                    "data": t.screenshot_base64,
                }
            }
        )

    payload = {
        "contents": [{"parts": parts}],
        "generationConfig": {
            "temperature": 0.15,
            "responseMimeType": "application/json",
            "responseSchema": {
                "type": "OBJECT",
                "properties": {
                    "verdict": {
                        "type": "STRING",
                        "enum": [
                            "fake_shop",
                            "counterfeit_listing",
                            "typosquat_domain",
                            "impersonation_profile",
                            "authorized_retailer",
                            "unauthorized_reseller",
                            "legitimate_unrelated",
                        ],
                    },
                    "confidence": {"type": "STRING", "enum": ["low", "medium", "high"]},
                    "domain_similarity": {"type": "INTEGER"},
                    "visual_brand_copy": {"type": "INTEGER"},
                    "price_offer_anomaly": {"type": "INTEGER"},
                    "identity_contact_mismatch": {"type": "INTEGER"},
                    "reasons": {"type": "ARRAY", "items": {"type": "STRING"}},
                    "evidence_signals": {"type": "ARRAY", "items": {"type": "STRING"}},
                    "offer": {"type": "STRING"},
                    "report_reason": {"type": "STRING"},
                    "recommended_action": {"type": "STRING"},
                },
                "required": [
                    "verdict",
                    "confidence",
                    "domain_similarity",
                    "visual_brand_copy",
                    "price_offer_anomaly",
                    "identity_contact_mismatch",
                    "reasons",
                    "evidence_signals",
                    "offer",
                    "report_reason",
                    "recommended_action",
                ],
            },
        },
    }

    endpoint = (
        f"https://generativelanguage.googleapis.com/v1beta/models/{s.gemini_model}:generateContent"
    )
    data = None
    last_err = ""
    async with httpx.AsyncClient(timeout=60.0) as client:
        for attempt in range(3):
            resp = await client.post(endpoint, params={"key": s.gemini_api_key}, json=payload)
            if resp.status_code == 200:
                data = resp.json()
                break
            last_err = f"Gemini API HTTP {resp.status_code}: {resp.text[:300]}"
            if resp.status_code in (429, 500, 503) and attempt < 2:
                await asyncio.sleep(2.0 * (attempt + 1))
                continue
            raise RuntimeError(last_err)

    if not data or not data.get("candidates"):
        raise RuntimeError(f"Gemini tidak mengembalikan kandidat jawaban: {str(data)[:250]}")

    parts_out = (data["candidates"][0].get("content") or {}).get("parts") or []
    if not parts_out or "text" not in parts_out[0]:
        raise RuntimeError(f"Respons Gemini kosong/diblokir: {str(data['candidates'][0])[:250]}")

    raw_text = parts_out[0]["text"]
    parsed = json.loads(raw_text)

    d_sim = max(0, min(25, int(parsed.get("domain_similarity", 0))))
    v_copy = max(0, min(25, int(parsed.get("visual_brand_copy", 0))))
    p_anom = max(0, min(25, int(parsed.get("price_offer_anomaly", 0))))
    i_mis = max(0, min(25, int(parsed.get("identity_contact_mismatch", 0))))
    total_score = max(0, min(100, d_sim + v_copy + p_anom + i_mis))

    verdict = parsed.get("verdict", "legitimate_unrelated")
    if verdict not in VERDICT_LABELS:
        verdict = "legitimate_unrelated"

    abusive_verdicts = {
        "fake_shop",
        "counterfeit_listing",
        "typosquat_domain",
        "impersonation_profile",
        "unauthorized_reseller",
    }
    is_infringement = verdict in abusive_verdicts and total_score >= req.min_risk_score

    return FindingResult(
        host=t.host,
        url=t.url,
        discovered_via=t.discovered_via,
        verdict=verdict,
        verdict_label=VERDICT_LABELS[verdict],
        is_infringement=is_infringement,
        risk_score=total_score,
        confidence=parsed.get("confidence", "medium"),
        breakdown=RiskBreakdown(
            domain_similarity=d_sim,
            visual_brand_copy=v_copy,
            price_offer_anomaly=p_anom,
            identity_contact_mismatch=i_mis,
        ),
        reasons=[str(x).strip() for x in parsed.get("reasons", []) if str(x).strip()][:4],
        evidence_signals=[
            str(x).strip() for x in parsed.get("evidence_signals", []) if str(x).strip()
        ][:6],
        page_signals=t.page_signals,
        offer=str(parsed.get("offer", "")).strip()[:120],
        report_reason=str(parsed.get("report_reason", "")).strip()[:160],
        recommended_action=str(parsed.get("recommended_action", "")).strip()[:200],
        http_status=t.http_status,
        checked_at=now,
    )
