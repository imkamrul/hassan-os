-- ============================================================================
-- Hassan OS — Migration 019: Phase 3 Finance (Invoices, Advances vs Revenue, Bills)
-- Version: 019
-- ============================================================================
-- Objectives:
-- 1. Create `public.invoices` & `public.invoice_items` for GST billing
--    (CGST/SGST intra-state Assam or IGST inter-state) & Earned Revenue tracking.
-- 2. Upgrade `public.payments` with `accounting_type` (`advance_deposit` Liability
--    vs `invoice_payment` vs `direct_earned`), `invoice_id`, `milestone_id`, and
--    `allocated_to_invoice_amount` so Client Advances remain distinct from Revenue.
-- 3. Create `public.advance_allocations` + atomic `apply_advance_to_invoice` RPC
--    plus automatic settlement triggers syncing `invoices.advance_adjusted` and
--    `invoices.amount_paid` and lifecycle status (`Issued` -> `Partially Paid` -> `Paid`).
-- 4. Upgrade `public.expenses` with `bill_storage_path`, `bill_file_name`,
--    `vendor_gstin`, and `gst_amount`, plus private Storage bucket `expense-bills`.
-- 5. Keep `get_dashboard_metrics` compatible while adding advance & earned totals.
-- ============================================================================

begin;

-- ----------------------------------------------------------------------------
-- 1. GST Invoices & Line Items
-- ----------------------------------------------------------------------------
create table if not exists public.invoices (
  id                uuid primary key default gen_random_uuid(),
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now(),
  user_id           uuid not null references auth.users(id) on delete cascade,

  invoice_number    text not null unique,
  project_id        uuid not null references public.projects(id) on delete cascade,
  customer_id       uuid references public.customers(id) on delete set null,
  milestone_id      uuid references public.project_milestones(id) on delete set null,

  issue_date        date not null default current_date,
  due_date          date,
  status            text not null default 'Issued'
    check (status in ('Draft', 'Issued', 'Partially Paid', 'Paid', 'Overdue', 'Cancelled')),

  place_of_supply   text not null default 'Assam (18)',
  client_gstin      text,

  subtotal          numeric(14,2) not null default 0 check (subtotal >= 0),
  discount_amount   numeric(14,2) not null default 0 check (discount_amount >= 0),
  cgst_rate         numeric(5,2) not null default 9 check (cgst_rate >= 0),
  sgst_rate         numeric(5,2) not null default 9 check (sgst_rate >= 0),
  igst_rate         numeric(5,2) not null default 0 check (igst_rate >= 0),
  tax_amount        numeric(14,2) not null default 0 check (tax_amount >= 0),
  grand_total       numeric(14,2) not null default 0 check (grand_total >= 0),

  advance_adjusted  numeric(14,2) not null default 0 check (advance_adjusted >= 0),
  amount_paid       numeric(14,2) not null default 0 check (amount_paid >= 0),

  notes             text,
  terms_conditions  text
);

create index if not exists idx_invoices_project_id on public.invoices (project_id);
create index if not exists idx_invoices_customer_id on public.invoices (customer_id);
create index if not exists idx_invoices_status on public.invoices (status);
create index if not exists idx_invoices_issue_date on public.invoices (issue_date desc);

drop trigger if exists invoices_set_updated_at on public.invoices;
create trigger invoices_set_updated_at
  before update on public.invoices
  for each row execute function public.set_updated_at();

alter table public.invoices enable row level security;

drop policy if exists "Authorized staff view invoices" on public.invoices;
create policy "Authorized staff view invoices"
  on public.invoices for select to authenticated
  using (public.can_view_project_financials(project_id));

drop policy if exists "Financial admins insert invoices" on public.invoices;
create policy "Financial admins insert invoices"
  on public.invoices for insert to authenticated
  with check (public.can_manage_financials());

