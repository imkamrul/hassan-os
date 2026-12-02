-- ============================================================================
-- Hassan OS — Migration 017: Company-Wide Role-Based RLS Hardening
-- Version: 017
-- ============================================================================
-- Security Objectives:
-- 1. Close Critical bypass in 014 (`or auth.uid() = user_id`) on payments & expenses
--    so only active super_admin / accountant can create or update financial records,
--    and only super_admin can delete them.
-- 2. Replace single-owner (`auth.uid() = user_id`) isolation across leads, customers,
--    projects, follow_ups, contractors, project_contractors, quotations, and
--    quotation_items with true Hassan Construction role + project-allocation RLS.
-- 3. Block pending/suspended/deactivated/client/contractor accounts from reading
--    internal CRM tables unless explicitly authorized.
-- 4. Upgrade convert_lead_to_client_and_project() RPC for team collaboration,
--    HC-YYYY-XXX project codes, and audit_logs recording.
-- ============================================================================

begin;

-- ----------------------------------------------------------------------------
-- 1. PAYMENTS & EXPENSES (Closes 014 `or auth.uid() = user_id` bypass)
-- ----------------------------------------------------------------------------
drop policy if exists "Authorized staff view payments" on public.payments;
drop policy if exists "Master Admin and Accountant insert payments" on public.payments;
drop policy if exists "Master Admin and Accountant update payments" on public.payments;
drop policy if exists "Master Admin can delete payments" on public.payments;
drop policy if exists "Financial admins insert payments" on public.payments;
drop policy if exists "Financial admins update payments" on public.payments;
drop policy if exists "Super Admin delete payments" on public.payments;

create policy "Authorized staff view payments"
  on public.payments for select to authenticated
  using (public.can_view_project_financials(project_id));

create policy "Financial admins insert payments"
  on public.payments for insert to authenticated
  with check (public.can_manage_financials());

create policy "Financial admins update payments"
  on public.payments for update to authenticated
  using (public.can_manage_financials())
  with check (public.can_manage_financials());

create policy "Super Admin delete payments"
  on public.payments for delete to authenticated
  using (public.is_super_admin());

drop policy if exists "Authorized staff view expenses" on public.expenses;
drop policy if exists "Master Admin and Accountant insert expenses" on public.expenses;
drop policy if exists "Master Admin and Accountant update expenses" on public.expenses;
drop policy if exists "Master Admin can delete expenses" on public.expenses;
drop policy if exists "Financial admins insert expenses" on public.expenses;
drop policy if exists "Financial admins update expenses" on public.expenses;
drop policy if exists "Super Admin delete expenses" on public.expenses;

create policy "Authorized staff view expenses"
  on public.expenses for select to authenticated
  using (public.can_view_project_financials(project_id));

create policy "Financial admins insert expenses"
  on public.expenses for insert to authenticated
  with check (public.can_manage_financials());

create policy "Financial admins update expenses"
  on public.expenses for update to authenticated
  using (public.can_manage_financials())
  with check (public.can_manage_financials());

create policy "Super Admin delete expenses"
  on public.expenses for delete to authenticated
  using (public.is_super_admin());

-- ----------------------------------------------------------------------------
-- 2. LEADS
-- ----------------------------------------------------------------------------
drop policy if exists "Users can view own leads" on public.leads;
drop policy if exists "Users can insert own leads" on public.leads;
drop policy if exists "Users can update own leads" on public.leads;
drop policy if exists "Users can delete own leads" on public.leads;
drop policy if exists "Company roles view leads" on public.leads;
drop policy if exists "Company sales roles insert leads" on public.leads;
drop policy if exists "Company sales roles update leads" on public.leads;
drop policy if exists "Leadership delete leads" on public.leads;

create policy "Company roles view leads"
  on public.leads for select to authenticated
  using (
    public.has_any_role(array['super_admin', 'operations_manager', 'project_manager', 'sales_executive', 'accountant'])
    or (public.is_internal_staff() and assigned_to = auth.uid())
  );

