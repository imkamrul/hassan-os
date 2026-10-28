-- =============================================================
-- Hassan CRM — Migration 007: Create Quotations and Quotation Items
-- Version: 007
-- Description:
-- 1. Creates public.quotations (Estimates and quotes linked to customers and optional projects).
-- 2. Creates public.quotation_items (Line items with description, quantity, unit, unit_price, total).
-- 3. Enables RLS on both tables strictly restricted to 'authenticated' users matching auth.uid().
-- 4. Cross-tenant ownership protection ensures customer_id, project_id, and quotation_id belong to auth.uid().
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
-- 1. Quotations Table
-- -------------------------------------------------------
create table if not exists public.quotations (
  id                  uuid primary key default gen_random_uuid(),
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now(),
  user_id             uuid not null references auth.users(id) on delete cascade,

  -- Quotation identification
  quotation_number    text not null check (char_length(quotation_number) >= 2),
  title               text not null check (char_length(title) >= 2),

  -- Linkage
  customer_id         uuid not null references public.customers(id) on delete restrict,
  project_id          uuid references public.projects(id) on delete set null,

  -- Commercial & Schedule
  issue_date          date not null default current_date,
  valid_until         date,

  -- Status lifecycle
  status              text not null default 'Draft'
                      check (status in ('Draft', 'Sent', 'Approved', 'Rejected', 'Expired')),

  -- Summary figures
  subtotal            numeric(14,2) not null default 0 check (subtotal >= 0),
  discount_amount     numeric(14,2) not null default 0 check (discount_amount >= 0),
  tax_rate            numeric(5,2)  not null default 0 check (tax_rate >= 0),
  tax_amount          numeric(14,2) not null default 0 check (tax_amount >= 0),
  grand_total         numeric(14,2) not null default 0 check (grand_total >= 0),

  -- Notes & terms
  terms_conditions    text,
  notes               text,

  constraint check_quotation_dates check (valid_until is null or valid_until >= issue_date),
  constraint uq_quotations_number_user unique (user_id, quotation_number)
);

-- Indexes for quotations
create index if not exists idx_quotations_user_id     on public.quotations (user_id);
create index if not exists idx_quotations_customer_id on public.quotations (customer_id);
create index if not exists idx_quotations_project_id  on public.quotations (project_id);
create index if not exists idx_quotations_status      on public.quotations (status);
create index if not exists idx_quotations_created_at  on public.quotations (created_at desc);

-- Trigger for quotations updated_at
drop trigger if exists quotations_set_updated_at on public.quotations;
create trigger quotations_set_updated_at
  before update on public.quotations
  for each row
  execute function public.set_updated_at();

-- RLS for quotations
alter table public.quotations enable row level security;

drop policy if exists "Users can view own quotations"   on public.quotations;
drop policy if exists "Users can insert own quotations"  on public.quotations;
drop policy if exists "Users can update own quotations"  on public.quotations;
drop policy if exists "Users can delete own quotations"  on public.quotations;

create policy "Users can view own quotations"
  on public.quotations for select to authenticated
  using (auth.uid() = user_id);

create policy "Users can insert own quotations"
  on public.quotations for insert to authenticated
  with check (
    auth.uid() = user_id
    and exists (
      select 1 from public.customers c
      where c.id = customer_id and c.user_id = auth.uid()
    )
    and (
      project_id is null
      or exists (
        select 1 from public.projects p
        where p.id = project_id and p.user_id = auth.uid()
      )
    )
  );

create policy "Users can update own quotations"
  on public.quotations for update to authenticated
  using (auth.uid() = user_id)
  with check (
    auth.uid() = user_id
    and exists (
      select 1 from public.customers c
      where c.id = customer_id and c.user_id = auth.uid()
    )
    and (
      project_id is null
      or exists (
        select 1 from public.projects p
        where p.id = project_id and p.user_id = auth.uid()
      )
    )
  );

create policy "Users can delete own quotations"
  on public.quotations for delete to authenticated
  using (auth.uid() = user_id);

-- -------------------------------------------------------
-- 2. Quotation Line Items Table
-- -------------------------------------------------------
create table if not exists public.quotation_items (
  id              uuid primary key default gen_random_uuid(),
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  user_id         uuid not null references auth.users(id) on delete cascade,

  quotation_id    uuid not null references public.quotations(id) on delete cascade,

  item_order      integer not null default 0,
  category        text not null default 'Material & Labor',
  description     text not null check (char_length(description) >= 2),

  quantity        numeric(12,2) not null check (quantity > 0),
  unit            text not null default 'sqft',
  unit_price      numeric(14,2) not null check (unit_price >= 0),
  amount          numeric(14,2) not null check (amount >= 0)
);

-- Indexes for quotation_items
create index if not exists idx_quotation_items_user_id      on public.quotation_items (user_id);
create index if not exists idx_quotation_items_quotation_id on public.quotation_items (quotation_id);
create index if not exists idx_quotation_items_item_order   on public.quotation_items (item_order);

-- Trigger for quotation_items updated_at
drop trigger if exists quotation_items_set_updated_at on public.quotation_items;
create trigger quotation_items_set_updated_at
  before update on public.quotation_items
  for each row
  execute function public.set_updated_at();

-- RLS for quotation_items
alter table public.quotation_items enable row level security;

drop policy if exists "Users can view own quotation_items"   on public.quotation_items;
drop policy if exists "Users can insert own quotation_items"  on public.quotation_items;
drop policy if exists "Users can update own quotation_items"  on public.quotation_items;
drop policy if exists "Users can delete own quotation_items"  on public.quotation_items;

create policy "Users can view own quotation_items"
  on public.quotation_items for select to authenticated
  using (auth.uid() = user_id);

create policy "Users can insert own quotation_items"
  on public.quotation_items for insert to authenticated
  with check (
    auth.uid() = user_id
    and exists (
      select 1 from public.quotations q
      where q.id = quotation_id and q.user_id = auth.uid()
    )
  );

create policy "Users can update own quotation_items"
  on public.quotation_items for update to authenticated
  using (auth.uid() = user_id)
  with check (
    auth.uid() = user_id
    and exists (
      select 1 from public.quotations q
      where q.id = quotation_id and q.user_id = auth.uid()
    )
  );

create policy "Users can delete own quotation_items"
  on public.quotation_items for delete to authenticated
  using (auth.uid() = user_id);
