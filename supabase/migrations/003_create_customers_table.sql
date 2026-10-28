-- =============================================================
-- Hassan CRM — Migration 003: Create Customers Table
-- Version: 003
-- =============================================================
-- Description:
-- Creates the public.customers table for Hassan Construction.
-- Each customer is linked to the authenticated owner (user_id).
-- An optional source_lead_id references the originating lead in public.leads.
-- On lead deletion, source_lead_id is SET NULL to preserve customer history.
-- Explicitly hardens all RLS policies to the 'authenticated' role.
-- =============================================================

-- Ensure pgcrypto is enabled
create extension if not exists "pgcrypto";

-- Ensure timestamp trigger function exists
create or replace function public.set_updated_at()
returns trigger as $$
begin
  new.updated_at = now();
  return new;
end;
$$ language plpgsql;

-- -------------------------------------------------------
-- 1. Create the customers table
-- -------------------------------------------------------
create table if not exists public.customers (
  id              uuid primary key default gen_random_uuid(),
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  user_id         uuid not null references auth.users(id) on delete cascade,

  -- Contact information
  name            text not null check (char_length(name) >= 2),
  phone           text not null check (char_length(phone) >= 10),
  email           text,
  address         text,

  -- Notes & Historical tracking
  notes           text,
  source_lead_id  uuid references public.leads(id) on delete set null
);

-- -------------------------------------------------------
-- 2. Indexes for search and relationships
-- -------------------------------------------------------
create index if not exists idx_customers_user_id        on public.customers (user_id);
create index if not exists idx_customers_phone          on public.customers (phone);
create index if not exists idx_customers_source_lead_id on public.customers (source_lead_id);
create index if not exists idx_customers_created_at     on public.customers (created_at desc);

-- -------------------------------------------------------
-- 3. Auto-update updated_at timestamp trigger
-- -------------------------------------------------------
drop trigger if exists customers_set_updated_at on public.customers;
create trigger customers_set_updated_at
  before update on public.customers
  for each row
  execute function public.set_updated_at();

-- -------------------------------------------------------
-- 4. Row Level Security (RLS)
--    Strictly restricted to authenticated role, matching auth.uid()
-- -------------------------------------------------------
alter table public.customers enable row level security;

drop policy if exists "Users can view own customers"   on public.customers;
drop policy if exists "Users can insert own customers"  on public.customers;
drop policy if exists "Users can update own customers"  on public.customers;
drop policy if exists "Users can delete own customers"  on public.customers;

-- SELECT
create policy "Users can view own customers"
  on public.customers
  for select
  to authenticated
  using (auth.uid() = user_id);

-- INSERT (with cross-tenant source_lead_id protection)
create policy "Users can insert own customers"
  on public.customers
  for insert
  to authenticated
  with check (
    auth.uid() = user_id
    and (
      source_lead_id is null
      or exists (
        select 1 from public.leads l
        where l.id = source_lead_id and l.user_id = auth.uid()
      )
    )
  );

-- UPDATE (with cross-tenant source_lead_id protection)
create policy "Users can update own customers"
  on public.customers
  for update
  to authenticated
  using (auth.uid() = user_id)
  with check (
    auth.uid() = user_id
    and (
      source_lead_id is null
      or exists (
        select 1 from public.leads l
        where l.id = source_lead_id and l.user_id = auth.uid()
      )
    )
  );

-- DELETE
create policy "Users can delete own customers"
  on public.customers
  for delete
  to authenticated
  using (auth.uid() = user_id);

-- End of Migration 003
