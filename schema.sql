-- VIN Coverage Lookup — database schema
-- Paste into Supabase SQL editor (Dashboard → SQL Editor → New query → Run),
-- then run seed.sql the same way.

create table if not exists public.vehicles (
  vin             text primary key,
  year            integer not null,
  make            text not null,
  model           text not null,
  trim            text,
  color           text,
  odometer_miles  integer,
  sold_by         text,
  owner_name      text,
  created_at      timestamptz not null default now()
);

create table if not exists public.coverages (
  id               bigint generated always as identity primary key,
  vin              text not null references public.vehicles (vin) on delete cascade,
  product_type     text not null,
  issuer           text not null,
  -- Snapshot status at seed time. The app recomputes live status from
  -- expiration_date (expired < today, expiring_soon within 90 days, else
  -- active), so this column never needs updating for the demo.
  status           text not null check (status in ('active', 'expiring_soon', 'expired')),
  start_date       date not null,
  expiration_date  date not null,
  mileage_limit    text,
  deductible       text,
  contract_number  text not null unique,
  created_at       timestamptz not null default now()
);

create index if not exists coverages_vin_idx on public.coverages (vin);
create index if not exists coverages_expiration_idx on public.coverages (expiration_date);

-- Row-level security: on, with public read-only access for the demo.
-- The anon key can SELECT and nothing else. Writes require the service role
-- key (never put that in front-end code) or an authenticated policy added later.
alter table public.vehicles enable row level security;
alter table public.coverages enable row level security;

drop policy if exists "public read vehicles" on public.vehicles;
create policy "public read vehicles"
  on public.vehicles for select
  to anon, authenticated
  using (true);

drop policy if exists "public read coverages" on public.coverages;
create policy "public read coverages"
  on public.coverages for select
  to anon, authenticated
  using (true);
