-- ============================================================================
-- Hassan OS — Migration 016: 11-Role RBAC, Audit Logs & Dashboard Metrics RPC
-- Version: 016
-- ============================================================================
-- Objectives:
-- 1. Expand RBAC from 5 legacy roles to all 11 Hassan OS roles safely without
--    PostgreSQL enum transaction lock errors (55P04).
-- 2. Harden handle_new_auth_user() so public signups CANNOT self-assign roles
--    via user metadata (always starts as 'employee' + 'pending_approval').
-- 3. Create immutable public.audit_logs + automatic audit triggers for
--    profiles, payments, expenses, and lead conversions.
-- 4. Add public.leads.assigned_to for lead assignment workflows.
-- 5. Create public.enquiry_rate_limits for persistent Edge Function throttling.
-- 6. Create public.get_dashboard_metrics(date, date) RPC for server-side
--    KPI aggregation and role-aware financial reporting.
-- ============================================================================

begin;

-- ----------------------------------------------------------------------------
-- 1. Remove old dependent RLS policies temporarily before altering role column
-- ----------------------------------------------------------------------------
drop policy if exists "Master Admin and Managers allocate project staff" on public.project_staff;
drop policy if exists "Managers allocate project staff" on public.project_staff;
drop policy if exists "View project staff allocations" on public.project_staff;
drop policy if exists "Staff can view active profiles" on public.profiles;
drop policy if exists "Master Admin can insert profiles" on public.profiles;
drop policy if exists "Super Admin can insert profiles" on public.profiles;
drop policy if exists "Users can update own basic profile" on public.profiles;
drop policy if exists "Master Admin can delete profiles" on public.profiles;
drop policy if exists "Super Admin can delete profiles" on public.profiles;

-- Drop dependent helper functions cleanly before changing get_my_role return type
drop function if exists public.get_my_role();

-- ----------------------------------------------------------------------------
-- 2. Convert public.profiles.role from 5-value enum to 11-role constrained TEXT
-- ----------------------------------------------------------------------------
alter table public.profiles
  alter column role drop default;

alter table public.profiles
  alter column role type text
  using (
    case role::text
      when 'master_admin' then 'super_admin'
      when 'manager' then 'project_manager'
      when 'site_engineer' then 'civil_engineer'
      when 'sales_office' then 'sales_executive'
      else role::text
    end
  );

alter table public.profiles
  alter column role set default 'employee';

alter table public.profiles
  drop constraint if exists check_profiles_valid_role;

alter table public.profiles
  add constraint check_profiles_valid_role check (
    role in (
      'super_admin',
      'operations_manager',
      'project_manager',
      'civil_engineer',
      'site_supervisor',
      'accountant',
      'sales_executive',
      'procurement_manager',
      'employee',
      'contractor',
      'client'
    )
  );

-- Safely drop legacy enum type if unused anywhere else
do $$
begin
  if exists (select 1 from pg_type where typname = 'company_role') then
    drop type if exists public.company_role;
  end if;
end $$;

-- ----------------------------------------------------------------------------
-- 3. Security Helper Functions (SECURITY DEFINER, locked search_path)
-- ----------------------------------------------------------------------------
create or replace function public.get_my_role()
returns text
language sql
stable
security definer
set search_path = public, auth, pg_temp
as $$
  select role
  from public.profiles
  where id = auth.uid()
    and status = 'active'
  limit 1;
$$;

create or replace function public.is_super_admin()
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
      and role = 'super_admin'
      and status = 'active'
  );
$$;

-- Backward compatibility alias
create or replace function public.is_master_admin()
returns boolean
language sql
stable
security definer
set search_path = public, auth, pg_temp
as $$
  select public.is_super_admin();
$$;

-- Internal active staff excludes external 'contractor' and 'client' portal accounts
create or replace function public.is_internal_staff()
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
      and role not in ('contractor', 'client')
  );
$$;

create or replace function public.is_staff_active()
returns boolean
language sql
stable
security definer
set search_path = public, auth, pg_temp
as $$
  select public.is_internal_staff();
