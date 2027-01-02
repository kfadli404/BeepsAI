# Panduan Menjalankan Beeps AI (Lokal & Cloud Run)

**Beeps AI — One Beep Ahead.** Aplikasi untuk memeriksa kemiripan nama domain (tautan tiruan) terhadap situs resmi sebuah merek. Panduan ini untuk menjalankannya di komputer sendiri (Windows PowerShell). Ada dua bagian:
- **Aplikasi utama (`http://localhost:3000`)**: Pindai Gratis, Advanced Search (sampai 100 domain), Tinjauan, Laporan, dan Paket Bukti PDF. Aplikasi **tidak membuka situs** yang diperiksa. Akun, merek, riwayat, dan laporan disimpan di **browser (localStorage)**, jadi **tidak perlu database**. Tampilan responsif untuk desktop dan mobile.
- **Patroli Web (`http://localhost:3000/patroli-web`)**: Demo pemindaian internet sungguhan untuk merek apa pun melalui **AI Service** (lokal atau Google Cloud Run). Bagian ini opsional dan butuh kunci Gemini.

**Aturan skor (maks 100):** di luar daftar resmi +60, nama mirip/tertanam +20, domain resmi tersisip +10, karakter internasional +10. Skor 60 ke atas masuk antrean Tinjauan (80+ prioritas tinggi, 60–79 prioritas sedang).

> **Mau cepat?** Untuk aplikasi utama cukup Bagian 1, 3 (backend), dan 4 (frontend). Bagian 2 (Supabase) hanya untuk fitur lama dan boleh dilewati.

---

## Prasyarat

| Alat | Versi | Catatan |
|---|---|---|
| Python | **3.12** | Python 3.13+ belum memiliki wheel siap pakai untuk beberapa paket. Install cepat: `winget install Python.Python.3.12` |
| Node.js | 20 ke atas | Untuk frontend Next.js |
| Git | Terbaru | |
| Akun Supabase | Gratis | **Opsional**, hanya untuk fitur simulasi lama. Tidak dibutuhkan aplikasi utama |

> **Khusus Windows PowerShell (sekali saja):** jika perintah `npm` atau `.venv\Scripts\activate` diblokir oleh Execution Policy, jalankan dulu:
> ```powershell
> Set-ExecutionPolicy -Scope CurrentUser -ExecutionPolicy RemoteSigned
> ```

---

## 1. Ambil kode

```powershell
git clone https://github.com/kfadli404/BeepsAI.git
cd BeepsAI
```

---

## 2. Siapkan database Supabase — Opsional (fitur simulasi lama)

Lewati bagian ini jika hanya memakai aplikasi utama.

1. Buka Supabase Dashboard → **SQL Editor**.
2. Jalankan isi [supabase/schema.sql](supabase/schema.sql).
3. Jika database dibuat dari versi lama schema, jalankan juga [supabase/migration_002.sql](supabase/migration_002.sql).
4. **Wajib untuk project Supabase baru** (agar `service_role` tidak terkena error `permission denied for table brands`):
   ```sql
   GRANT USAGE ON SCHEMA public TO service_role;
   GRANT ALL PRIVILEGES ON ALL TABLES IN SCHEMA public TO service_role;
   GRANT ALL PRIVILEGES ON ALL SEQUENCES IN SCHEMA public TO service_role;
   ```

---

## 3. Setup Backend (`backend/`)

```powershell
cd backend
py -3.12 -m venv .venv
.venv\Scripts\activate
pip install -r requirements.txt
playwright install chromium
copy .env.example .env
```

Aplikasi utama langsung jalan tanpa mengisi `.env`. Isi `backend\.env` hanya jika memakai fitur lama atau AI Service:
- `SUPABASE_URL`: Project URL dari Supabase (**tanpa** `/rest/v1/`, contoh: `https://xxxx.supabase.co`).
- `SUPABASE_SERVICE_KEY`: **Secret key** (`sb_secret_...`) atau legacy `service_role` key dari **Project Settings → API Keys**.
- `AGENT_MODE`:
  - `demo` — memakai skor demo tanpa kuota Gemini.
  - `live` — memakai penilaian multimodal Gemini AI.
