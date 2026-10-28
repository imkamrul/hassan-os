-- =============================================================
-- Hassan CRM — Migration 004: Create Projects Table
-- Version: 004
-- =============================================================
-- Description:
-- Creates the public.projects table for Hassan Construction.
-- Links projects to customers (public.customers) and user_id (auth.users).
-- Prevents accidental deletion of customers if projects exist (on delete restrict).
-- All RLS policies strictly hardened to 'authenticated' role.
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

create table if not exists public.projects (
  id                      uuid primary key default gen_random_uuid(),
  created_at              timestamptz not null default now(),
  updated_at              timestamptz not null default now(),
  user_id                 uuid not null references auth.users(id) on delete cascade,

  -- Project identification
  name                    text not null check (char_length(name) >= 2),
  project_code            text not null check (char_length(project_code) >= 2),
  customer_id             uuid not null references public.customers(id) on delete restrict,

  -- Project details
  project_type            text not null check (project_type in ('residential', 'commercial', 'renovation', 'other')),
  site_address            text not null,
  description             text,

  -- Financials & Schedule
  contract_value          numeric(14,2) not null default 0 check (contract_value >= 0),
  start_date              date,
  planned_completion_date date,
  actual_completion_date  date,

  -- Status lifecycle
  status                  text not null default 'Planning'
                          check (status in ('Planning', 'Quotation', 'Approved', 'In Progress', 'On Hold', 'Completed', 'Cancelled')),

  notes                   text,

  -- Constraints
  constraint check_project_dates check (
    planned_completion_date is null or start_date is null or planned_completion_date >= start_date
  ),
  constraint uq_projects_code_user unique (user_id, project_code)
);

-- Indexes
create index if not exists idx_projects_user_id     on public.projects (user_id);
create index if not exists idx_projects_customer_id on public.projects (customer_id);
create index if not exists idx_projects_status      on public.projects (status);
create index if not exists idx_projects_created_at  on public.projects (created_at desc);

-- Trigger for updated_at
drop trigger if exists projects_set_updated_at on public.projects;
create trigger projects_set_updated_at
  before update on public.projects
  for each row
  execute function public.set_updated_at();

-- RLS
alter table public.projects enable row level security;

drop policy if exists "Users can view own projects"   on public.projects;
drop policy if exists "Users can insert own projects"  on public.projects;
drop policy if exists "Users can update own projects"  on public.projects;
drop policy if exists "Users can delete own projects"  on public.projects;

create policy "Users can view own projects"
  on public.projects for select to authenticated
  using (auth.uid() = user_id);

create policy "Users can insert own projects"
  on public.projects for insert to authenticated
  with check (
    auth.uid() = user_id
    and exists (
      select 1 from public.customers c
      where c.id = customer_id and c.user_id = auth.uid()
    )
  );

create policy "Users can update own projects"
  on public.projects for update to authenticated
  using (auth.uid() = user_id)
  with check (
    auth.uid() = user_id
    and exists (
      select 1 from public.customers c
      where c.id = customer_id and c.user_id = auth.uid()
    )
  );

create policy "Users can delete own projects"
  on public.projects for delete to authenticated
  using (auth.uid() = user_id);
