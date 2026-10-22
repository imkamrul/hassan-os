-- =============================================================
-- Hassan CRM — Leads Table Migration
-- Version: 001
-- Run this in your Supabase SQL Editor (Dashboard → SQL Editor)
-- =============================================================

-- Enable UUID generation (usually already enabled)
create extension if not exists "pgcrypto";

-- -------------------------------------------------------
-- 1. Create the leads table
-- -------------------------------------------------------
create table if not exists public.leads (
  id            uuid primary key default gen_random_uuid(),
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  user_id       uuid not null references auth.users(id) on delete cascade,

  -- Contact information
  name          text not null check (char_length(name) >= 2),
  phone         text not null check (char_length(phone) >= 10),
  email         text,
  address       text,

  -- Project details
  service_required text not null default 'New House Construction',
  lead_source      text not null default 'Referral',
  budget_min       numeric(12,2),
  budget_max       numeric(12,2),
  expected_start_date date,

  -- Pipeline
  status        text not null default 'New Enquiry'
                check (status in (
                  'New Enquiry', 'Contacted', 'Qualified',
                  'Consultation/Site Visit', 'Estimation',
                  'Quotation Sent', 'Negotiation', 'Won', 'Lost'
                )),
  notes         text,
  follow_up_date date,

  -- Outcome (only relevant when status = 'Lost')
  loss_reason   text,

  -- Constraints
  constraint budget_range_valid check (
    budget_min is null or budget_max is null or budget_min <= budget_max
  )
);

-- -------------------------------------------------------
-- 2. Indexes for common queries
-- -------------------------------------------------------
create index if not exists idx_leads_user_id     on public.leads (user_id);
create index if not exists idx_leads_status      on public.leads (status);
create index if not exists idx_leads_follow_up   on public.leads (follow_up_date)
  where follow_up_date is not null;
create index if not exists idx_leads_created_at  on public.leads (created_at desc);

-- -------------------------------------------------------
-- 3. Auto-update the updated_at timestamp
-- -------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger as $$
begin
  new.updated_at = now();
  return new;
end;
$$ language plpgsql;

drop trigger if exists leads_set_updated_at on public.leads;
create trigger leads_set_updated_at
  before update on public.leads
  for each row
  execute function public.set_updated_at();

-- -------------------------------------------------------
-- 4. Row Level Security (RLS)
--    Only the authenticated owner can see/modify their leads.
-- -------------------------------------------------------
alter table public.leads enable row level security;

-- Drop existing policies to make this migration idempotent
drop policy if exists "Users can view own leads"   on public.leads;
drop policy if exists "Users can insert own leads"  on public.leads;
drop policy if exists "Users can update own leads"  on public.leads;
drop policy if exists "Users can delete own leads"  on public.leads;

create policy "Users can view own leads"
  on public.leads for select
  using (auth.uid() = user_id);

create policy "Users can insert own leads"
  on public.leads for insert
  with check (auth.uid() = user_id);

create policy "Users can update own leads"
  on public.leads for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "Users can delete own leads"
  on public.leads for delete
  using (auth.uid() = user_id);

-- -------------------------------------------------------
-- Done! Your leads table is ready.
-- -------------------------------------------------------