create policy "Company sales roles insert leads"
  on public.leads for insert to authenticated
  with check (
    public.has_any_role(array['super_admin', 'operations_manager', 'project_manager', 'sales_executive'])
  );

create policy "Company sales roles update leads"
  on public.leads for update to authenticated
  using (
    public.has_any_role(array['super_admin', 'operations_manager', 'project_manager', 'sales_executive'])
  )
  with check (
    public.has_any_role(array['super_admin', 'operations_manager', 'project_manager', 'sales_executive'])
  );

create policy "Leadership delete leads"
  on public.leads for delete to authenticated
  using (
    public.has_any_role(array['super_admin', 'operations_manager'])
  );

-- ----------------------------------------------------------------------------
-- 3. CUSTOMERS
-- ----------------------------------------------------------------------------
drop policy if exists "Users can view own customers" on public.customers;
drop policy if exists "Users can insert own customers" on public.customers;
drop policy if exists "Users can update own customers" on public.customers;
drop policy if exists "Users can delete own customers" on public.customers;
drop policy if exists "Authorized roles view customers" on public.customers;
drop policy if exists "Authorized roles insert customers" on public.customers;
drop policy if exists "Authorized roles update customers" on public.customers;
drop policy if exists "Leadership delete customers" on public.customers;

create policy "Authorized roles view customers"
  on public.customers for select to authenticated
  using (
    public.has_any_role(array[
      'super_admin', 'operations_manager', 'project_manager',
      'accountant', 'sales_executive', 'civil_engineer', 'procurement_manager'
    ])
  );

create policy "Authorized roles insert customers"
  on public.customers for insert to authenticated
  with check (
    public.has_any_role(array['super_admin', 'operations_manager', 'project_manager', 'accountant', 'sales_executive'])
  );

create policy "Authorized roles update customers"
  on public.customers for update to authenticated
  using (
    public.has_any_role(array['super_admin', 'operations_manager', 'project_manager', 'accountant', 'sales_executive'])
  )
  with check (
    public.has_any_role(array['super_admin', 'operations_manager', 'project_manager', 'accountant', 'sales_executive'])
  );

create policy "Leadership delete customers"
  on public.customers for delete to authenticated
  using (
    public.has_any_role(array['super_admin', 'operations_manager'])
  );

-- ----------------------------------------------------------------------------
-- 4. PROJECTS (Scoped by role & project_staff allocation)
-- ----------------------------------------------------------------------------
drop policy if exists "Users can view own projects" on public.projects;
drop policy if exists "Users can insert own projects" on public.projects;
drop policy if exists "Users can update own projects" on public.projects;
drop policy if exists "Users can delete own projects" on public.projects;
drop policy if exists "Authorized staff view assigned projects" on public.projects;
drop policy if exists "Managers insert projects" on public.projects;
drop policy if exists "Managers update projects" on public.projects;
drop policy if exists "Super Admin delete projects" on public.projects;

create policy "Authorized staff view assigned projects"
  on public.projects for select to authenticated
  using (public.has_project_access(id));

create policy "Managers insert projects"
  on public.projects for insert to authenticated
  with check (
    public.has_any_role(array['super_admin', 'operations_manager', 'project_manager'])
  );

create policy "Managers update projects"
  on public.projects for update to authenticated
  using (
    public.has_any_role(array['super_admin', 'operations_manager', 'project_manager'])
    and public.has_project_access(id)
  )
  with check (
    public.has_any_role(array['super_admin', 'operations_manager', 'project_manager'])
  );

create policy "Super Admin delete projects"
  on public.projects for delete to authenticated
  using (public.is_super_admin());

