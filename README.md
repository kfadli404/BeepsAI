# Panduan Menjalankan Beeps AI (lokal)

Panduan ini untuk menjalankan Beeps AI di komputer sendiri (Windows). Semua data yang dipakai fiktif (sintetis).

## Prasyarat

| Alat | Versi | Catatan |
|---|---|---|
| Python | **3.12** | Python 3.13 ke atas belum punya paket siap pakai untuk beberapa pustaka |
| Node.js | 20 ke atas | untuk frontend |
| Git | terbaru | |
| Akun Supabase | gratis | minta akses ke project tim |

## 1. Ambil kode

```powershell
git clone https://github.com/kfadli404/BeepsAI.git
cd BeepsAI
```

## 2. Siapkan database (sekali saja per project Supabase)

1. Buka Supabase, lalu **SQL Editor**.
2. Jalankan isi `supabase/schema.sql`.
3. Jika database dibuat dari versi lama schema, jalankan juga `supabase/migration_002.sql`.

## 3. Backend (terminal 1)

```powershell
cd backend
py -3.12 -m venv .venv
.venv\Scripts\activate
pip install -r requirements.txt
playwright install chromium
copy .env.example .env
```

Buka `backend\.env`, isi `SUPABASE_URL` dan `SUPABASE_SERVICE_KEY` (Supabase, Settings, API Keys, **secret key**).

> **Rahasia:** `.env` tidak boleh di-commit dan kunci tidak boleh dikirim lewat chat atau grup. Jika kunci bocor, buat yang baru di Supabase lalu hapus yang lama.

Jalankan server:

```powershell
uvicorn app.main:app --reload --port 8000
```

Cek: <http://127.0.0.1:8000/health> menampilkan `{"ok":true}`.

## 4. Frontend (terminal 2)

```powershell
cd frontend
npm install
npm run dev
```

Buka <http://localhost:3000>.

Jika pesan "Tidak dapat terhubung ke backend" muncul padahal backend jalan, buat `frontend\.env.local`:

```
NEXT_PUBLIC_API_BASE=http://127.0.0.1:8000
```

lalu restart `npm run dev`.

## 5. Coba alurnya

1. Klik **Mulai pemindaian** dan tunggu empat langkah selesai.
2. Buka **Hasil deteksi**. Hasil yang diharapkan: promo-cod (96), flashsale (89), surabaya (63), satu mitra terverifikasi, dan satu situs gagal diakses (HTTP 503).
3. Buka temuan, lalu **Laporkan**. Laporan masuk ke **Kotak masuk** (simulasi, tidak dikirim ke pihak luar).
4. **Atur ulang demo** mengembalikan data ke awal.

## Mode agen

| `AGENT_MODE` | Perilaku |
|---|---|
| `demo` (bawaan) | Robot browser membaca 6 situs simulasi sungguhan, tetapi skor risiko **dibuat skrip, bukan AI**. Tidak memakai kuota Gemini. |
| `live` | Memakai agen Gemini (`backend/app/agent/runner.py`). Perlu `GEMINI_API_KEY`. Dibatasi 3 pemindaian per jam. |

## Batasan keamanan (sesuai PRD)

- AI hanya boleh memindai 6 host dalam daftar izin (`ALLOWED_SCAN_HOSTS`), bukan internet bebas.
- Laporan takedown tanpa token persetujuan satu kali dari manusia ditolak server dengan HTTP 403.
- Laporan hanya masuk ke Kotak masuk di dalam aplikasi.
- Setiap halaman simulasi memuat banner "HALAMAN SIMULASI DATA SINTETIS".

## Masalah umum

| Gejala | Penyebab dan solusi |
|---|---|
| `npm` diblokir PowerShell | `Set-ExecutionPolicy -Scope CurrentUser -ExecutionPolicy RemoteSigned` |
| `pip install` gagal membangun `greenlet` atau `pydantic-core` | Python terlalu baru. Pakai Python 3.12 (`py -3.12 -m venv .venv`) |
| `uvicorn` tidak dikenali | venv belum aktif. Jalankan `.venv\Scripts\activate` |
| `supabase_url is required` | Nilai ditulis di `.env.example`, bukan `.env` |
| `Invalid API key` | Kunci salah atau kosong di `.env`, atau paket `supabase` lama. `pip install -U supabase` |
| Pemindaian gagal, `NotImplementedError` | Pastikan `services/screenshot.py` versi terbaru (`git pull`) dan jalankan `playwright install chromium` |
| `Internal Server Error` di `/api/...` | Lihat terminal backend untuk traceback |