$$;

create or replace function public.has_any_role(p_roles text[])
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
      and role = any(p_roles)
  );
$$;

create or replace function public.has_project_access(p_project_id uuid)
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
      and role in ('super_admin', 'operations_manager', 'accountant', 'procurement_manager')
  )
  or exists (
    select 1
    from public.project_staff ps
    join public.profiles p on p.id = ps.user_id
    where ps.project_id = p_project_id
      and ps.user_id = auth.uid()
      and ps.is_active = true
      and p.status = 'active'
      and p.role not in ('contractor', 'client')
  );
$$;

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
      and role in ('super_admin', 'accountant')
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
    select 1
    from public.profiles
    where id = auth.uid()
      and status = 'active'
      and role in ('super_admin', 'operations_manager', 'accountant')
  )
  or exists (
    select 1
    from public.project_staff ps
    join public.profiles p on p.id = ps.user_id
    where ps.project_id = p_project_id
      and ps.user_id = auth.uid()
      and ps.is_active = true
      and p.status = 'active'
      and p.role = 'project_manager'
  );
$$;

-- ----------------------------------------------------------------------------
-- 4. Recreate Hardened Profiles & Project Staff RLS Policies
-- ----------------------------------------------------------------------------
drop policy if exists "Staff can view active profiles" on public.profiles;
create policy "Staff can view active profiles"
  on public.profiles for select to authenticated
  using (
    (status = 'active' and public.is_internal_staff())
    or public.has_any_role(array['super_admin', 'operations_manager'])
    or auth.uid() = id
  );

drop policy if exists "Super Admin can insert profiles" on public.profiles;
create policy "Super Admin can insert profiles"
  on public.profiles for insert to authenticated
  with check (public.is_super_admin());

drop policy if exists "Users can update own basic profile" on public.profiles;
create policy "Users can update own basic profile"
  on public.profiles for update to authenticated
  using (auth.uid() = id or public.is_super_admin())
  with check (
    (
      auth.uid() = id
      and role = (select p.role from public.profiles p where p.id = auth.uid())
      and status = (select p.status from public.profiles p where p.id = auth.uid())
    )
    or public.is_super_admin()
  );

drop policy if exists "Super Admin can delete profiles" on public.profiles;
create policy "Super Admin can delete profiles"
  on public.profiles for delete to authenticated
  using (public.is_super_admin() and auth.uid() != id);

drop policy if exists "View project staff allocations" on public.project_staff;
create policy "View project staff allocations"
  on public.project_staff for select to authenticated
  using (
    public.has_any_role(array['super_admin', 'operations_manager'])
    or auth.uid() = user_id
    or public.has_project_access(project_id)
  );

drop policy if exists "Managers allocate project staff" on public.project_staff;
create policy "Managers allocate project staff"
  on public.project_staff for all to authenticated
  using (public.has_any_role(array['super_admin', 'operations_manager', 'project_manager']))
  with check (public.has_any_role(array['super_admin', 'operations_manager', 'project_manager']));

-- ----------------------------------------------------------------------------
-- 5. Hardened Auth Signup Trigger (Never trust user metadata role)
-- ----------------------------------------------------------------------------
create or replace function public.handle_new_auth_user()
returns trigger
language plpgsql
security definer
set search_path = public, auth, pg_temp
as $$
declare
  v_user_count int;
  v_initial_role text;
  v_initial_status public.membership_status;
  v_full_name text;
  v_phone text;