drop policy if exists "Financial admins update invoices" on public.invoices;
create policy "Financial admins update invoices"
  on public.invoices for update to authenticated
  using (public.can_manage_financials())
  with check (public.can_manage_financials());

drop policy if exists "Super Admin delete invoices" on public.invoices;
create policy "Super Admin delete invoices"
  on public.invoices for delete to authenticated
  using (public.is_super_admin());

-- Invoice Line Items
create table if not exists public.invoice_items (
  id              uuid primary key default gen_random_uuid(),
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  user_id         uuid not null references auth.users(id) on delete cascade,
  invoice_id      uuid not null references public.invoices(id) on delete cascade,

  description     text not null check (char_length(trim(description)) >= 2),
  hsn_sac_code    text not null default '9954',
  quantity        numeric(14,3) not null default 1 check (quantity > 0),
  unit            text not null default 'Lumpsum',
  unit_price      numeric(14,2) not null default 0 check (unit_price >= 0),
  taxable_amount  numeric(14,2) not null default 0 check (taxable_amount >= 0),
  sort_order      int not null default 0
);

create index if not exists idx_invoice_items_invoice_id on public.invoice_items (invoice_id, sort_order);

drop trigger if exists invoice_items_set_updated_at on public.invoice_items;
create trigger invoice_items_set_updated_at
  before update on public.invoice_items
  for each row execute function public.set_updated_at();

alter table public.invoice_items enable row level security;

drop policy if exists "Authorized staff view invoice items" on public.invoice_items;
create policy "Authorized staff view invoice items"
  on public.invoice_items for select to authenticated
  using (
    exists (
      select 1 from public.invoices inv
      where inv.id = invoice_id
        and public.can_view_project_financials(inv.project_id)
    )
  );

drop policy if exists "Financial admins manage invoice items" on public.invoice_items;
create policy "Financial admins manage invoice items"
  on public.invoice_items for all to authenticated
  using (public.can_manage_financials())
  with check (public.can_manage_financials());

-- ----------------------------------------------------------------------------
-- 2. Upgrade `public.payments` (Advance Liability vs Invoice Settlement vs Earned)
-- ----------------------------------------------------------------------------
alter table public.payments
  add column if not exists accounting_type text not null default 'advance_deposit'
    check (accounting_type in ('advance_deposit', 'invoice_payment', 'direct_earned')),
  add column if not exists invoice_id uuid references public.invoices(id) on delete set null,
  add column if not exists milestone_id uuid references public.project_milestones(id) on delete set null,
  add column if not exists allocated_to_invoice_amount numeric(14,2) not null default 0
    check (allocated_to_invoice_amount >= 0);

alter table public.payments
  drop constraint if exists chk_payments_allocated_le_amount;
alter table public.payments
  add constraint chk_payments_allocated_le_amount
  check (allocated_to_invoice_amount <= amount);

create index if not exists idx_payments_invoice_id on public.payments (invoice_id) where invoice_id is not null;
create index if not exists idx_payments_accounting_type on public.payments (accounting_type);

-- ----------------------------------------------------------------------------
-- 3. Advance-to-Invoice Allocations Audit Ledger
-- ----------------------------------------------------------------------------
create table if not exists public.advance_allocations (
  id              uuid primary key default gen_random_uuid(),
  created_at      timestamptz not null default now(),
  user_id         uuid not null references auth.users(id) on delete cascade,
  project_id      uuid not null references public.projects(id) on delete cascade,
  payment_id      uuid not null references public.payments(id) on delete cascade,
  invoice_id      uuid not null references public.invoices(id) on delete cascade,
  amount          numeric(14,2) not null check (amount > 0),
  allocated_date  date not null default current_date,
  notes           text
);

create index if not exists idx_adv_alloc_project on public.advance_allocations (project_id);
create index if not exists idx_adv_alloc_payment on public.advance_allocations (payment_id);
create index if not exists idx_adv_alloc_invoice on public.advance_allocations (invoice_id);

