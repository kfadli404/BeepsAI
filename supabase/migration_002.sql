-- Beeps AI — migrasi 002
-- Jalankan SEKALI di Supabase > SQL Editor (untuk database yang sudah dibuat dari schema.sql versi awal).

-- 1) Status baru OFFICIAL (situs resmi sebagai pembanding)
alter table findings drop constraint if exists findings_status_check;
alter table findings add constraint findings_status_check
  check (status in ('WHITELISTED_AUTO','OFFICIAL','AWAITING_HITL','UNREACHABLE',
                    'SAFE','APPROVED_TAKEDOWN','MARKED_PARTNER','DISMISSED'));

-- 2) Detail temuan (penawaran, alasan laporan, kode HTTP)
alter table findings add column if not exists details jsonb;

-- 3) Nomor urut pemindaian (#024) dan ringkasan langkah AI
alter table agent_runs add column if not exists run_number serial;
alter table agent_runs add column if not exists summary jsonb;
