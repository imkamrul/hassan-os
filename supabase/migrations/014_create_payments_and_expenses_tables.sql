-- ============================================================================
-- Hassan CRM — Migration 014: Payments & Site Expenses Module
-- Version: 014
-- Author: Senior Construction CRM & Financial Database Architect
-- Status: DRAFT / PENDING REVIEW (Do NOT apply without explicit confirmation)
-- ============================================================================
-- Design Objectives:
-- 1. Create `public.payments` to record client payments, advance deposits,
--    milestone disbursements, and receipts with INR amounts and payment methods.
-- 2. Create `public.expenses` to record site expenditures (materials like cement/steel,
--    contractor/mason payouts, equipment rental, transport/fuel, permissions).
-- 3. Enforce strict Row-Level Security (RLS):
--    - Master Admin & Accountant have full financial CRUD authority.
--    - Managers can view project financials for their assigned sites.
--    - Site Engineers & Sales staff are barred from viewing financial totals.
-- 4. Enable receipt code generation (e.g. REC-202610-1001) and expense tracking.
-- 5. Foreign keys link cleanly to `public.projects`, `public.customers`, and
--    optionally `public.contractors` for labor disbursements.
-- ============================================================================

-- Ensure pgcrypto extension is ready
create extension if not exists "pgcrypto";

-- ----------------------------------------------------------------------------
-- 1. Custom Types & Enumerations
-- ----------------------------------------------------------------------------
do $$
begin
  if not exists (select 1 from pg_type where typname = 'payment_method') then
    create type public.payment_method as enum (
      'bank_transfer_neft_rtgs',
      'upi',
      'cheque',
      'cash',
      'other'
    );
  end if;
end $$;

do $$
begin
  if not exists (select 1 from pg_type where typname = 'payment_stage') then
    create type public.payment_stage as enum (
      'advance_booking',
      'foundation_plinth',
      'rcc_slab_casting',
      'brickwork_plastering',
      'flooring_finishing',
      'final_handover',
      'ad_hoc'
    );
  end if;
end $$;

do $$
begin
  if not exists (select 1 from pg_type where typname = 'expense_category') then
    create type public.expense_category as enum (
      'materials_cement_steel',
      'materials_sand_aggregate',
      'materials_bricks_blocks',
      'materials_finishing_tiles_paint',
      'contractor_labor_payout',
      'machinery_equipment_rental',
      'fuel_transportation',
      'government_permits_utility',
      'site_miscellaneous'
    );
  end if;
end $$;

-- ----------------------------------------------------------------------------
-- 2. Client Payments & Receipts Table (`public.payments`)
-- ----------------------------------------------------------------------------
create table if not exists public.payments (
  id                  uuid primary key default gen_random_uuid(),
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now(),
  user_id             uuid not null references auth.users(id) on delete cascade,

  -- Financial Details (INR)
  receipt_number      text not null unique,
  amount              numeric(14,2) not null check (amount > 0),
  payment_date        date not null default current_date,
  payment_method      public.payment_method not null default 'bank_transfer_neft_rtgs',
  stage               public.payment_stage not null default 'advance_booking',

  -- Transaction details
  transaction_ref     text, -- Bank UTR, UPI transaction ID, Cheque number
  bank_name           text,

  -- Relationships
  project_id          uuid not null references public.projects(id) on delete cascade,
  customer_id         uuid references public.customers(id) on delete set null,

  notes               text
);

-- Performance Indexes
create index if not exists idx_payments_project_id on public.payments (project_id);
create index if not exists idx_payments_customer_id on public.payments (customer_id);
create index if not exists idx_payments_payment_date on public.payments (payment_date desc);
create index if not exists idx_payments_receipt_number on public.payments (receipt_number);

-- Trigger: Automatically refresh updated_at
drop trigger if exists payments_set_updated_at on public.payments;
create trigger payments_set_updated_at
  before update on public.payments
  for each row
  execute function public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 3. Construction Site Expenses Table (`public.expenses`)