alter table public.advance_allocations enable row level security;

drop policy if exists "Authorized staff view advance allocations" on public.advance_allocations;
create policy "Authorized staff view advance allocations"
  on public.advance_allocations for select to authenticated
  using (public.can_view_project_financials(project_id));

drop policy if exists "Financial admins insert advance allocations" on public.advance_allocations;
create policy "Financial admins insert advance allocations"
  on public.advance_allocations for insert to authenticated
  with check (public.can_manage_financials());

drop policy if exists "Super Admin delete advance allocations" on public.advance_allocations;
create policy "Super Admin delete advance allocations"
  on public.advance_allocations for delete to authenticated
  using (public.is_super_admin());

-- Sync helper keeping invoice paid & advance_adjusted accurate automatically
create or replace function public.sync_invoice_settlements(p_invoice_id uuid)
returns void
language plpgsql
security definer
set search_path = public, auth, pg_temp
as $$
declare
  v_inv record;
  v_adv numeric(14,2) := 0;
  v_direct numeric(14,2) := 0;
  v_settled numeric(14,2) := 0;
  v_new_status text;
begin
  if p_invoice_id is null then
    return;
  end if;

  select * into v_inv from public.invoices where id = p_invoice_id;
  if not found then
    return;
  end if;

  select coalesce(sum(amount), 0) into v_adv
  from public.advance_allocations
  where invoice_id = p_invoice_id;

  select coalesce(sum(amount), 0) into v_direct
  from public.payments
  where invoice_id = p_invoice_id
    and accounting_type = 'invoice_payment';

  v_settled := v_adv + v_direct;
  v_new_status := v_inv.status;

  if v_inv.status not in ('Draft', 'Cancelled') then
    if v_settled >= v_inv.grand_total and v_inv.grand_total > 0 then
      v_new_status := 'Paid';
    elsif v_settled > 0 then
      v_new_status := 'Partially Paid';
    elsif v_inv.due_date is not null and v_inv.due_date < current_date then
      v_new_status := 'Overdue';
    else
      v_new_status := 'Issued';
    end if;
  end if;

  update public.invoices
  set advance_adjusted = v_adv,
      amount_paid = v_direct,
      status = v_new_status
  where id = p_invoice_id;
end;
$$;

create or replace function public.trg_sync_invoice_from_payments()
returns trigger
language plpgsql
security definer
set search_path = public, auth, pg_temp
as $$
begin
  if tg_op = 'DELETE' then
    perform public.sync_invoice_settlements(old.invoice_id);
  else
    if old.invoice_id is distinct from new.invoice_id and old.invoice_id is not null then
      perform public.sync_invoice_settlements(old.invoice_id);
    end if;
    perform public.sync_invoice_settlements(new.invoice_id);
  end if;
  return coalesce(new, old);
end;
$$;

drop trigger if exists payments_sync_invoice on public.payments;
create trigger payments_sync_invoice
  after insert or update or delete on public.payments
  for each row execute function public.trg_sync_invoice_from_payments();

create or replace function public.trg_sync_invoice_from_allocations()
returns trigger
language plpgsql
security definer
set search_path = public, auth, pg_temp
as $$
declare
  v_pay_id uuid;
  v_inv_id uuid;
  v_alloc_total numeric(14,2);
begin
  v_pay_id := coalesce(new.payment_id, old.payment_id);
  v_inv_id := coalesce(new.invoice_id, old.invoice_id);

  select coalesce(sum(amount), 0) into v_alloc_total
  from public.advance_allocations
  where payment_id = v_pay_id;

  update public.payments
  set allocated_to_invoice_amount = v_alloc_total
  where id = v_pay_id;

  perform public.sync_invoice_settlements(v_inv_id);
  return coalesce(new, old);
end;
$$;

drop trigger if exists advance_allocations_sync on public.advance_allocations;
create trigger advance_allocations_sync
  after insert or update or delete on public.advance_allocations
  for each row execute function public.trg_sync_invoice_from_allocations();

