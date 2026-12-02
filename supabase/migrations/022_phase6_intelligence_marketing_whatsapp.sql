-- ============================================================================
-- Hassan OS — Migration 022: Phase 6 Marketing & Referrals, Automations,
-- WhatsApp Readiness & Grounded Hassan AI Context RPC
-- Version: 022
-- ============================================================================

begin;

-- ----------------------------------------------------------------------------
-- 1. Marketing Campaigns & Attribution (`public.marketing_campaigns`)
-- ----------------------------------------------------------------------------
create table if not exists public.marketing_campaigns (
  id             uuid primary key default gen_random_uuid(),
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  user_id        uuid not null references auth.users(id) on delete cascade,

  name           text not null check (char_length(trim(name)) >= 2),
  channel        text not null default 'Social Media',
  period_start   date not null default current_date,
  period_end     date,
  budget_spent   numeric(14,2) not null default 0 check (budget_spent >= 0),
  leads_target   int not null default 0 check (leads_target >= 0),
  utm_source     text,
  notes          text,
  is_active      boolean not null default true
);

create index if not exists idx_campaigns_channel on public.marketing_campaigns (channel);

drop trigger if exists marketing_campaigns_set_updated_at on public.marketing_campaigns;
create trigger marketing_campaigns_set_updated_at
  before update on public.marketing_campaigns
  for each row execute function public.set_updated_at();

alter table public.marketing_campaigns enable row level security;

drop policy if exists "Commercial and leadership view campaigns" on public.marketing_campaigns;
create policy "Commercial and leadership view campaigns"
  on public.marketing_campaigns for select to authenticated
  using (
    public.has_any_role(array['super_admin', 'operations_manager', 'project_manager', 'sales_executive', 'accountant'])
  );

drop policy if exists "Marketing roles insert campaigns" on public.marketing_campaigns;
create policy "Marketing roles insert campaigns"
  on public.marketing_campaigns for insert to authenticated
  with check (
    public.has_any_role(array['super_admin', 'operations_manager', 'sales_executive'])
  );

drop policy if exists "Marketing roles update campaigns" on public.marketing_campaigns;
create policy "Marketing roles update campaigns"
  on public.marketing_campaigns for update to authenticated
  using (public.has_any_role(array['super_admin', 'operations_manager', 'sales_executive']))
  with check (public.has_any_role(array['super_admin', 'operations_manager', 'sales_executive']));

drop policy if exists "Leadership delete campaigns" on public.marketing_campaigns;
create policy "Leadership delete campaigns"
  on public.marketing_campaigns for delete to authenticated
  using (public.has_any_role(array['super_admin', 'operations_manager']));

-- ----------------------------------------------------------------------------
-- 2. Referral Partners & Commissions
-- ----------------------------------------------------------------------------
create table if not exists public.referral_partners (
  id                     uuid primary key default gen_random_uuid(),
  created_at             timestamptz not null default now(),
  updated_at             timestamptz not null default now(),
  user_id                uuid not null references auth.users(id) on delete cascade,

  partner_name           text not null check (char_length(trim(partner_name)) >= 2),
  phone                  text not null check (char_length(trim(phone)) >= 10),
  partner_type           text not null default 'Architect/Engineer'
    check (partner_type in ('Architect/Engineer', 'Past Client', 'Broker / Agent', 'Vendor / Contractor', 'Community / Other')),
  default_commission_pct numeric(5,2) not null default 2.0 check (default_commission_pct >= 0 and default_commission_pct <= 50),
  upi_or_bank            text,
  notes                  text,
  is_active              boolean not null default true
);

drop trigger if exists referral_partners_set_updated_at on public.referral_partners;
create trigger referral_partners_set_updated_at
  before update on public.referral_partners
  for each row execute function public.set_updated_at();

alter table public.referral_partners enable row level security;

drop policy if exists "Commercial staff view referral partners" on public.referral_partners;
create policy "Commercial staff view referral partners"
  on public.referral_partners for select to authenticated
  using (
    public.has_any_role(array['super_admin', 'operations_manager', 'project_manager', 'sales_executive', 'accountant'])
  );

