-- ============================================================================
-- Hassan OS — Migration 018: Phase 2 CRM Classification, Workflows, Milestones & Tasks
-- Version: 018
-- ============================================================================
-- Objectives:
-- 1. Add leads.service_category (8 canonical Hassan OS service categories) with
--    auto-classification helper.
-- 2. Add projects.service_workflow and projects.progress_pct, plus sequential
--    HC-YYYY-XXX project code generator.
-- 3. Create public.project_milestones & public.project_tasks with strict
--    project-scoped RLS (`has_project_access`) and automatic progress calculation.
-- 4. Create public.seed_default_project_milestones(uuid, text) and upgrade
--    convert_lead_to_client_and_project() to populate workflow & milestones.
-- ============================================================================

begin;

-- ----------------------------------------------------------------------------
-- 1. Leads: Auto-classified 8-Category Service Field
-- ----------------------------------------------------------------------------
alter table public.leads
  add column if not exists service_category text;

create or replace function public.classify_service_category(p_service text)
returns text
language plpgsql
immutable
as $$
declare
  v_s text := lower(coalesce(p_service, ''));
begin
  if v_s like '%turnkey%' then
    return 'Turnkey';
  elsif v_s like '%plan%' or v_s like '%architect%' or v_s like '%drawing%' then
    return 'House Planning';
  elsif v_s like '%structur%' then
    return 'Structural Design';
  elsif v_s like '%boq%' or v_s like '%estimat%' then
    return 'Estimation';
  elsif v_s like '%interior%' then
    return 'Interior';
  elsif v_s like '%renovat%' or v_s like '%remodel%' then
    return 'Renovation';
  elsif v_s like '%supervis%' or v_s like '%consult%' or v_s like '%permission%' or v_s like '%management%' then
    return 'Consultancy';
  else
    return 'Building Construction';
  end if;
end;
$$;

update public.leads
set service_category = public.classify_service_category(coalesce(services_required[1], service_required))
where service_category is null;

create index if not exists idx_leads_service_category on public.leads (service_category);

-- ----------------------------------------------------------------------------
-- 2. Projects: Service Workflow & Progress Tracking
-- ----------------------------------------------------------------------------
alter table public.projects
  add column if not exists service_workflow text not null default 'turnkey'
    check (service_workflow in (
      'turnkey', 'building_construction', 'drawing_only', 'structural_design',
      'estimation_boq', 'interior', 'renovation', 'consultancy'
    )),
  add column if not exists progress_pct int not null default 0
    check (progress_pct between 0 and 100);

-- ----------------------------------------------------------------------------
-- 3. Project Milestones Table (`public.project_milestones`)
-- ----------------------------------------------------------------------------
create table if not exists public.project_milestones (
  id                 uuid primary key default gen_random_uuid(),
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now(),
  user_id            uuid not null references auth.users(id) on delete cascade,

  project_id         uuid not null references public.projects(id) on delete cascade,
  title              text not null check (char_length(trim(title)) >= 2),
  description        text,
  sequence_order     int not null default 0 check (sequence_order >= 0),

  due_date           date,
  completed_date     date,
  status             text not null default 'Pending'
    check (status in ('Pending', 'In Progress', 'Completed', 'Delayed')),
  payment_percentage numeric(5,2) not null default 0
    check (payment_percentage >= 0 and payment_percentage <= 100)
);

create index if not exists idx_milestones_project_id on public.project_milestones (project_id, sequence_order);
create index if not exists idx_milestones_status on public.project_milestones (status);

drop trigger if exists project_milestones_set_updated_at on public.project_milestones;
create trigger project_milestones_set_updated_at
  before update on public.project_milestones
  for each row execute function public.set_updated_at();

alter table public.project_milestones enable row level security;

drop policy if exists "Project staff view milestones" on public.project_milestones;
create policy "Project staff view milestones"
  on public.project_milestones for select to authenticated
  using (public.has_project_access(project_id));

drop policy if exists "Managers and engineers insert milestones" on public.project_milestones;
create policy "Managers and engineers insert milestones"
  on public.project_milestones for insert to authenticated
  with check (
    public.has_any_role(array['super_admin', 'operations_manager', 'project_manager', 'civil_engineer'])
    and public.has_project_access(project_id)
  );

drop policy if exists "Managers and engineers update milestones" on public.project_milestones;
create policy "Managers and engineers update milestones"
  on public.project_milestones for update to authenticated
  using (
    public.has_any_role(array['super_admin', 'operations_manager', 'project_manager', 'civil_engineer', 'site_supervisor'])
    and public.has_project_access(project_id)
  )
  with check (
    public.has_any_role(array['super_admin', 'operations_manager', 'project_manager', 'civil_engineer', 'site_supervisor'])
    and public.has_project_access(project_id)
  );

drop policy if exists "Managers delete milestones" on public.project_milestones;
create policy "Managers delete milestones"
  on public.project_milestones for delete to authenticated
  using (
    public.has_any_role(array['super_admin', 'operations_manager', 'project_manager'])
    and public.has_project_access(project_id)
  );

