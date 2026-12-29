# Beeps AI — Standalone AI Agent Service (Google Cloud Run)

Service mandiri milik **Anggota 3 (AI & Agent Engineer)** untuk:
1. **Discovery** kandidat situs tiruan dari brand apa pun (Typosquat + live DNS, `crt.sh`, Gemini Google Search Grounding, dan opsional Serper.dev).
2. **Safe Crawler** (Playwright headless Chromium + SSRF Guard pemblokir IP private/metadata + ekstraktor sinyal scam).
3. **Multimodal Risk Analyzer** (Gemini `gemini-3.5-flash-lite` membandingkan teks + screenshot dengan rubrik 4 dimensi 0–100).

## Jalankan di lokal (untuk development & tuning cepat)

Kamu bisa memakai `.venv` yang sudah ada di `backend\.venv` (atau buat venv sendiri):

```powershell
cd c:\BeepsAI\ai-service
..\backend\.venv\Scripts\uvicorn.exe app.main:app --reload --port 8001
```

Buka **Swagger UI** di http://127.0.0.1:8001/docs untuk langsung mengetes:
- `POST /v1/patrol` — masukkan nama brand & URL situs resmi apa pun di internet!
- `POST /v1/analyze` — analisis 1 situs (dipanggil otomatis oleh `backend/app/agent/runner.py` jika `AI_SERVICE_URL` diisi).

## Deploy ke Google Cloud Run

```bash
cd ai-service
gcloud run deploy beeps-ai-agent \
  --source . \
  --region asia-southeast2 \
  --memory 2Gi \
  --cpu 2 \
  --timeout 300 \
  --concurrency 4 \
  --set-env-vars "GEMINI_MODEL=gemini-3.5-flash-lite" \
  --set-secrets "GEMINI_API_KEY=GEMINI_API_KEY:latest,AI_SERVICE_API_KEY=AI_SERVICE_API_KEY:latest"
```

Setelah ter-deploy, cukup isi URL Cloud Run di `backend/.env`:
```env
AGENT_MODE=live
AI_SERVICE_URL=https://beeps-ai-agent-xxxx-et.a.run.app
AI_SERVICE_API_KEY=isi_token_rahasia_kamu
```