-- ----------------------------------------------------------------------------
-- 5. FOLLOW-UPS
-- ----------------------------------------------------------------------------
drop policy if exists "Users can view own follow_ups" on public.follow_ups;
drop policy if exists "Users can insert own follow_ups" on public.follow_ups;
drop policy if exists "Users can update own follow_ups" on public.follow_ups;
drop policy if exists "Users can delete own follow_ups" on public.follow_ups;
drop policy if exists "Authorized staff view follow_ups" on public.follow_ups;
drop policy if exists "Authorized staff insert follow_ups" on public.follow_ups;
drop policy if exists "Authorized staff update follow_ups" on public.follow_ups;
drop policy if exists "Authorized staff delete follow_ups" on public.follow_ups;

create policy "Authorized staff view follow_ups"
  on public.follow_ups for select to authenticated
  using (
    public.has_any_role(array['super_admin', 'operations_manager', 'project_manager', 'sales_executive'])
    or (public.is_internal_staff() and user_id = auth.uid())
  );

create policy "Authorized staff insert follow_ups"
  on public.follow_ups for insert to authenticated
  with check (
    public.has_any_role(array['super_admin', 'operations_manager', 'project_manager', 'sales_executive'])
  );

create policy "Authorized staff update follow_ups"
  on public.follow_ups for update to authenticated
  using (
    public.has_any_role(array['super_admin', 'operations_manager', 'project_manager', 'sales_executive'])
    or (public.is_internal_staff() and user_id = auth.uid())
  )
  with check (
    public.has_any_role(array['super_admin', 'operations_manager', 'project_manager', 'sales_executive'])
  );

create policy "Authorized staff delete follow_ups"
  on public.follow_ups for delete to authenticated
  using (
    public.has_any_role(array['super_admin', 'operations_manager', 'project_manager'])
    or (public.is_internal_staff() and user_id = auth.uid())
  );

-- ----------------------------------------------------------------------------
-- 6. CONTRACTORS & PROJECT_CONTRACTORS
-- ----------------------------------------------------------------------------
drop policy if exists "Users can view own contractors" on public.contractors;
drop policy if exists "Users can insert own contractors" on public.contractors;
drop policy if exists "Users can update own contractors" on public.contractors;
drop policy if exists "Users can delete own contractors" on public.contractors;
drop policy if exists "Internal staff view contractors" on public.contractors;
drop policy if exists "Ops roles insert contractors" on public.contractors;
drop policy if exists "Ops roles update contractors" on public.contractors;
drop policy if exists "Leadership delete contractors" on public.contractors;

create policy "Internal staff view contractors"
  on public.contractors for select to authenticated
  using (public.is_internal_staff());

create policy "Ops roles insert contractors"
  on public.contractors for insert to authenticated
  with check (
    public.has_any_role(array['super_admin', 'operations_manager', 'project_manager', 'procurement_manager'])
  );

create policy "Ops roles update contractors"
  on public.contractors for update to authenticated
  using (
    public.has_any_role(array['super_admin', 'operations_manager', 'project_manager', 'procurement_manager'])
  )
  with check (
    public.has_any_role(array['super_admin', 'operations_manager', 'project_manager', 'procurement_manager'])
  );

create policy "Leadership delete contractors"
  on public.contractors for delete to authenticated
  using (
    public.has_any_role(array['super_admin', 'operations_manager'])
  );

drop policy if exists "Users can view own project_contractors" on public.project_contractors;
drop policy if exists "Users can insert own project_contractors" on public.project_contractors;
drop policy if exists "Users can update own project_contractors" on public.project_contractors;
drop policy if exists "Users can delete own project_contractors" on public.project_contractors;
drop policy if exists "Project staff view project_contractors" on public.project_contractors;
drop policy if exists "Managers insert project_contractors" on public.project_contractors;
drop policy if exists "Managers update project_contractors" on public.project_contractors;
drop policy if exists "Leadership delete project_contractors" on public.project_contractors;

create policy "Project staff view project_contractors"
  on public.project_contractors for select to authenticated
  using (public.has_project_access(project_id));