-- Atomic RPC to apply unallocated Client Advance Liability to an Issued GST Invoice
create or replace function public.apply_advance_to_invoice(
  p_payment_id uuid,
  p_invoice_id uuid,
  p_amount numeric,
  p_notes text default null
)
returns jsonb
language plpgsql
security invoker
set search_path = public, auth, pg_temp
as $$
declare
  v_user_id uuid;
  v_payment record;
  v_invoice record;
  v_unapplied numeric(14,2);
  v_inv_due numeric(14,2);
  v_alloc_id uuid;
begin
  v_user_id := auth.uid();
  if v_user_id is null or not public.can_manage_financials() then
    raise exception 'Unauthorized: only Super Admin or Accountant can adjust advances against invoices.';
  end if;

  if p_amount is null or p_amount <= 0 then
    raise exception 'Adjustment amount must be greater than zero.';
  end if;

  select * into v_payment from public.payments where id = p_payment_id for update;
  if not found then
    raise exception 'Advance payment receipt not found.';
  end if;

  if v_payment.accounting_type != 'advance_deposit' then
    raise exception 'Only Client Advance Deposit receipts can be adjusted against invoices.';
  end if;

  select * into v_invoice from public.invoices where id = p_invoice_id for update;
  if not found then
    raise exception 'Target GST invoice not found.';
  end if;

  if v_payment.project_id != v_invoice.project_id then
    raise exception 'Advance receipt and target invoice must belong to the same project ledger.';
  end if;

  if v_invoice.status in ('Draft', 'Cancelled', 'Paid') then
    raise exception 'Cannot apply advance to a Draft, Cancelled, or fully Paid invoice.';
  end if;

  v_unapplied := v_payment.amount - v_payment.allocated_to_invoice_amount;
  if p_amount > v_unapplied then
    raise exception 'Requested adjustment (₹%) exceeds unapplied client advance (₹%).', p_amount, v_unapplied;
  end if;

  v_inv_due := greatest(0, v_invoice.grand_total - v_invoice.advance_adjusted - v_invoice.amount_paid);
  if p_amount > v_inv_due then
    raise exception 'Requested adjustment (₹%) exceeds remaining invoice balance due (₹%).', p_amount, v_inv_due;
  end if;

  insert into public.advance_allocations (
    user_id, project_id, payment_id, invoice_id, amount, notes
  ) values (
    v_user_id, v_payment.project_id, p_payment_id, p_invoice_id, p_amount, nullif(trim(p_notes), '')
  )
  returning id into v_alloc_id;

  perform public.log_audit_event(
    'ADVANCE_APPLIED_TO_INVOICE',
    'advance_allocations',
    v_alloc_id::text,
    format('Adjusted ₹%s from %s to %s', p_amount, v_payment.receipt_number, v_invoice.invoice_number),
    jsonb_build_object('payment_id', p_payment_id, 'invoice_id', p_invoice_id, 'amount', p_amount)
  );

  return jsonb_build_object(
    'success', true,
    'allocation_id', v_alloc_id,
    'payment_id', p_payment_id,
    'invoice_id', p_invoice_id,
    'amount', p_amount
  );
end;
$$;

-- ----------------------------------------------------------------------------
-- 4. Upgrade `public.expenses` & Private Storage Bucket `expense-bills`
-- ----------------------------------------------------------------------------
alter table public.expenses
  add column if not exists bill_storage_path text,
  add column if not exists bill_file_name text,
  add column if not exists vendor_gstin text,
  add column if not exists gst_amount numeric(14,2) not null default 0
    check (gst_amount >= 0);

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'expense-bills',
  'expense-bills',
  false,
  5242880,
  array['application/pdf', 'image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do nothing;

drop policy if exists "Financial staff read expense bills" on storage.objects;
create policy "Financial staff read expense bills"
  on storage.objects for select to authenticated
  using (
    bucket_id = 'expense-bills'
    and (storage.foldername(name))[1] ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
    and public.can_view_project_financials(((storage.foldername(name))[1])::uuid)
  );

drop policy if exists "Financial admins upload expense bills" on storage.objects;
create policy "Financial admins upload expense bills"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'expense-bills'
    and public.can_manage_financials()
  );