begin
  select count(*) into v_user_count from public.profiles;

  if v_user_count = 0 then
    v_initial_role := 'super_admin';
    v_initial_status := 'active';
  else
    -- Public/staff signups always begin as least-privilege 'employee' pending admin approval
    v_initial_role := 'employee';
    v_initial_status := 'pending_approval';
  end if;

  v_full_name := coalesce(
    nullif(trim(new.raw_user_meta_data->>'full_name'), ''),
    nullif(trim(new.raw_user_meta_data->>'name'), ''),
    split_part(new.email, '@', 1)
  );
  if length(v_full_name) < 2 then
    v_full_name := 'Hassan Construction Staff';
  end if;

  v_phone := nullif(trim(new.raw_user_meta_data->>'phone'), '');
  if v_phone is not null and char_length(regexp_replace(v_phone, '\D', '', 'g')) < 10 then
    v_phone := null;
  end if;

  insert into public.profiles (
    id,
    full_name,
    email,
    phone,
    designation,
    role,
    status,
    company_name,
    approved_at,
    created_at,
    updated_at
  ) values (
    new.id,
    v_full_name,
    new.email,
    v_phone,
    case when v_initial_role = 'super_admin' then 'Principal Engineer & Owner' else 'Staff Member' end,
    v_initial_role,
    v_initial_status,
    'Hassan Construction',
    case when v_initial_status = 'active' then now() else null end,
    now(),
    now()
  )
  on conflict (id) do nothing;

  return new;
end;
$$;

-- ----------------------------------------------------------------------------
-- 6. Immutable Audit Logs (`public.audit_logs`) & Automatic Audit Triggers
-- ----------------------------------------------------------------------------
create table if not exists public.audit_logs (
  id           uuid primary key default gen_random_uuid(),
  created_at   timestamptz not null default now(),
  actor_id     uuid references auth.users(id) on delete set null,
  action       text not null check (char_length(trim(action)) >= 2),
  entity_type  text not null check (char_length(trim(entity_type)) >= 2),
  entity_id    text,
  summary      text,
  metadata     jsonb
);

create index if not exists idx_audit_logs_created_at on public.audit_logs (created_at desc);
create index if not exists idx_audit_logs_entity on public.audit_logs (entity_type, entity_id);

alter table public.audit_logs enable row level security;

drop policy if exists "Authorized leadership view audit logs" on public.audit_logs;
create policy "Authorized leadership view audit logs"
  on public.audit_logs for select to authenticated
  using (public.has_any_role(array['super_admin', 'operations_manager', 'accountant']));

-- Secure audit logging function (never exposes INSERT directly to prevent log forgery)
create or replace function public.log_audit_event(
  p_action text,
  p_entity_type text,
  p_entity_id text default null,
  p_summary text default null,
  p_metadata jsonb default null
)
returns void
language plpgsql
security definer
set search_path = public, auth, pg_temp
as $$
begin
  if auth.uid() is not null and not public.is_internal_staff() then
    return;
  end if;

  insert into public.audit_logs (actor_id, action, entity_type, entity_id, summary, metadata)
  values (auth.uid(), p_action, p_entity_type, p_entity_id, p_summary, p_metadata);
end;
$$;

-- Trigger helper for automatic sensitive table auditing
create or replace function public.audit_sensitive_row_change()
returns trigger
language plpgsql
security definer
set search_path = public, auth, pg_temp
as $$
declare
  v_entity_id text;
  v_summary text;
begin
  v_entity_id := coalesce(
    case when tg_op = 'DELETE' then old.id::text else new.id::text end,
    null
  );

  if tg_table_name = 'profiles' and tg_op = 'UPDATE' then
    if old.role is distinct from new.role or old.status is distinct from new.status then
      v_summary := format('Updated %s role/status (%s/%s -> %s/%s)', new.email, old.role, old.status, new.role, new.status);
      insert into public.audit_logs (actor_id, action, entity_type, entity_id, summary)
      values (auth.uid(), 'PROFILE_ACCESS_CHANGED', 'profiles', v_entity_id, v_summary);
    end if;
    return new;
  elsif tg_table_name = 'payments' then
    if tg_op = 'INSERT' then
      v_summary := format('Recorded payment %s for INR %s', new.receipt_number, new.amount);
      insert into public.audit_logs (actor_id, action, entity_type, entity_id, summary)
      values (coalesce(auth.uid(), new.user_id), 'PAYMENT_CREATED', 'payments', v_entity_id, v_summary);
    elsif tg_op = 'DELETE' then
      v_summary := format('Deleted payment %s (INR %s)', old.receipt_number, old.amount);
      insert into public.audit_logs (actor_id, action, entity_type, entity_id, summary)
      values (auth.uid(), 'PAYMENT_DELETED', 'payments', v_entity_id, v_summary);
    end if;
  elsif tg_table_name = 'expenses' then
    if tg_op = 'INSERT' then
      v_summary := format('Recorded expense %s for INR %s (%s)', new.voucher_number, new.amount, new.payee_name);
      insert into public.audit_logs (actor_id, action, entity_type, entity_id, summary)
      values (coalesce(auth.uid(), new.user_id), 'EXPENSE_CREATED', 'expenses', v_entity_id, v_summary);
    elsif tg_op = 'DELETE' then
      v_summary := format('Deleted expense %s (INR %s)', old.voucher_number, old.amount);
      insert into public.audit_logs (actor_id, action, entity_type, entity_id, summary)
      values (auth.uid(), 'EXPENSE_DELETED', 'expenses', v_entity_id, v_summary);
    end if;
  end if;

  if tg_op = 'DELETE' then
    return old;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_audit_profiles_changes on public.profiles;