create policy "Managers insert project_contractors"
  on public.project_contractors for insert to authenticated
  with check (
    public.has_any_role(array['super_admin', 'operations_manager', 'project_manager'])
  );

create policy "Managers update project_contractors"
  on public.project_contractors for update to authenticated
  using (
    public.has_any_role(array['super_admin', 'operations_manager', 'project_manager'])
  )
  with check (
    public.has_any_role(array['super_admin', 'operations_manager', 'project_manager'])
  );

create policy "Leadership delete project_contractors"
  on public.project_contractors for delete to authenticated
  using (
    public.has_any_role(array['super_admin', 'operations_manager'])
  );

-- ----------------------------------------------------------------------------
-- 7. QUOTATIONS & QUOTATION ITEMS
-- ----------------------------------------------------------------------------
drop policy if exists "Users can view own quotations" on public.quotations;
drop policy if exists "Users can insert own quotations" on public.quotations;
drop policy if exists "Users can update own quotations" on public.quotations;
drop policy if exists "Users can delete own quotations" on public.quotations;
drop policy if exists "Commercial roles view quotations" on public.quotations;
drop policy if exists "Commercial roles insert quotations" on public.quotations;
drop policy if exists "Commercial roles update quotations" on public.quotations;
drop policy if exists "Leadership delete quotations" on public.quotations;

create policy "Commercial roles view quotations"
  on public.quotations for select to authenticated
  using (
    public.has_any_role(array['super_admin', 'operations_manager', 'project_manager', 'accountant', 'sales_executive'])
  );

create policy "Commercial roles insert quotations"
  on public.quotations for insert to authenticated
  with check (
    public.has_any_role(array['super_admin', 'operations_manager', 'project_manager', 'accountant'])
  );

create policy "Commercial roles update quotations"
  on public.quotations for update to authenticated
  using (
    public.has_any_role(array['super_admin', 'operations_manager', 'project_manager', 'accountant'])
  )
  with check (
    public.has_any_role(array['super_admin', 'operations_manager', 'project_manager', 'accountant'])
  );

create policy "Leadership delete quotations"
  on public.quotations for delete to authenticated
  using (
    public.has_any_role(array['super_admin', 'operations_manager'])
  );

drop policy if exists "Users can view own quotation_items" on public.quotation_items;
drop policy if exists "Users can insert own quotation_items" on public.quotation_items;
drop policy if exists "Users can update own quotation_items" on public.quotation_items;
drop policy if exists "Users can delete own quotation_items" on public.quotation_items;
drop policy if exists "Commercial roles view quotation_items" on public.quotation_items;
drop policy if exists "Commercial roles insert quotation_items" on public.quotation_items;
drop policy if exists "Commercial roles update quotation_items" on public.quotation_items;
drop policy if exists "Leadership delete quotation_items" on public.quotation_items;

create policy "Commercial roles view quotation_items"
  on public.quotation_items for select to authenticated
  using (
    public.has_any_role(array['super_admin', 'operations_manager', 'project_manager', 'accountant', 'sales_executive'])
  );

create policy "Commercial roles insert quotation_items"
  on public.quotation_items for insert to authenticated
  with check (
    public.has_any_role(array['super_admin', 'operations_manager', 'project_manager', 'accountant'])
    and exists (select 1 from public.quotations q where q.id = quotation_id)
  );

create policy "Commercial roles update quotation_items"
  on public.quotation_items for update to authenticated
  using (
    public.has_any_role(array['super_admin', 'operations_manager', 'project_manager', 'accountant'])
  )
  with check (
    public.has_any_role(array['super_admin', 'operations_manager', 'project_manager', 'accountant'])
    and exists (select 1 from public.quotations q where q.id = quotation_id)
  );

create policy "Leadership delete quotation_items"
  on public.quotation_items for delete to authenticated
  using (
    public.has_any_role(array['super_admin', 'operations_manager'])
  );

