-- =============================================================
-- Hassan CRM — Migration 005: Create Follow-ups Table
-- Version: 005
-- =============================================================
-- Description:
-- Creates the public.follow_ups table for Hassan Construction.
-- Allows follow-ups to link optionally to a lead, a customer, or a project.
-- Deleting a lead/customer/project sets the reference to NULL to preserve follow-up logs.
-- All RLS policies strictly hardened to 'authenticated' role.
-- =============================================================

create extension if not exists "pgcrypto";

-- Ensure timestamp trigger function exists
create or replace function public.set_updated_at()
returns trigger as $$
begin
  new.updated_at = now();
  return new;
end;
$$ language plpgsql;

create table if not exists public.follow_ups (
  id              uuid primary key default gen_random_uuid(),
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  user_id         uuid not null references auth.users(id) on delete cascade,

  -- Follow-up content
  title           text not null check (char_length(title) >= 2),
  notes           text,

  -- Scheduling
  due_date        date not null,
  due_time        time,

  -- Status & Priority
  status          text not null default 'Pending'
                  check (status in ('Pending', 'Completed', 'Cancelled')),
  priority        text not null default 'Medium'
                  check (priority in ('Low', 'Medium', 'High', 'Urgent')),

  -- Associations (polymorphic links, all on delete set null)
  lead_id         uuid references public.leads(id) on delete set null,
  customer_id     uuid references public.customers(id) on delete set null,
  project_id      uuid references public.projects(id) on delete set null
);

-- Indexes
create index if not exists idx_follow_ups_user_id     on public.follow_ups (user_id);
create index if not exists idx_follow_ups_due_date    on public.follow_ups (due_date);
create index if not exists idx_follow_ups_status      on public.follow_ups (status);
create index if not exists idx_follow_ups_lead_id     on public.follow_ups (lead_id);
create index if not exists idx_follow_ups_customer_id on public.follow_ups (customer_id);
create index if not exists idx_follow_ups_project_id  on public.follow_ups (project_id);

-- Trigger for updated_at
drop trigger if exists follow_ups_set_updated_at on public.follow_ups;
create trigger follow_ups_set_updated_at
  before update on public.follow_ups
  for each row
  execute function public.set_updated_at();

-- RLS
alter table public.follow_ups enable row level security;

drop policy if exists "Users can view own follow_ups"   on public.follow_ups;
drop policy if exists "Users can insert own follow_ups"  on public.follow_ups;
drop policy if exists "Users can update own follow_ups"  on public.follow_ups;
drop policy if exists "Users can delete own follow_ups"  on public.follow_ups;

create policy "Users can view own follow_ups"
  on public.follow_ups for select to authenticated
  using (auth.uid() = user_id);

create policy "Users can insert own follow_ups"
  on public.follow_ups for insert to authenticated
  with check (
    auth.uid() = user_id
    and (
      lead_id is null
      or exists (select 1 from public.leads l where l.id = lead_id and l.user_id = auth.uid())
    )
    and (
      customer_id is null
      or exists (select 1 from public.customers c where c.id = customer_id and c.user_id = auth.uid())
    )
    and (
      project_id is null
      or exists (select 1 from public.projects p where p.id = project_id and p.user_id = auth.uid())
    )
  );

create policy "Users can update own follow_ups"
  on public.follow_ups for update to authenticated
  using (auth.uid() = user_id)
  with check (
    auth.uid() = user_id
    and (
      lead_id is null
      or exists (select 1 from public.leads l where l.id = lead_id and l.user_id = auth.uid())
    )
    and (
      customer_id is null
      or exists (select 1 from public.customers c where c.id = customer_id and c.user_id = auth.uid())
    )
    and (
      project_id is null
      or exists (select 1 from public.projects p where p.id = project_id and p.user_id = auth.uid())
    )
  );

create policy "Users can delete own follow_ups"
  on public.follow_ups for delete to authenticated
  using (auth.uid() = user_id);
