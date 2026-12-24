# Kerangka Anggota 2 — cara menjalankan

## 1. Database (Supabase)
1. Buat project di supabase.com.
2. SQL Editor → tempel isi `supabase/schema.sql` → Run.
3. Storage → buat bucket privat `evidence`.
4. Salin URL + service_role key ke `backend/.env` (lihat `.env.example`).

## 2. Backend (FastAPI)
```bash
cd backend
python -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
playwright install chromium
cp .env.example .env   # lalu isi
uvicorn app.main:app --reload --port 8000
```
Cek: http://localhost:8000/health dan http://localhost:8000/sim/glowra-official/

## 3. Frontend (Next.js)
```bash
cd frontend
npm install
cp .env.example .env.local
npm run dev
```
Buka http://localhost:3000

## Titik sambung dengan tim
- Anggota 3 mengisi `backend/app/agent/runner.py` (fungsi `run_patrol`). Kamu cukup memanggilnya.
- Anggota 4 mengganti warna di `frontend/tailwind.config.ts` dan merapikan halaman.
- Gembok HITL: `backend/app/services/approval.py` + `routers/findings.py` (`/takedown` balas 403 tanpa token).

## Sisa tugasmu (urut jadwal)
- 23–25 Des: 6 toko simulasi (`sim-stores/`, termasuk endpoint 503 untuk `glowra-diskon-dead`), robot screenshot Playwright + `ssrf_guard.py`.
- 26–28 Des: PDF bukti + SHA256 (`services/evidence.py`), halaman /inbox, SSE sudah ada kerangkanya.
- 29–30 Des: gabung FE+BE+AI, deploy (Vercel + Cloud Run), tombol Reset Demo.
- 31 Des–2 Jan: rate limit (sudah dipasang 3/jam), replay hasil tersimpan.