create trigger trg_audit_profiles_changes
  after update on public.profiles
  for each row execute function public.audit_sensitive_row_change();

drop trigger if exists trg_audit_payments_changes on public.payments;
create trigger trg_audit_payments_changes
  after insert or delete on public.payments
  for each row execute function public.audit_sensitive_row_change();

drop trigger if exists trg_audit_expenses_changes on public.expenses;
create trigger trg_audit_expenses_changes
  after insert or delete on public.expenses
  for each row execute function public.audit_sensitive_row_change();

-- ----------------------------------------------------------------------------
-- 7. Lead Assignment Column & Persistent Website Rate Limit Table
-- ----------------------------------------------------------------------------
alter table public.leads
  add column if not exists assigned_to uuid references auth.users(id) on delete set null;

create index if not exists idx_leads_assigned_to
  on public.leads (assigned_to)
  where assigned_to is not null;

-- Accessed exclusively by Edge Function via SUPABASE_SERVICE_ROLE_KEY (0 public RLS policies)
create table if not exists public.enquiry_rate_limits (
  ip_hash      text primary key,
  window_start timestamptz not null default now(),
  hit_count    int not null default 1 check (hit_count >= 1)
);

alter table public.enquiry_rate_limits enable row level security;

-- ----------------------------------------------------------------------------
-- 8. Server-Side Dashboard Metrics Aggregation RPC (`get_dashboard_metrics`)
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

  -- Lead counts (date filtered if provided)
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

  -- Active Customers
  select count(*) into v_active_customers
  from public.customers
  where (p_start_date is null or created_at::date >= p_start_date)
    and (p_end_date is null or created_at::date <= p_end_date);

  -- Projects health (Delayed = past planned completion and not Completed/Cancelled)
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

  -- Follow-ups
  select
    count(*) filter (where status = 'Pending'),
    count(*) filter (where status = 'Pending' and due_date < current_date)
  into v_pending_follow_ups, v_overdue_follow_ups
  from public.follow_ups;

  -- Financial KPIs & Chart series (strictly gated)
  if v_can_view_fin then
    select coalesce(sum(amount), 0) into v_revenue
    from public.payments
    where (p_start_date is null or payment_date >= p_start_date)
      and (p_end_date is null or payment_date <= p_end_date);

    select coalesce(sum(amount), 0) into v_expenses
    from public.expenses
    where (p_start_date is null or expense_date >= p_start_date)
      and (p_end_date is null or expense_date <= p_end_date);

    -- Receivables across active/non-cancelled projects
    select coalesce(sum(contract_value), 0) into v_contract_total
    from public.projects
    where status != 'Cancelled';

    select coalesce(sum(p.amount), 0) into v_all_received_for_active
    from public.payments p
    join public.projects pr on pr.id = p.project_id
    where pr.status != 'Cancelled';

    v_receivables := greatest(0, v_contract_total - v_all_received_for_active);

    -- Monthly trend for last 6 months (or filtered range)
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
