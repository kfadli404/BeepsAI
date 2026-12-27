-- Beeps AI — skema database Supabase (Postgres)
-- Jalankan di Supabase Dashboard > SQL Editor.

create extension if not exists "pgcrypto";

-- F1: Brand Vault
create table if not exists brands (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  official_domain text not null,
  logo_url text,
  price_min integer not null,
  price_max integer not null,
  created_at timestamptz not null default now()
);

-- F1: Whitelist reseller resmi
create table if not exists whitelist (
  id uuid primary key default gen_random_uuid(),
  brand_id uuid not null references brands(id) on delete cascade,
  host text not null,
  note text,
  created_at timestamptz not null default now(),
  unique (brand_id, host)
);

-- Satu kali patroli AI
create table if not exists agent_runs (
  id uuid primary key default gen_random_uuid(),
  brand_id uuid references brands(id) on delete set null,
  instruction text not null,
  run_number serial,
  summary jsonb,
  status text not null default 'RUNNING'
    check (status in ('RUNNING','COMPLETED','FAILED')),
  is_replay boolean not null default false,
  client_ip text,
  created_at timestamptz not null default now(),
  finished_at timestamptz
);

-- F3: jejak langkah AI (execution trace)
create table if not exists trace_events (
  id bigserial primary key,
  run_id uuid not null references agent_runs(id) on delete cascade,
  seq integer not null,
  tool_name text not null,
  input jsonb,
  output jsonb,
  status text not null default 'OK',
  duration_ms integer,
  created_at timestamptz not null default now()
);
create index if not exists trace_events_run_idx on trace_events(run_id, seq);

-- Temuan situs mencurigakan per patroli
create table if not exists findings (
  id uuid primary key default gen_random_uuid(),
  run_id uuid not null references agent_runs(id) on delete cascade,
  host text not null,
  status text not null
    check (status in ('WHITELISTED_AUTO','OFFICIAL','AWAITING_HITL','UNREACHABLE',
                      'SAFE','APPROVED_TAKEDOWN','MARKED_PARTNER','DISMISSED')),
  details jsonb,
  risk_score integer check (risk_score between 0 and 100),
  reasons jsonb,
  screenshot_path text,
  screenshot_sha256 text,
  created_at timestamptz not null default now(),
  decided_at timestamptz
);
create index if not exists findings_run_idx on findings(run_id);

-- F4: token persetujuan sekali pakai
create table if not exists approval_tokens (
  token_hash text primary key,
  finding_id uuid not null references findings(id) on delete cascade,
  expires_at timestamptz not null,
  used_at timestamptz,
  created_at timestamptz not null default now()
);

-- F5: kotak masuk simulasi
create table if not exists inbox_messages (
  id uuid primary key default gen_random_uuid(),
  finding_id uuid not null references findings(id) on delete cascade,
  payload jsonb not null,
  pdf_path text,
  pdf_sha256 text,
  created_at timestamptz not null default now()
);

-- Storage bucket (buat manual di Dashboard > Storage): "evidence" (private)

-- Seed demo: Glowra Botanica (data fiktif)
insert into brands (name, official_domain, price_min, price_max)
select 'Glowra Botanica', 'glowrabotanica.id', 129000, 189000
where not exists (select 1 from brands where official_domain = 'glowrabotanica.id');

insert into whitelist (brand_id, host, note)
select id, 'glowra-mitra-bandung', 'Reseller resmi Bandung'
from brands where official_domain = 'glowrabotanica.id'
on conflict do nothing;