drop policy if exists "Financial admins update expense bills" on storage.objects;
create policy "Financial admins update expense bills"
  on storage.objects for update to authenticated
  using (
    bucket_id = 'expense-bills'
    and public.can_manage_financials()
  );

drop policy if exists "Super Admin delete expense bills" on storage.objects;
create policy "Super Admin delete expense bills"
  on storage.objects for delete to authenticated
  using (
    bucket_id = 'expense-bills'
    and public.is_super_admin()
  );

-- ----------------------------------------------------------------------------
-- 5. Upgrade `get_dashboard_metrics` cleanly with Advance Liability & Earned Revenue
-- ----------------------------------------------------------------------------
create or replace function public.get_dashboard_metrics(
  p_start_date date default null,
  p_end_date date default null
)
returns jsonb
language plpgsql
stable
security invoker
set search_path = public, auth, pg_temp
as $$
declare
  v_can_view_fin boolean;
  v_revenue numeric(14,2) := 0;
  v_expenses numeric(14,2) := 0;
  v_advances_liability numeric(14,2) := 0;
  v_earned_revenue numeric(14,2) := 0;
  v_contract_total numeric(14,2) := 0;
  v_all_received_for_active numeric(14,2) := 0;
  v_receivables numeric(14,2) := 0;
  v_total_leads int := 0;
  v_new_enquiries int := 0;
  v_won_leads int := 0;
  v_lost_leads int := 0;
  v_conversion_rate int := 0;
  v_active_customers int := 0;
  v_active_projects int := 0;
  v_delayed_projects int := 0;
  v_completed_projects int := 0;
  v_pending_follow_ups int := 0;
  v_overdue_follow_ups int := 0;
  v_monthly_series jsonb := '[]'::jsonb;
