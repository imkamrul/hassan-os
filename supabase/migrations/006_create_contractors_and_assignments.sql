-- =============================================================
-- Hassan CRM — Migration 006: Create Contractors and Project Assignments
-- Version: 006
-- =============================================================
-- Description:
-- 1. Creates public.contractors (directory for masons, skilled labor, subcontractors, and firms).
-- 2. Creates public.project_contractors (many-to-many junction table assigning contractors to projects).
-- 3. Enables RLS on both tables, strictly restricted to 'authenticated' users matching auth.uid().
-- 4. Ensures ON DELETE RESTRICT on active assignments to preserve cost and labor history.
-- =============================================================

create extension if not exists "pgcrypto";

-- Ensure timestamp updater function exists
create or replace function public.set_updated_at()
returns trigger as $$
begin
  new.updated_at = now();
  return new;
end;
$$ language plpgsql;

-- -------------------------------------------------------
-- 1. Contractors & Masons Directory
-- -------------------------------------------------------
create table if not exists public.contractors (
  id              uuid primary key default gen_random_uuid(),
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  user_id         uuid not null references auth.users(id) on delete cascade,

  -- Identification
  name            text not null check (char_length(name) >= 2),
  entity_type     text not null default 'individual' check (entity_type in ('individual', 'business')),
  trade           text not null check (char_length(trade) >= 2), -- e.g. Masonry, Carpentry, Plumbing, Electrical, RCC/Steel

  -- Contact & Location
  phone           text not null check (char_length(phone) >= 10),
  email           text,
  address         text,
  service_area    text, -- e.g. Guwahati, Dispur, Nalbari, Lower Assam

  -- Rates (Optional)
  rate_amount     numeric(12,2) check (rate_amount is null or rate_amount >= 0),
  rate_unit       text check (rate_unit in ('per_day', 'per_sqft', 'per_hour', 'lumpsum')),

  -- Operational status
  is_active       boolean not null default true,
  notes           text
);

-- Indexes for contractors
create index if not exists idx_contractors_user_id   on public.contractors (user_id);
create index if not exists idx_contractors_trade     on public.contractors (trade);
create index if not exists idx_contractors_phone     on public.contractors (phone);
create index if not exists idx_contractors_is_active on public.contractors (is_active);

-- Trigger for contractors updated_at
drop trigger if exists contractors_set_updated_at on public.contractors;
create trigger contractors_set_updated_at
  before update on public.contractors
  for each row
  execute function public.set_updated_at();

-- RLS for contractors
alter table public.contractors enable row level security;

drop policy if exists "Users can view own contractors"   on public.contractors;
drop policy if exists "Users can insert own contractors"  on public.contractors;
drop policy if exists "Users can update own contractors"  on public.contractors;
drop policy if exists "Users can delete own contractors"  on public.contractors;

create policy "Users can view own contractors"
  on public.contractors for select to authenticated
  using (auth.uid() = user_id);

create policy "Users can insert own contractors"
  on public.contractors for insert to authenticated
  with check (auth.uid() = user_id);

create policy "Users can update own contractors"
  on public.contractors for update to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "Users can delete own contractors"
  on public.contractors for delete to authenticated
  using (auth.uid() = user_id);

-- -------------------------------------------------------
-- 2. Project-Contractor Assignments (Junction Table)
-- -------------------------------------------------------
create table if not exists public.project_contractors (
  id              uuid primary key default gen_random_uuid(),
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  user_id         uuid not null references auth.users(id) on delete cascade,

  -- Foreign keys
  project_id      uuid not null references public.projects(id) on delete cascade,
  contractor_id   uuid not null references public.contractors(id) on delete restrict,

  -- Assignment details
  role_on_project text not null default 'Head Mason', -- e.g. Lead Mason, Tile Specialist, Framing
  agreed_rate     numeric(12,2) check (agreed_rate is null or agreed_rate >= 0),
  rate_unit       text check (rate_unit in ('per_day', 'per_sqft', 'per_hour', 'lumpsum')),
  
  -- Scheduling & Status
  start_date      date,
  end_date        date,
  status          text not null default 'active' check (status in ('assigned', 'active', 'completed', 'terminated')),

  notes           text,

  -- Constraints
  constraint check_assignment_dates check (end_date is null or start_date is null or end_date >= start_date)
);

-- Indexes for project_contractors
create index if not exists idx_proj_contr_user_id       on public.project_contractors (user_id);
create index if not exists idx_proj_contr_project_id    on public.project_contractors (project_id);
create index if not exists idx_proj_contr_contractor_id on public.project_contractors (contractor_id);
create index if not exists idx_proj_contr_status        on public.project_contractors (status);

-- Partial index preventing duplicate active assignments for the same contractor on the same project
create unique index if not exists uq_active_contractor_project
  on public.project_contractors (project_id, contractor_id)
  where status in ('assigned', 'active');

-- Trigger for project_contractors updated_at
drop trigger if exists project_contractors_set_updated_at on public.project_contractors;
create trigger project_contractors_set_updated_at
  before update on public.project_contractors
  for each row
  execute function public.set_updated_at();

-- RLS for project_contractors
alter table public.project_contractors enable row level security;

drop policy if exists "Users can view own project_contractors"   on public.project_contractors;
drop policy if exists "Users can insert own project_contractors"  on public.project_contractors;
drop policy if exists "Users can update own project_contractors"  on public.project_contractors;
drop policy if exists "Users can delete own project_contractors"  on public.project_contractors;

create policy "Users can view own project_contractors"
  on public.project_contractors for select to authenticated
  using (auth.uid() = user_id);

create policy "Users can insert own project_contractors"
  on public.project_contractors for insert to authenticated
  with check (
    auth.uid() = user_id
    and exists (
      select 1 from public.projects p
      where p.id = project_id and p.user_id = auth.uid()
    )
    and exists (
      select 1 from public.contractors c
      where c.id = contractor_id and c.user_id = auth.uid()
    )
  );

create policy "Users can update own project_contractors"
  on public.project_contractors for update to authenticated
  using (auth.uid() = user_id)
  with check (
    auth.uid() = user_id
    and exists (
      select 1 from public.projects p
      where p.id = project_id and p.user_id = auth.uid()
    )
    and exists (
      select 1 from public.contractors c
      where c.id = contractor_id and c.user_id = auth.uid()
    )
  );

create policy "Users can delete own project_contractors"
  on public.project_contractors for delete to authenticated
  using (auth.uid() = user_id);
