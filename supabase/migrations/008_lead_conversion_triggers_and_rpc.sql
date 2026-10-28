-- =============================================================
-- Hassan CRM — Migration 008: Lead Conversion Triggers & Transactional RPC
-- Version: 008
-- Description:
-- 1. Adds first payment received and agreement signed tracking columns to public.leads.
-- 2. Adds source_lead_id to public.projects with ON DELETE SET NULL to preserve link idempotency.
-- 3. Creates an atomic, idempotent database function public.convert_lead_to_client_and_project()
--    which safely runs in a single transaction, verifies auth.uid(), creates or reuses
--    customer and project, and returns the converted entities.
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
-- 1. Add Conversion Trigger Columns to public.leads
-- -------------------------------------------------------
alter table public.leads
  add column if not exists payment_received boolean not null default false,
  add column if not exists payment_amount numeric(14,2) check (payment_amount is null or payment_amount > 0),
  add column if not exists payment_date date,
  add column if not exists payment_method text check (payment_method is null or payment_method in ('Cash', 'Bank Transfer / NEFT', 'UPI', 'Cheque', 'Credit/Debit Card', 'Other')),
  add column if not exists payment_reference text,
  
  add column if not exists agreement_status text not null default 'none' check (agreement_status in ('none', 'draft', 'sent', 'signed', 'cancelled')),
  add column if not exists agreement_signed_date date,
  add column if not exists agreement_reference text,

  add column if not exists converted_customer_id uuid references public.customers(id) on delete set null,
  add column if not exists converted_project_id uuid references public.projects(id) on delete set null;

-- Ensure payment fields validity constraint
do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'check_payment_trigger_validity'
  ) then
    alter table public.leads add constraint check_payment_trigger_validity check (
      (not payment_received) or (payment_received and payment_amount is not null and payment_amount > 0 and payment_date is not null)
    );
  end if;
end $$;

-- Ensure agreement fields validity constraint
do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'check_agreement_trigger_validity'
  ) then
    alter table public.leads add constraint check_agreement_trigger_validity check (
      (agreement_status != 'signed') or (agreement_status = 'signed' and agreement_signed_date is not null)
    );
  end if;
end $$;

-- Indexes for conversion lookups
create index if not exists idx_leads_converted_customer_id on public.leads (converted_customer_id);
create index if not exists idx_leads_converted_project_id  on public.leads (converted_project_id);

-- -------------------------------------------------------
-- 2. Add source_lead_id to public.projects
-- -------------------------------------------------------
alter table public.projects
  add column if not exists source_lead_id uuid references public.leads(id) on delete set null;

create index if not exists idx_projects_source_lead_id on public.projects (source_lead_id);

-- -------------------------------------------------------
-- 3. Atomic Database Function: convert_lead_to_client_and_project
-- -------------------------------------------------------
create or replace function public.convert_lead_to_client_and_project(
  p_lead_id uuid,
  p_project_name text default null,
  p_project_type text default null
)
returns jsonb
language plpgsql
security invoker
as $$
declare
  v_user_id uuid;
  v_lead record;
  v_customer_id uuid;
  v_project_id uuid;
  v_final_project_name text;
  v_final_project_type text;
  v_contract_val numeric(14,2);
  v_project_code text;
  v_random_code text;
  v_notes text;