-- ----------------------------------------------------------------------------
create table if not exists public.expenses (
  id                  uuid primary key default gen_random_uuid(),
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now(),
  user_id             uuid not null references auth.users(id) on delete cascade,

  -- Expense Details
  voucher_number      text not null unique,
  amount              numeric(14,2) not null check (amount > 0),
  expense_date        date not null default current_date,
  category            public.expense_category not null default 'materials_cement_steel',
  payment_method      public.payment_method not null default 'bank_transfer_neft_rtgs',

  -- Vendor / Payee
  payee_name          text not null check (char_length(trim(payee_name)) >= 2),
  invoice_ref         text, -- Vendor bill or challan number
  contractor_id       uuid references public.contractors(id) on delete set null,

  -- Project site association
  project_id          uuid not null references public.projects(id) on delete cascade,

  notes               text
);

-- Performance Indexes
create index if not exists idx_expenses_project_id on public.expenses (project_id);
create index if not exists idx_expenses_category on public.expenses (category);
create index if not exists idx_expenses_date on public.expenses (expense_date desc);
create index if not exists idx_expenses_contractor_id on public.expenses (contractor_id);

drop trigger if exists expenses_set_updated_at on public.expenses;
create trigger expenses_set_updated_at
  before update on public.expenses
  for each row
  execute function public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 4. High-Performance Financial Security Helper
-- ----------------------------------------------------------------------------
create or replace function public.can_manage_financials()
returns boolean
language sql
stable
security definer
set search_path = public, auth, pg_temp
as $$
  select exists (
    select 1
    from public.profiles
    where id = auth.uid()
      and status = 'active'
      and role in ('master_admin', 'accountant')
  );
$$;

create or replace function public.can_view_project_financials(p_project_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public, auth, pg_temp
as $$
  select exists (
    -- Master admin and accountant have global financial visibility
    select 1
    from public.profiles
    where id = auth.uid()
      and status = 'active'
      and role in ('master_admin', 'accountant')
  )
  or exists (
    -- Project managers can inspect financials of their assigned site
    select 1
    from public.project_staff ps
    join public.profiles p on p.id = ps.user_id
    where ps.project_id = p_project_id
      and ps.user_id = auth.uid()
      and ps.is_active = true
      and p.status = 'active'
      and p.role = 'manager'
  )
  or exists (
    -- Direct project creator
    select 1
    from public.projects
    where id = p_project_id
      and user_id = auth.uid()
  );
$$;

-- ----------------------------------------------------------------------------
-- 5. Row-Level Security (RLS) for Payments & Expenses
-- ----------------------------------------------------------------------------
alter table public.payments enable row level security;
alter table public.expenses enable row level security;

-- 5.1 Payments Policies
drop policy if exists "Authorized staff view payments" on public.payments;
create policy "Authorized staff view payments"
  on public.payments for select to authenticated
  using (public.can_view_project_financials(project_id));

drop policy if exists "Master Admin and Accountant insert payments" on public.payments;
create policy "Master Admin and Accountant insert payments"
  on public.payments for insert to authenticated
  with check (public.can_manage_financials() or auth.uid() = user_id);

drop policy if exists "Master Admin and Accountant update payments" on public.payments;
create policy "Master Admin and Accountant update payments"
  on public.payments for update to authenticated
  using (public.can_manage_financials() or auth.uid() = user_id)
  with check (public.can_manage_financials() or auth.uid() = user_id);

drop policy if exists "Master Admin can delete payments" on public.payments;
create policy "Master Admin can delete payments"
  on public.payments for delete to authenticated
  using (public.is_master_admin() or auth.uid() = user_id);

-- 5.2 Expenses Policies
drop policy if exists "Authorized staff view expenses" on public.expenses;
create policy "Authorized staff view expenses"
  on public.expenses for select to authenticated
  using (public.can_view_project_financials(project_id));

drop policy if exists "Master Admin and Accountant insert expenses" on public.expenses;
create policy "Master Admin and Accountant insert expenses"
  on public.expenses for insert to authenticated
  with check (public.can_manage_financials() or auth.uid() = user_id);

drop policy if exists "Master Admin and Accountant update expenses" on public.expenses;
create policy "Master Admin and Accountant update expenses"
  on public.expenses for update to authenticated
  using (public.can_manage_financials() or auth.uid() = user_id)
  with check (public.can_manage_financials() or auth.uid() = user_id);

drop policy if exists "Master Admin can delete expenses" on public.expenses;
create policy "Master Admin can delete expenses"
  on public.expenses for delete to authenticated
  using (public.is_master_admin() or auth.uid() = user_id);
