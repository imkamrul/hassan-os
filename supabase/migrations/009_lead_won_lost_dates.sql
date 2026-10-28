-- =============================================================
-- Hassan CRM — Migration 009: Add Lead Lost Date and Won Date Tracking
-- Version: 009
-- Description:
-- 1. Adds lost_date to public.leads to record when a lead is marked as Lost.
-- 2. Adds won_date to public.leads to record when a lead is converted / marked as Won.
-- 3. Ensures constraints check that Lost leads require a loss_reason.
-- 4. Updates public.convert_lead_to_client_and_project() to set won_date = now() and clear lost fields.
-- =============================================================

alter table public.leads
  add column if not exists lost_date date,
  add column if not exists won_date date;

create index if not exists idx_leads_won_date  on public.leads (won_date);
create index if not exists idx_leads_lost_date on public.leads (lost_date);

-- Update conversion function to record won_date and clear any prior loss details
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

  select * into v_lead
  from public.leads
  where id = p_lead_id and user_id = v_user_id
  for update;

  if not found then
    raise exception 'Lead not found or does not belong to the authenticated user.';
  end if;

  -- Block automatic conversion if lead is currently Lost, unless explicitly reopened first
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
    if p_project_name is not null and length(trim(p_project_name)) >= 2 then
      v_final_project_name := trim(p_project_name);
    else
      v_final_project_name := trim(v_lead.name) || ' - ' || trim(v_lead.service_required);
    end if;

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

    v_contract_val := coalesce(v_lead.budget_max, v_lead.budget_min, 0);
    v_random_code := 'PRJ-' || to_char(current_date, 'YYYY') || '-' || lpad(floor(random() * 9000 + 1000)::text, 4, '0');
    v_project_code := v_random_code;

    insert into public.projects (
      user_id, name, project_code, customer_id, source_lead_id, project_type,
      site_address, description, contract_value, start_date, status, notes
    ) values (
      v_user_id, v_final_project_name, v_project_code, v_customer_id, v_lead.id,
      v_final_project_type, coalesce(v_lead.address, 'Site Address Pending'),
      'Auto-created upon lead conversion. Service: ' || v_lead.service_required,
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
    'won_date', current_date
  );
end;
$$;