- Jika memakai `AGENT_MODE=live`, isi salah satu:
  - **Pakai AI Service di Google Cloud Run (disarankan untuk tim)**: isi `AI_SERVICE_URL` dengan URL Cloud Run tim + `AI_SERVICE_API_KEY` (jika diaktifkan). Tidak perlu isi `GEMINI_API_KEY` di laptop masing-masing.
  - **Atau panggil Gemini langsung dari backend**: isi `GEMINI_API_KEY` dan kosongkan `AI_SERVICE_URL`.

> **Keamanan:** Jangan pernah men-commit file `.env` atau `.env.local` dan jangan kirim API key lewat grup publik.

---

## 4. Setup Frontend (`frontend/`)

```powershell
cd ..\frontend
npm install
copy .env.example .env.local
```

Buka `frontend\.env.local` dan sesuaikan:
```env
NEXT_PUBLIC_API_BASE=http://127.0.0.1:8000
# Isi dengan URL Google Cloud Run tim, atau http://127.0.0.1:8001 jika menjalankan ai-service di lokal
NEXT_PUBLIC_AI_SERVICE_URL=http://127.0.0.1:8001
```

---

## 5. Setup AI Service Lokal (`ai-service/`) — Opsional

Langkah ini **hanya perlu** jika kamu ingin menjalankan atau mengembangkan `ai-service` secara lokal di port `8001` (tidak perlu jika sudah memakai URL Google Cloud Run tim):

```powershell
cd ..\ai-service
copy .env.example .env
```

