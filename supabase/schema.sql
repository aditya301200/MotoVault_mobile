-- ============================================================================
-- MotoVault Supabase PostgreSQL Schema & Row Level Security (RLS)
-- ============================================================================

-- 1. Unified Fuel & Maintenance Logs
create table if not exists public.vehicle_logs (
  id uuid primary key default gen_random_uuid(),
  entry_type text not null default 'fuel' check (entry_type in ('fuel', 'maintenance')),
  excel_id integer,
  log_date text not null, -- YYYY-MM-DD
  fill_time text default '', -- HH:mm:ss IST for same-day ordering
  vehicle text not null,
  rider text not null,
  entry_mode text,
  odo_before numeric(10,1) default 0,
  odo_after numeric(10,1) default 0,
  distance_km numeric(10,1) default 0,
  litres numeric(10,2) default 0,
  total_cost numeric(10,2) default 0,
  price_per_litre numeric(10,2) default 0,
  mileage_kmpl numeric(10,2) default 0,
  fuel_cost_per_km numeric(10,2) default 0,
  station text,
  payment_method text,
  fuel_points numeric(10,2) default 0,
  service_type text,
  notes text,
  settled_cycle_id uuid,
  is_deleted boolean not null default false,
  deleted_at bigint, -- epoch ms for 3-day recycle bin
  created_by_email text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_vehicle_logs_active_date
  on public.vehicle_logs (is_deleted, entry_type, log_date);

-- 2. Vehicle PUC & Insurance Expiry Dates (Single-row settings)
create table if not exists public.vehicle_docs (
  id text primary key default 'default',
  apache_puc text default '',
  apache_insurance text default '',
  jupiter_puc text default '',
  jupiter_insurance text default '',
  updated_by text,
  updated_at timestamptz not null default now()
);

insert into public.vehicle_docs (id)
values ('default')
on conflict (id) do nothing;

-- 3. HDFC IndianOil Fuel Point Redemptions
create table if not exists public.fp_redemptions (
  id uuid primary key default gen_random_uuid(),
  iso_date text not null, -- YYYY-MM-DD
  fp numeric(10,2) not null check (fp > 0),
  rupee_value numeric(10,2) not null,
  note text not null default 'Dwaraka Service Station (IndianOil)',
  created_at timestamptz not null default now()
);

-- 4. Abhijit Jupiter Completed Settlement Cycles
create table if not exists public.settlement_cycles (
  id uuid primary key default gen_random_uuid(),
  settled_date text not null, -- DD-MM-YYYY
  amount numeric(10,2) not null,
  mode text not null default 'net' check (mode in ('net', 'gross')),
  log_ids uuid[] not null default '{}',
  log_count integer not null default 0,
  date_range text not null,
  bits_included jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now()
);

-- 5. Abhijit Jupiter Active Partial ("Bit") Payments
create table if not exists public.settlement_partial_payments (
  id uuid primary key default gen_random_uuid(),
  iso_date text not null, -- YYYY-MM-DD
  amount numeric(10,2) not null check (amount > 0),
  note text not null default 'UPI',
  created_at timestamptz not null default now()
);

-- ============================================================================
-- Enable Row Level Security (RLS) & Family Email Allowlist
-- ============================================================================
-- Replace the two placeholder emails below with your and Abhijit's real Gmail addresses!

create or replace function public.is_motovault_member()
returns boolean
language sql
stable
security definer
as $$
  select lower(coalesce(auth.jwt() ->> 'email', '')) in (
    'adityadas3012000ad@gmail.com',
    'vampadi750@gmail.com'
  );
$$;

alter table public.vehicle_logs enable row level security;
alter table public.vehicle_docs enable row level security;
alter table public.fp_redemptions enable row level security;
alter table public.settlement_cycles enable row level security;
alter table public.settlement_partial_payments enable row level security;

create policy "MotoVault members full access on vehicle_logs"
  on public.vehicle_logs for all
  using (public.is_motovault_member())
  with check (public.is_motovault_member());

create policy "MotoVault members full access on vehicle_docs"
  on public.vehicle_docs for all
  using (public.is_motovault_member())
  with check (public.is_motovault_member());

create policy "MotoVault members full access on fp_redemptions"
  on public.fp_redemptions for all
  using (public.is_motovault_member())
  with check (public.is_motovault_member());

create policy "MotoVault members full access on settlement_cycles"
  on public.settlement_cycles for all
  using (public.is_motovault_member())
  with check (public.is_motovault_member());

create policy "MotoVault members full access on settlement_partial_payments"
  on public.settlement_partial_payments for all
  using (public.is_motovault_member())
  with check (public.is_motovault_member());

-- ============================================================================
-- Enable Supabase Realtime on All 5 Tables
-- ============================================================================
alter publication supabase_realtime add table
  public.vehicle_logs,
  public.vehicle_docs,
  public.fp_redemptions,
  public.settlement_cycles,
  public.settlement_partial_payments;