drop policy if exists "Sales and leadership insert referral partners" on public.referral_partners;
create policy "Sales and leadership insert referral partners"
  on public.referral_partners for insert to authenticated
  with check (public.has_any_role(array['super_admin', 'operations_manager', 'sales_executive']));

drop policy if exists "Sales and leadership update referral partners" on public.referral_partners;
create policy "Sales and leadership update referral partners"
  on public.referral_partners for update to authenticated
  using (public.has_any_role(array['super_admin', 'operations_manager', 'sales_executive']))
  with check (public.has_any_role(array['super_admin', 'operations_manager', 'sales_executive']));

drop policy if exists "Leadership delete referral partners" on public.referral_partners;
create policy "Leadership delete referral partners"
  on public.referral_partners for delete to authenticated
  using (public.has_any_role(array['super_admin', 'operations_manager']));

alter table public.leads
  add column if not exists referral_partner_id uuid references public.referral_partners(id) on delete set null;

create table if not exists public.referral_commissions (
  id                uuid primary key default gen_random_uuid(),
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now(),
  user_id           uuid not null references auth.users(id) on delete cascade,

  partner_id        uuid not null references public.referral_partners(id) on delete restrict,
  lead_id           uuid references public.leads(id) on delete set null,
  project_id        uuid references public.projects(id) on delete set null,
  commission_pct    numeric(5,2) not null default 2.0 check (commission_pct >= 0),
  commission_amount numeric(14,2) not null check (commission_amount >= 0),
  status            text not null default 'Pending'
    check (status in ('Pending', 'Approved', 'Paid', 'Cancelled')),
  paid_date         date,
  payment_ref       text,
  notes             text
);

create index if not exists idx_ref_comm_partner on public.referral_commissions (partner_id);
create index if not exists idx_ref_comm_status on public.referral_commissions (status);

drop trigger if exists referral_commissions_set_updated_at on public.referral_commissions;
create trigger referral_commissions_set_updated_at
  before update on public.referral_commissions
  for each row execute function public.set_updated_at();

alter table public.referral_commissions enable row level security;

drop policy if exists "Finance and sales view commissions" on public.referral_commissions;
create policy "Finance and sales view commissions"
  on public.referral_commissions for select to authenticated
  using (
    public.has_any_role(array['super_admin', 'operations_manager', 'accountant', 'sales_executive'])
  );

drop policy if exists "Finance and leadership manage commissions" on public.referral_commissions;
create policy "Finance and leadership manage commissions"
  on public.referral_commissions for all to authenticated
  using (public.has_any_role(array['super_admin', 'operations_manager', 'accountant']))
  with check (public.has_any_role(array['super_admin', 'operations_manager', 'accountant']));

-- ----------------------------------------------------------------------------
-- 3. Automations & WhatsApp Business API Readiness Logs
-- ----------------------------------------------------------------------------
create table if not exists public.automation_rules (
  id                      uuid primary key default gen_random_uuid(),
  created_at              timestamptz not null default now(),
  updated_at              timestamptz not null default now(),
  rule_key                text not null unique,
  name                    text not null,
  trigger_event           text not null,
  action_description      text not null,
  is_enabled              boolean not null default true,
  requires_human_approval boolean not null default true,
  last_run_at             timestamptz,
  run_count               int not null default 0
);

insert into public.automation_rules (rule_key, name, trigger_event, action_description, is_enabled, requires_human_approval)
values
  ('AUTO_FOLLOWUP_NEW_WEB_LEAD', 'Website Enquiry Follow-Up Proposal', 'leads.INSERT (Website)', 'Propose a Day-1 phone follow-up reminder for newly ingested hassanconstruction.in enquiries.', true, true),
  ('LOW_STOCK_PROCUREMENT_ALERT', 'Low Material Stock Alerting', 'materials.UPDATE (current_stock <= reorder_level)', 'Notify Procurement Manager & Operations Manager when cement/steel falls below reorder threshold.', true, false),
  ('INVOICE_PAYMENT_REMINDER_WA', 'GST Invoice Payment Reminder (WhatsApp Draft)', 'invoices (due_date <= current_date + 3)', 'Queue a branded WhatsApp payment reminder template pending Accountant/Admin approval.', true, true),
  ('DAILY_SITE_PROGRESS_CLIENT_DIGEST', 'Daily Site Progress Digest Readiness', 'daily_site_reports.INSERT', 'Make approved progress summary & compressed photos available in the Client Portal feed.', true, false)