begin
  v_user_id := auth.uid();
  if v_user_id is null then
    raise exception 'Unauthorized: caller must be authenticated.';
  end if;

  -- 1. Fetch and lock lead record for update
  select * into v_lead
  from public.leads
  where id = p_lead_id and user_id = v_user_id
  for update;

  if not found then
    raise exception 'Lead not found or does not belong to the authenticated user.';
  end if;

  -- 2. Verify business rule: first payment received > 0 OR agreement signed
  if not (
    (v_lead.payment_received = true and v_lead.payment_amount is not null and v_lead.payment_amount > 0)
    or
    (v_lead.agreement_status = 'signed' and v_lead.agreement_signed_date is not null)
  ) then
    raise exception 'Cannot convert lead: Either a confirmed payment (> 0) or a signed agreement is required.';
  end if;

  -- 3. Resolve Customer (Reuse existing or insert new)
  if v_lead.converted_customer_id is not null then
    select id into v_customer_id
    from public.customers
    where id = v_lead.converted_customer_id and user_id = v_user_id;
  end if;

  if v_customer_id is null then
    -- Check if a customer with source_lead_id already exists
    select id into v_customer_id
    from public.customers
    where source_lead_id = v_lead.id and user_id = v_user_id
    limit 1;
  end if;

  if v_customer_id is null then
    v_notes := 'Converted from Lead (' || substring(v_lead.id::text, 1, 8) || ').';
    if v_lead.notes is not null and length(trim(v_lead.notes)) > 0 then
      v_notes := v_notes || E'\n' || v_lead.notes;
    end if;

    insert into public.customers (
      user_id,
      name,
      phone,
      email,
      address,
      notes,
      source_lead_id
    ) values (
      v_user_id,
      v_lead.name,
      v_lead.phone,
      v_lead.email,
      v_lead.address,
      v_notes,
      v_lead.id
    )
    returning id into v_customer_id;
  end if;

  -- 4. Resolve Project (Reuse existing or insert new)
  if v_lead.converted_project_id is not null then
    select id into v_project_id
    from public.projects
    where id = v_lead.converted_project_id and user_id = v_user_id;
  end if;

  if v_project_id is null then
    -- Check if project already linked to source_lead_id
    select id into v_project_id
    from public.projects
    where source_lead_id = v_lead.id and user_id = v_user_id
    limit 1;
  end if;

  if v_project_id is null then
    -- Derive sensible project name
    if p_project_name is not null and length(trim(p_project_name)) >= 2 then
      v_final_project_name := trim(p_project_name);
    else
      v_final_project_name := trim(v_lead.name) || ' - ' || trim(v_lead.service_required);
    end if;

    -- Map project type from lead service_required if not explicitly passed
    if p_project_type is not null and p_project_type in ('residential', 'commercial', 'renovation', 'other') then
      v_final_project_type := p_project_type;
    else
      case v_lead.service_required
        when 'New House Construction' then v_final_project_type := 'residential';
        when 'Commercial Construction' then v_final_project_type := 'commercial';
        when 'Renovation/Remodelling' then v_final_project_type := 'renovation';
        when 'Interior Design' then v_final_project_type := 'renovation';
        else v_final_project_type := 'other';
      end case;
    end if;

    -- Contract value mapping (use budget_max or budget_min or 0)
    v_contract_val := coalesce(v_lead.budget_max, v_lead.budget_min, 0);

    -- Generate unique project code
    v_random_code := 'PRJ-' || to_char(current_date, 'YYYY') || '-' || lpad(floor(random() * 9000 + 1000)::text, 4, '0');
    v_project_code := v_random_code;

    insert into public.projects (
      user_id,
      name,
      project_code,
      customer_id,
      source_lead_id,
      project_type,
      site_address,
      description,
      contract_value,
      start_date,
      status,
      notes
    ) values (
      v_user_id,
      v_final_project_name,
      v_project_code,
      v_customer_id,
      v_lead.id,
      v_final_project_type,
      coalesce(v_lead.address, 'Site Address Pending'),
      'Auto-created upon lead conversion. Service: ' || v_lead.service_required,
      v_contract_val,
      v_lead.expected_start_date,
      'Approved',
      v_lead.notes
    )
    returning id into v_project_id;
  end if;

  -- 5. Update Lead with conversion references and mark as Won
  update public.leads
  set status = 'Won',
      converted_customer_id = v_customer_id,
      converted_project_id = v_project_id,
      updated_at = now()
  where id = v_lead.id;

  -- 6. Return composite JSON
  return jsonb_build_object(
    'success', true,
    'customer_id', v_customer_id,
    'project_id', v_project_id,
    'lead_id', v_lead.id,
    'status', 'Won'
  );
end;
$$;