begin
  if not public.is_internal_staff() then
    raise exception 'Unauthorized access to Hassan OS metrics.';
  end if;

  v_can_view_fin := public.has_any_role(array['super_admin', 'operations_manager', 'accountant', 'project_manager']);

  select
    count(*),
    count(*) filter (where status = 'New Enquiry'),
    count(*) filter (where status = 'Won'),
    count(*) filter (where status = 'Lost')
  into v_total_leads, v_new_enquiries, v_won_leads, v_lost_leads
  from public.leads
  where (p_start_date is null or created_at::date >= p_start_date)
    and (p_end_date is null or created_at::date <= p_end_date);

  if (v_won_leads + v_lost_leads) > 0 then
    v_conversion_rate := round((v_won_leads::numeric / (v_won_leads + v_lost_leads)::numeric) * 100);
  elsif v_total_leads > 0 and v_won_leads > 0 then
    v_conversion_rate := round((v_won_leads::numeric / v_total_leads::numeric) * 100);
  end if;

  select count(*) into v_active_customers
  from public.customers
  where (p_start_date is null or created_at::date >= p_start_date)
    and (p_end_date is null or created_at::date <= p_end_date);

  select
    count(*) filter (where status in ('Planning', 'Quotation', 'Approved', 'In Progress', 'On Hold')),
    count(*) filter (
      where status in ('Planning', 'Quotation', 'Approved', 'In Progress', 'On Hold')
        and planned_completion_date is not null
        and planned_completion_date < current_date
    ),
    count(*) filter (where status = 'Completed')
  into v_active_projects, v_delayed_projects, v_completed_projects
  from public.projects;

  select
    count(*) filter (where status = 'Pending'),
    count(*) filter (where status = 'Pending' and due_date < current_date)
  into v_pending_follow_ups, v_overdue_follow_ups
  from public.follow_ups;

  if v_can_view_fin then
    select coalesce(sum(amount), 0) into v_revenue
    from public.payments
    where (p_start_date is null or payment_date >= p_start_date)
      and (p_end_date is null or payment_date <= p_end_date);

    select coalesce(sum(amount), 0) into v_expenses
    from public.expenses
    where (p_start_date is null or expense_date >= p_start_date)
      and (p_end_date is null or expense_date <= p_end_date);

    select coalesce(sum(greatest(0, amount - allocated_to_invoice_amount)), 0)
    into v_advances_liability
    from public.payments
    where accounting_type = 'advance_deposit';

    select
      coalesce((select sum(grand_total) from public.invoices where status not in ('Draft', 'Cancelled')
        and (p_start_date is null or issue_date >= p_start_date)
        and (p_end_date is null or issue_date <= p_end_date)), 0)
      +
      coalesce((select sum(amount) from public.payments where accounting_type = 'direct_earned'
        and (p_start_date is null or payment_date >= p_start_date)
        and (p_end_date is null or payment_date <= p_end_date)), 0)
    into v_earned_revenue;

    select coalesce(sum(contract_value), 0) into v_contract_total
    from public.projects
    where status != 'Cancelled';

    select coalesce(sum(p.amount), 0) into v_all_received_for_active
    from public.payments p
    join public.projects pr on pr.id = p.project_id
    where pr.status != 'Cancelled';

    v_receivables := greatest(0, v_contract_total - v_all_received_for_active);

    select coalesce(jsonb_agg(row_to_json(m) order by m.month_key), '[]'::jsonb)
    into v_monthly_series
    from (
      with months as (
        select to_char(d, 'YYYY-MM') as month_key,
               to_char(d, 'Mon YY') as label
        from generate_series(
          date_trunc('month', coalesce(p_end_date, current_date) - interval '5 months'),
          date_trunc('month', coalesce(p_end_date, current_date)),
          interval '1 month'
        ) as d
      ),
      pay_agg as (
        select to_char(payment_date, 'YYYY-MM') as month_key, coalesce(sum(amount), 0) as total
        from public.payments
        where (p_start_date is null or payment_date >= p_start_date)
          and (p_end_date is null or payment_date <= p_end_date)
        group by 1
      ),
      exp_agg as (
        select to_char(expense_date, 'YYYY-MM') as month_key, coalesce(sum(amount), 0) as total
        from public.expenses
        where (p_start_date is null or expense_date >= p_start_date)
          and (p_end_date is null or expense_date <= p_end_date)
        group by 1
      )
      select
        mo.month_key,
        mo.label,
        coalesce(pa.total, 0) as revenue,
        coalesce(ea.total, 0) as expenses
      from months mo
      left join pay_agg pa on pa.month_key = mo.month_key
      left join exp_agg ea on ea.month_key = mo.month_key
    ) m;
  end if;

  return jsonb_build_object(
    'can_view_financials', v_can_view_fin,
    'revenue_total', v_revenue,
    'expenses_total', v_expenses,
    'net_profit', (v_revenue - v_expenses),
    'receivables_total', v_receivables,
    'advances_liability_total', v_advances_liability,
    'earned_revenue_total', v_earned_revenue,
    'total_leads', v_total_leads,
    'new_enquiries', v_new_enquiries,
    'won_leads', v_won_leads,
    'lost_leads', v_lost_leads,
    'conversion_rate', v_conversion_rate,
    'active_customers', v_active_customers,
    'active_projects', v_active_projects,
    'delayed_projects', v_delayed_projects,
    'completed_projects', v_completed_projects,
    'pending_follow_ups', v_pending_follow_ups,
    'overdue_follow_ups', v_overdue_follow_ups,
    'monthly_cashflow', v_monthly_series
  );
end;
$$;

commit;