Isi `ai-service\.env`:
- `GEMINI_API_KEY`: API key Gemini (model bawaan `gemini-3.5-flash-lite`).
- `SERPER_API_KEY` *(opsional, sangat disarankan)*: API key gratis dari [serper.dev](https://serper.dev) untuk hasil Google SERP yang jauh lebih lengkap.
- `AI_SERVICE_API_KEY` *(opsional)*: kosongkan di lokal, atau isi token rahasia untuk proteksi di Cloud Run.

Panduan deploy `ai-service` ke Google Cloud Run tersedia di [ai-service/README.md](ai-service/README.md).

---

## 6. Menjalankan Aplikasi

### Cara cepat (1 perintah dari root `BeepsAI`)

- **Jika memakai AI Service di Google Cloud Run** (hanya menyalakan Backend `8000` + Frontend `3000`):
  ```powershell
  .\start-dev.ps1 -NoAiService
  ```
- **Jika menjalankan semua service di lokal** (Backend `8000` + AI Service `8001` + Frontend `3000`):
  ```powershell
  .\start-dev.ps1
  ```

### Cara manual (terminal terpisah)

- **Terminal 1 (Backend — port 8000):**
  ```powershell
  cd backend
  .\.venv\Scripts\uvicorn.exe app.main:app --reload --port 8000
  ```
- **Terminal 2 (Frontend — port 3000):**
  ```powershell
  cd frontend
  npm run dev
  ```
- **Terminal 3 (AI Service lokal — port 8001, opsional):**
  ```powershell
  cd ai-service
  ..\backend\.venv\Scripts\uvicorn.exe app.main:app --reload --port 8001
  ```

### Cek alamat lokal
- Aplikasi utama: <http://localhost:3000>
- Patroli Web (internet langsung): <http://localhost:3000/patroli-web>
- Backend health check: <http://127.0.0.1:8000/health> → `{"ok":true}`
- API skor domain (Swagger): <http://127.0.0.1:8000/docs> → `POST /api/domain/scan` dan `/api/domain/bulk`
- AI Service Swagger (jika run lokal): <http://127.0.0.1:8001/docs>

**Uji cepat backend:** `cd backend` lalu `python tests/test_domain_score.py` (8 tes harus PASS).

---

## 7. Coba alurnya

### A. Aplikasi utama
1. Di beranda, isi **Domain resmi** `ronastudio.id` dan **Tautan** `ronastudio-promo.id`, klik **Pindai Gratis**. Hasil yang diharapkan: **80/100 · Prioritas tinggi**.
2. Klik **Daftar gratis**, buat akun lokal, lalu **Siapkan merek** (nama, situs resmi, harga acuan, mitra, kata kunci).
3. Klik **Advanced Search**, tempel beberapa domain (satu per baris), lalu **Mulai pemeriksaan**.
4. Buka **Tinjauan**, pilih temuan, lalu **Laporkan situs**, **Tandai mitra**, atau **Abaikan**.
5. Buka **Laporan** → **Paket bukti PDF** → **Cetak / Simpan PDF**. Laporan ini **simulasi dan hanya tersimpan di perangkat**, bukan laporan resmi ke pihak berwajib.

### B. Patroli Web Langsung (`/patroli-web`)
1. Buka menu **Patroli Web** di header (<http://localhost:3000/patroli-web>).
2. Klik **Isi contoh HMNS** atau masukkan nama merek & URL situs resmi apa pun.
3. Klik **Mulai Patroli Web** untuk menjalankan discovery (Google SERP / Bing / typosquat live DNS / `crt.sh`), safe crawler Playwright, dan analisis multimodal Gemini (teks + screenshot).

---

## Batasan keamanan

- **Aplikasi utama**: hanya membandingkan teks nama domain, tidak mengakses situs yang diperiksa. Data pengguna tidak meninggalkan browser.
- **Fitur simulasi lama (`backend/`)**: hanya boleh memindai 6 host dalam daftar izin (`ALLOWED_SCAN_HOSTS`). Laporan takedown tanpa token persetujuan satu kali dari manusia ditolak dengan HTTP 403 dan hanya masuk ke Kotak masuk simulasi.
- **Mode Patroli Web (`ai-service/`)**: dilindungi SSRF guard berbasis IP publik (memblokir `localhost`, IP private, dan metadata cloud) serta opsi proteksi `X-API-Key`.

---

## Masalah umum

| Gejala | Penyebab dan solusi |
|---|---|
| `npm` atau `.venv\Scripts\activate` diblokir PowerShell | Jalankan `Set-ExecutionPolicy -Scope CurrentUser -ExecutionPolicy RemoteSigned` |
| `pip install` gagal membangun `greenlet` atau `pydantic-core` | Versi Python terlalu baru (3.13/3.14). Gunakan Python 3.12 (`py -3.12 -m venv .venv`) |
| `uvicorn` tidak dikenali | Venv belum aktif. Gunakan `.\.venv\Scripts\uvicorn.exe ...` atau jalankan `.venv\Scripts\activate` |
| `PGRST125: Invalid path specified in request URL` | `SUPABASE_URL` di `backend\.env` ada tambahan `/rest/v1/`. Hapus sehingga hanya `https://xxxx.supabase.co` |
| `42501: permission denied for table brands` | Jalankan query `GRANT` untuk `service_role` di Supabase SQL Editor (lihat Langkah 2) |
| `Invalid API key` Supabase | Kunci salah/kosong di `backend\.env`, atau paket `supabase` lama (`pip install -U supabase`) |
| `404 Not Found` saat hit `/v1/patrol` di port `8001` | `uvicorn` dijalankan dari folder `backend`, bukan `ai-service`. Pindah ke `cd ai-service` lalu jalankan ulang |
| `Failed to fetch` di halaman `/patroli-web` | Cek `NEXT_PUBLIC_AI_SERVICE_URL` di `frontend\.env.local`, pastikan mengarah ke URL Cloud Run atau port `8001` yang aktif, lalu restart `npm run dev` |
| Pemindaian gagal, `NotImplementedError` | Pastikan sudah menjalankan `playwright install chromium` di dalam `.venv` |