-- ----------------------------------------------------------------------------
-- 4. Project Tasks Table (`public.project_tasks`)
-- ----------------------------------------------------------------------------
create table if not exists public.project_tasks (
  id           uuid primary key default gen_random_uuid(),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  user_id      uuid not null references auth.users(id) on delete cascade,

  project_id   uuid not null references public.projects(id) on delete cascade,
  milestone_id uuid references public.project_milestones(id) on delete set null,
  title        text not null check (char_length(trim(title)) >= 2),
  description  text,
  assigned_to  uuid references auth.users(id) on delete set null,
  priority     text not null default 'Medium'
    check (priority in ('Low', 'Medium', 'High', 'Urgent')),
  status       text not null default 'To Do'
    check (status in ('To Do', 'In Progress', 'Review', 'Done')),
  due_date     date
);

create index if not exists idx_tasks_project_id on public.project_tasks (project_id);
create index if not exists idx_tasks_assigned_to on public.project_tasks (assigned_to) where assigned_to is not null;
create index if not exists idx_tasks_status on public.project_tasks (status);

drop trigger if exists project_tasks_set_updated_at on public.project_tasks;
create trigger project_tasks_set_updated_at
  before update on public.project_tasks
  for each row execute function public.set_updated_at();

alter table public.project_tasks enable row level security;

drop policy if exists "Project staff view tasks" on public.project_tasks;
create policy "Project staff view tasks"
  on public.project_tasks for select to authenticated
  using (public.has_project_access(project_id));

drop policy if exists "Managers and engineers insert tasks" on public.project_tasks;
create policy "Managers and engineers insert tasks"
  on public.project_tasks for insert to authenticated
  with check (
    public.has_any_role(array['super_admin', 'operations_manager', 'project_manager', 'civil_engineer'])
    and public.has_project_access(project_id)
  );

drop policy if exists "Project team update tasks" on public.project_tasks;
create policy "Project team update tasks"
  on public.project_tasks for update to authenticated
  using (
    public.has_project_access(project_id)
    and (
      public.has_any_role(array['super_admin', 'operations_manager', 'project_manager', 'civil_engineer', 'site_supervisor'])
      or assigned_to = auth.uid()
    )
  )
  with check (
    public.has_project_access(project_id)
    and (
      public.has_any_role(array['super_admin', 'operations_manager', 'project_manager', 'civil_engineer', 'site_supervisor'])
      or assigned_to = auth.uid()
    )
  );

drop policy if exists "Managers delete tasks" on public.project_tasks;
create policy "Managers delete tasks"
  on public.project_tasks for delete to authenticated
  using (
    public.has_any_role(array['super_admin', 'operations_manager', 'project_manager'])
    and public.has_project_access(project_id)
  );

-- ----------------------------------------------------------------------------
-- 5. Sync Project Progress Trigger & Service-Specific Milestone Seeder
-- ----------------------------------------------------------------------------
create or replace function public.sync_project_progress_from_milestones()
returns trigger
language plpgsql
security definer
set search_path = public, auth, pg_temp
as $$
declare
  v_project_id uuid;
  v_total int;
  v_completed int;
begin
  v_project_id := coalesce(new.project_id, old.project_id);

  select
    count(*),
    count(*) filter (where status = 'Completed')
  into v_total, v_completed
  from public.project_milestones
  where project_id = v_project_id;

  update public.projects
  set progress_pct = case when v_total > 0 then round((v_completed::numeric / v_total::numeric) * 100) else 0 end
  where id = v_project_id;

  return coalesce(new, old);
end;
$$;

drop trigger if exists trg_sync_project_progress on public.project_milestones;
create trigger trg_sync_project_progress
  after insert or update or delete on public.project_milestones
  for each row execute function public.sync_project_progress_from_milestones();

create or replace function public.seed_default_project_milestones(
  p_project_id uuid,
  p_workflow text default 'turnkey'
)
returns int
language plpgsql
security invoker
set search_path = public, auth, pg_temp
as $$
declare
  v_owner_id uuid;
  v_existing int;
  v_count int := 0;
