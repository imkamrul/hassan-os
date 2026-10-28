-- =============================================================
-- Hassan CRM — Migration 010: Support Multi-Service Selection & Agreed Contract Value
-- Version: 010
-- Description:
-- 1. Adds services_required text[] (PostgreSQL text array) to public.leads.
-- 2. Migrates existing single service_required strings into services_required array safely.
-- 3. Adds service_other text to store custom 'Other' service details.
-- 4. Adds agreed_contract_value numeric(14,2) with non-negative check.
-- 5. Updates convert_lead_to_client_and_project() RPC to:
--    - Use agreed_contract_value for project's contract_value if present;
--    - Never infer exact contract value from budget range if agreed_contract_value is not present (defaults to 0 or null).
--    - Use services_required for project description and type derivation.
-- =============================================================

-- 1. Add services_required array, service_other, and agreed_contract_value
alter table public.leads
  add column if not exists services_required text[],
  add column if not exists service_other text,
  add column if not exists agreed_contract_value numeric(14,2) check (agreed_contract_value is null or agreed_contract_value >= 0);

-- 2. Migrate legacy single service_required strings into the array if services_required is null
update public.leads
set services_required = array[service_required]
where (services_required is null or cardinality(services_required) = 0)
  and service_required is not null
  and length(trim(service_required)) > 0;

-- 3. Add GIN index for fast search/filtering across services_required
create index if not exists idx_leads_services_required on public.leads using gin (services_required);
create index if not exists idx_leads_agreed_contract_value on public.leads (agreed_contract_value);

-- 4. Update atomic conversion function to use agreed_contract_value and services_required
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
  v_primary_service text;
  v_service_summary text;
begin
  v_user_id := auth.uid();
  if v_user_id is null then
    raise exception 'Unauthorized: caller must be authenticated.';
  end if;

  select * into v_lead
  from public.leads
  where id = p_lead_id and user_id = v_user_id
  for update;

  if not found then
    raise exception 'Lead not found or does not belong to the authenticated user.';
  end if;

  if v_lead.status = 'Lost' then
    raise exception 'Cannot convert a Lost lead directly. Please reopen the lead to an in-progress status first.';
  end if;

  if not (
    (v_lead.payment_received = true and v_lead.payment_amount is not null and v_lead.payment_amount > 0)
    or
    (v_lead.agreement_status = 'signed' and v_lead.agreement_signed_date is not null)
  ) then
    raise exception 'Cannot convert lead: Either a confirmed payment (> 0) or a signed agreement is required.';
  end if;

  -- Resolve Customer
  if v_lead.converted_customer_id is not null then
    select id into v_customer_id
    from public.customers
    where id = v_lead.converted_customer_id and user_id = v_user_id;
  end if;

  if v_customer_id is null then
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
      user_id, name, phone, email, address, notes, source_lead_id
    ) values (
      v_user_id, v_lead.name, v_lead.phone, v_lead.email, v_lead.address, v_notes, v_lead.id
    )
    returning id into v_customer_id;
  end if;

  -- Resolve Project
  if v_lead.converted_project_id is not null then
    select id into v_project_id
    from public.projects
    where id = v_lead.converted_project_id and user_id = v_user_id;
  end if;

  if v_project_id is null then
    select id into v_project_id
    from public.projects
    where source_lead_id = v_lead.id and user_id = v_user_id
    limit 1;
  end if;

  if v_project_id is null then
    -- Determine primary service and summary
    if v_lead.services_required is not null and cardinality(v_lead.services_required) > 0 then
      v_primary_service := v_lead.services_required[1];
      v_service_summary := array_to_string(v_lead.services_required, ', ');
      if v_lead.service_other is not null and length(trim(v_lead.service_other)) > 0 then
        v_service_summary := v_service_summary || ' (' || trim(v_lead.service_other) || ')';
      end if;
    else
      v_primary_service := coalesce(v_lead.service_required, 'Turnkey Construction');
      v_service_summary := v_primary_service;
    end if;

    if p_project_name is not null and length(trim(p_project_name)) >= 2 then
      v_final_project_name := trim(p_project_name);
    else
      v_final_project_name := trim(v_lead.name) || ' - ' || v_primary_service;
    end if;

    if p_project_type is not null and p_project_type in ('residential', 'commercial', 'renovation', 'other') then
      v_final_project_type := p_project_type;
    else
      if v_primary_service in ('Turnkey Construction', 'House Planning & Design', 'RCC Construction') then
        v_final_project_type := 'residential';
      elsif v_primary_service in ('Renovation', 'Interior Design') then
        v_final_project_type := 'renovation';
      else
        v_final_project_type := 'other';
      end if;
    end if;

    -- Contract value mapping: strictly use agreed_contract_value if present; do not invent from budget
    v_contract_val := coalesce(v_lead.agreed_contract_value, 0);

    v_random_code := 'PRJ-' || to_char(current_date, 'YYYY') || '-' || lpad(floor(random() * 9000 + 1000)::text, 4, '0');
    v_project_code := v_random_code;

    insert into public.projects (
      user_id, name, project_code, customer_id, source_lead_id, project_type,
      site_address, description, contract_value, start_date, status, notes
    ) values (
      v_user_id, v_final_project_name, v_project_code, v_customer_id, v_lead.id,
      v_final_project_type, coalesce(v_lead.address, 'Site Address Pending'),
      'Auto-created upon lead conversion. Services: ' || v_service_summary,
      v_contract_val, v_lead.expected_start_date, 'Approved', v_lead.notes
    )
    returning id into v_project_id;
  end if;

  update public.leads
  set status = 'Won',
      won_date = coalesce(won_date, current_date),
      lost_date = null,
      loss_reason = null,
      converted_customer_id = v_customer_id,
      converted_project_id = v_project_id,
      updated_at = now()
  where id = v_lead.id;

  return jsonb_build_object(
    'success', true,
    'customer_id', v_customer_id,
    'project_id', v_project_id,
    'lead_id', v_lead.id,
    'status', 'Won',
    'contract_value', v_contract_val,
    'won_date', current_date
  );
end;
$$;