on conflict (rule_key) do nothing;

alter table public.automation_rules enable row level security;

drop policy if exists "Internal staff view automation rules" on public.automation_rules;
create policy "Internal staff view automation rules"
  on public.automation_rules for select to authenticated
  using (public.is_internal_staff());

drop policy if exists "Leadership update automation rules" on public.automation_rules;
create policy "Leadership update automation rules"
  on public.automation_rules for update to authenticated
  using (public.has_any_role(array['super_admin', 'operations_manager']))
  with check (public.has_any_role(array['super_admin', 'operations_manager']));

create table if not exists public.whatsapp_message_logs (
  id                  uuid primary key default gen_random_uuid(),
  created_at          timestamptz not null default now(),
  user_id             uuid references auth.users(id) on delete set null,

  direction           text not null default 'outbound_template'
    check (direction in ('outbound_template', 'inbound_webhook')),
  recipient_phone     text not null,
  recipient_name      text,
  template_name       text,
  related_entity_type text,
  related_entity_id   text,
  message_body        text not null,
  status              text not null default 'queued_pending_approval'
    check (status in ('queued_pending_approval', 'dispatched', 'delivered', 'failed', 'received')),
  provider_message_id text,
  approved_by         uuid references auth.users(id) on delete set null,
  approved_at         timestamptz
);

create index if not exists idx_wa_logs_created on public.whatsapp_message_logs (created_at desc);
create index if not exists idx_wa_logs_status on public.whatsapp_message_logs (status);

alter table public.whatsapp_message_logs enable row level security;

drop policy if exists "Authorized staff view whatsapp logs" on public.whatsapp_message_logs;
create policy "Authorized staff view whatsapp logs"
  on public.whatsapp_message_logs for select to authenticated
  using (
    public.has_any_role(array['super_admin', 'operations_manager', 'project_manager', 'sales_executive', 'accountant'])
  );

drop policy if exists "Authorized staff queue whatsapp logs" on public.whatsapp_message_logs;
create policy "Authorized staff queue whatsapp logs"
  on public.whatsapp_message_logs for insert to authenticated
  with check (
    public.has_any_role(array['super_admin', 'operations_manager', 'sales_executive', 'accountant'])
    and direction = 'outbound_template'
    and status = 'queued_pending_approval'
  );

drop policy if exists "Authorized staff approve whatsapp logs" on public.whatsapp_message_logs;
create policy "Authorized staff approve whatsapp logs"
  on public.whatsapp_message_logs for update to authenticated
  using (
    public.has_any_role(array['super_admin', 'operations_manager', 'accountant', 'sales_executive'])
  )
  with check (
    public.has_any_role(array['super_admin', 'operations_manager', 'accountant', 'sales_executive'])
  );

-- ----------------------------------------------------------------------------
-- 4. Database-Grounded Hassan AI Context RPC (`security invoker` respects RLS)
-- ----------------------------------------------------------------------------
create or replace function public.get_hassan_ai_grounded_context()
returns jsonb
language plpgsql
stable
security invoker
set search_path = public, auth, pg_temp
as $$
declare
  v_can_fin boolean;
  v_leads jsonb := '[]'::jsonb;
  v_delayed_projects jsonb := '[]'::jsonb;
  v_overdue_tasks jsonb := '[]'::jsonb;
  v_low_stock jsonb := '[]'::jsonb;
  v_overdue_invoices jsonb := '[]'::jsonb;
  v_fin_summary jsonb := null;
  v_total_leads int := 0;
  v_won_leads int := 0;
  v_active_projects int := 0;