-- ----------------------------------------------------------------------------
-- 8. Upgrade Atomic Lead Conversion RPC for Company RBAC & HC-YYYY-XXX Codes
-- ----------------------------------------------------------------------------
create or replace function public.convert_lead_to_client_and_project(
  p_lead_id uuid,
  p_project_name text default null,
  p_project_type text default null
)
returns jsonb
language plpgsql
security invoker
set search_path = public, auth, pg_temp
as $$
declare
  v_user_id uuid;
  v_owner_id uuid;
  v_lead record;
  v_customer_id uuid;
  v_project_id uuid;
  v_final_project_name text;
  v_final_project_type text;
  v_contract_val numeric(14,2);
  v_project_code text;
  v_seq_num int;
  v_notes text;
  v_primary_service text;
  v_service_summary text;
begin
  v_user_id := auth.uid();
  if v_user_id is null or not public.has_any_role(array['super_admin', 'operations_manager', 'project_manager', 'sales_executive']) then
    raise exception 'Unauthorized: caller does not have permission to convert leads.';
  end if;

  select * into v_lead
  from public.leads
  where id = p_lead_id
  for update;

  if not found then
    raise exception 'Lead not found or not accessible.';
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

  v_owner_id := coalesce(v_lead.user_id, v_user_id);

  -- Resolve Customer (reuse existing by converted_customer_id, source_lead_id, or normalized 10-digit phone)
  if v_lead.converted_customer_id is not null then
    select id into v_customer_id from public.customers where id = v_lead.converted_customer_id;
  end if;

  if v_customer_id is null then
    select id into v_customer_id from public.customers where source_lead_id = v_lead.id limit 1;
  end if;

  if v_customer_id is null and length(regexp_replace(v_lead.phone, '\D', '', 'g')) >= 10 then
    select id into v_customer_id
    from public.customers
    where right(regexp_replace(phone, '\D', '', 'g'), 10) = right(regexp_replace(v_lead.phone, '\D', '', 'g'), 10)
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
      v_owner_id, v_lead.name, v_lead.phone, v_lead.email, v_lead.address, v_notes, v_lead.id
    )
    returning id into v_customer_id;
  end if;

  -- Resolve Project
  if v_lead.converted_project_id is not null then
    select id into v_project_id from public.projects where id = v_lead.converted_project_id;
  end if;

  if v_project_id is null then
    select id into v_project_id from public.projects where source_lead_id = v_lead.id limit 1;
  end if;

  if v_project_id is null then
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
      if v_primary_service in ('Turnkey Construction', 'Turnkey', 'Building Construction', 'House Planning & Design', 'House Planning', 'RCC Construction') then
        v_final_project_type := 'residential';
      elsif v_primary_service in ('Renovation', 'Interior Design', 'Interior') then
        v_final_project_type := 'renovation';
      else
        v_final_project_type := 'other';
      end if;
    end if;

    v_contract_val := coalesce(v_lead.agreed_contract_value, 0);
    select coalesce(max(
      case
        when project_code ~ ('^HC-' || to_char(current_date, 'YYYY') || '-[0-9]+$')
        then substring(project_code from '([0-9]+)$')::int
        else 0
      end
    ), 0) + 1
    into v_seq_num
    from public.projects
    where user_id = v_owner_id;

    v_project_code := 'HC-' || to_char(current_date, 'YYYY') || '-' || lpad(v_seq_num::text, 3, '0');

    insert into public.projects (
      user_id, name, project_code, customer_id, source_lead_id, project_type,
      site_address, description, contract_value, start_date, status, notes
    ) values (
      v_owner_id, v_final_project_name, v_project_code, v_customer_id, v_lead.id,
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

  perform public.log_audit_event(
    'LEAD_CONVERTED',
    'leads',
    v_lead.id::text,
    format('Converted lead %s to customer & project', v_lead.name),
    jsonb_build_object('customer_id', v_customer_id, 'project_id', v_project_id)
  );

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

commit;