begin
  select user_id into v_owner_id from public.projects where id = p_project_id;
  if not found then
    raise exception 'Project not found or access denied.';
  end if;

  select count(*) into v_existing from public.project_milestones where project_id = p_project_id;
  if v_existing > 0 then
    return 0;
  end if;

  if p_workflow in ('drawing_only', 'structural_design', 'estimation_boq') then
    insert into public.project_milestones (user_id, project_id, title, sequence_order, payment_percentage) values
      (coalesce(auth.uid(), v_owner_id), p_project_id, 'Site Measurement & Client Brief', 1, 20),
      (coalesce(auth.uid(), v_owner_id), p_project_id, 'Concept 2D Layout & Revisions', 2, 25),
      (coalesce(auth.uid(), v_owner_id), p_project_id, '3D Elevation / Structural Analysis', 3, 25),
      (coalesce(auth.uid(), v_owner_id), p_project_id, 'Working Drawings & BOQ Delivery', 4, 30);
    v_count := 4;
  elsif p_workflow in ('renovation', 'interior') then
    insert into public.project_milestones (user_id, project_id, title, sequence_order, payment_percentage) values
      (coalesce(auth.uid(), v_owner_id), p_project_id, 'Site Assessment & Scope Lock', 1, 20),
      (coalesce(auth.uid(), v_owner_id), p_project_id, 'Civil Prep / Dismantling & Services', 2, 25),
      (coalesce(auth.uid(), v_owner_id), p_project_id, 'Core Execution & Carpentry / Flooring', 3, 35),
      (coalesce(auth.uid(), v_owner_id), p_project_id, 'Finishing, Fixtures & Handover', 4, 20);
    v_count := 4;
  elsif p_workflow = 'consultancy' then
    insert into public.project_milestones (user_id, project_id, title, sequence_order, payment_percentage) values
      (coalesce(auth.uid(), v_owner_id), p_project_id, 'Initial Inspection & Technical Audit', 1, 30),
      (coalesce(auth.uid(), v_owner_id), p_project_id, 'Periodic Site Supervision & Quality Checks', 2, 50),
      (coalesce(auth.uid(), v_owner_id), p_project_id, 'Completion Sign-off Report', 3, 20);
    v_count := 3;
  else
    insert into public.project_milestones (user_id, project_id, title, sequence_order, payment_percentage) values
      (coalesce(auth.uid(), v_owner_id), p_project_id, 'Booking, Layout & Soil Verification', 1, 15),
      (coalesce(auth.uid(), v_owner_id), p_project_id, 'Excavation, Foundation & Plinth Beam', 2, 20),
      (coalesce(auth.uid(), v_owner_id), p_project_id, 'RCC Columns, Beams & Slab Casting', 3, 25),
      (coalesce(auth.uid(), v_owner_id), p_project_id, 'Brickwork, Concealed Electrical & Plumbing', 4, 20),
      (coalesce(auth.uid(), v_owner_id), p_project_id, 'Plastering, Tiles, Paint & Final Handover', 5, 20);
    v_count := 5;
  end if;

  return v_count;
end;
$$;

-- ----------------------------------------------------------------------------
-- 6. Upgrade Lead Conversion RPC to set Service Workflow & Seed Milestones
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
  v_workflow text;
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

  select * into v_lead from public.leads where id = p_lead_id for update;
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

  -- Deduplicated Customer lookup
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

  -- Project lookup / creation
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

    -- Derive service workflow
    case public.classify_service_category(v_primary_service)
      when 'House Planning' then v_workflow := 'drawing_only';
      when 'Structural Design' then v_workflow := 'structural_design';
      when 'Estimation' then v_workflow := 'estimation_boq';
      when 'Interior' then v_workflow := 'interior';
      when 'Renovation' then v_workflow := 'renovation';
      when 'Consultancy' then v_workflow := 'consultancy';
      when 'Building Construction' then v_workflow := 'building_construction';
      else v_workflow := 'turnkey';
    end case;

    if p_project_name is not null and length(trim(p_project_name)) >= 2 then
      v_final_project_name := trim(p_project_name);
    else
      v_final_project_name := trim(v_lead.name) || ' - ' || v_primary_service;
    end if;

    if p_project_type is not null and p_project_type in ('residential', 'commercial', 'renovation', 'other') then
      v_final_project_type := p_project_type;
    elsif v_workflow in ('renovation', 'interior') then
      v_final_project_type := 'renovation';
    elsif v_workflow in ('drawing_only', 'structural_design', 'estimation_boq', 'consultancy') then
      v_final_project_type := 'other';
    else
      v_final_project_type := 'residential';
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
      user_id, name, project_code, customer_id, source_lead_id, project_type, service_workflow,
      site_address, description, contract_value, start_date, status, notes
    ) values (
      v_owner_id, v_final_project_name, v_project_code, v_customer_id, v_lead.id,
      v_final_project_type, v_workflow, coalesce(v_lead.address, 'Site Address Pending'),
      'Auto-created upon lead conversion. Services: ' || v_service_summary,
      v_contract_val, v_lead.expected_start_date, 'Approved', v_lead.notes
    )
    returning id into v_project_id;

    perform public.seed_default_project_milestones(v_project_id, v_workflow);
  end if;

  update public.leads
  set status = 'Won',
      won_date = coalesce(won_date, current_date),
      lost_date = null,
      loss_reason = null,
      converted_customer_id = v_customer_id,
      converted_project_id = v_project_id,
      service_category = coalesce(service_category, public.classify_service_category(v_lead.service_required)),
      updated_at = now()
  where id = v_lead.id;

  perform public.log_audit_event(
    'LEAD_CONVERTED',
    'leads',
    v_lead.id::text,
    format('Converted lead %s to customer & project (%s)', v_lead.name, v_project_code),
    jsonb_build_object('customer_id', v_customer_id, 'project_id', v_project_id, 'workflow', v_workflow)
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