begin
  if not public.is_internal_staff() then
    raise exception 'Unauthorized: internal staff access required for Hassan AI.';
  end if;

  v_can_fin := public.has_any_role(array['super_admin', 'operations_manager', 'accountant', 'project_manager']);

  select count(*), count(*) filter (where status = 'Won')
  into v_total_leads, v_won_leads
  from public.leads;

  select count(*) into v_active_projects
  from public.projects
  where status in ('Planning', 'Quotation', 'Approved', 'In Progress', 'On Hold');

  select coalesce(jsonb_agg(row_to_json(l)), '[]'::jsonb)
  into v_leads
  from (
    select id, name, phone, service_category, lead_source, status, assigned_to, created_at
    from public.leads
    where status not in ('Won', 'Lost')
    order by created_at desc
    limit 10
  ) l;

  select coalesce(jsonb_agg(row_to_json(p)), '[]'::jsonb)
  into v_delayed_projects
  from (
    select id, project_code, name, status, progress_pct, planned_completion_date
    from public.projects
    where status in ('Planning', 'Quotation', 'Approved', 'In Progress', 'On Hold')
      and planned_completion_date is not null
      and planned_completion_date < current_date
    order by planned_completion_date asc
    limit 10
  ) p;

  select coalesce(jsonb_agg(row_to_json(t)), '[]'::jsonb)
  into v_overdue_tasks
  from (
    select t.id, t.title, t.due_date, t.priority, pr.project_code, pr.name as project_name
    from public.project_tasks t
    join public.projects pr on pr.id = t.project_id
    where t.status != 'Done'
      and t.due_date is not null
      and t.due_date < current_date
    order by t.due_date asc
    limit 10
  ) t;

  select coalesce(jsonb_agg(row_to_json(m)), '[]'::jsonb)
  into v_low_stock
  from (
    select id, sku, name, current_stock, reorder_level, unit
    from public.materials
    where is_active = true
      and current_stock <= reorder_level
    order by (reorder_level - current_stock) desc
    limit 10
  ) m;

  if v_can_fin then
    select jsonb_build_object(
      'gross_cash_collected', coalesce((select sum(amount) from public.payments), 0),
      'client_advance_liability', coalesce((
        select sum(greatest(0, amount - allocated_to_invoice_amount))
        from public.payments where accounting_type = 'advance_deposit'
      ), 0),
      'earned_revenue', (
        coalesce((select sum(grand_total) from public.invoices where status not in ('Draft', 'Cancelled')), 0)
        + coalesce((select sum(amount) from public.payments where accounting_type = 'direct_earned'), 0)
      ),
      'site_expenses', coalesce((select sum(amount) from public.expenses), 0),
      'billed_receivables', coalesce((
        select sum(greatest(0, grand_total - advance_adjusted - amount_paid))
        from public.invoices where status not in ('Draft', 'Cancelled')
      ), 0)
    ) into v_fin_summary;

    select coalesce(jsonb_agg(row_to_json(inv)), '[]'::jsonb)
    into v_overdue_invoices
    from (
      select i.id, i.invoice_number, i.due_date, i.customer_id,
             greatest(0, i.grand_total - i.advance_adjusted - i.amount_paid) as balance_due,
             c.name as customer_name, c.phone as customer_phone, pr.project_code
      from public.invoices i
      left join public.customers c on c.id = i.customer_id
      join public.projects pr on pr.id = i.project_id
      where i.status in ('Issued', 'Partially Paid', 'Overdue')
        and i.due_date is not null
        and i.due_date <= (current_date + 3)
        and (i.grand_total - i.advance_adjusted - i.amount_paid) > 0
      order by i.due_date asc
      limit 10
    ) inv;
  end if;

  return jsonb_build_object(
    'generated_at', now(),
    'can_view_financials', v_can_fin,
    'counts', jsonb_build_object(
      'total_leads', v_total_leads,
      'won_leads', v_won_leads,
      'active_projects', v_active_projects,
      'delayed_projects_count', jsonb_array_length(v_delayed_projects),
      'overdue_tasks_count', jsonb_array_length(v_overdue_tasks),
      'low_stock_count', jsonb_array_length(v_low_stock)
    ),
    'financial_summary', v_fin_summary,
    'open_leads', v_leads,
    'delayed_projects', v_delayed_projects,
    'overdue_tasks', v_overdue_tasks,
    'low_stock_materials', v_low_stock,
    'due_invoices', v_overdue_invoices
  );
end;
$$;

commit;
