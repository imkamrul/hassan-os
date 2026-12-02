-- ============================================================================
-- Hassan OS — Migration 020: Phase 4 Construction Ops
-- Rate Library, BOQ Overheads/Profit, Inventory & Material Stock,
-- Suppliers & Performance Ratings, Mobile Daily Site Reports & Photo Bucket
-- Version: 020
-- ============================================================================

begin;

-- ----------------------------------------------------------------------------
-- 1. Configurable Engineering Rate Library (`public.rate_library`)
-- ----------------------------------------------------------------------------
create table if not exists public.rate_library (
  id              uuid primary key default gen_random_uuid(),
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  user_id         uuid not null references auth.users(id) on delete cascade,

  item_code       text not null unique,
  category        text not null,
  name            text not null check (char_length(trim(name)) >= 2),
  description     text,
  unit            text not null default 'sqft',

  material_rate   numeric(14,2) not null default 0 check (material_rate >= 0),
  labor_rate      numeric(14,2) not null default 0 check (labor_rate >= 0),
  equipment_rate  numeric(14,2) not null default 0 check (equipment_rate >= 0),
  unit_rate       numeric(14,2) generated always as (material_rate + labor_rate + equipment_rate) stored,
  gst_rate        numeric(5,2) not null default 18 check (gst_rate >= 0),

  is_active       boolean not null default true
);

create index if not exists idx_rate_library_category on public.rate_library (category);
create index if not exists idx_rate_library_active on public.rate_library (is_active);

drop trigger if exists rate_library_set_updated_at on public.rate_library;
create trigger rate_library_set_updated_at
  before update on public.rate_library
  for each row execute function public.set_updated_at();

alter table public.rate_library enable row level security;

drop policy if exists "Internal staff view rate library" on public.rate_library;
create policy "Internal staff view rate library"
  on public.rate_library for select to authenticated
  using (public.is_internal_staff());

drop policy if exists "Engineering and commercial roles insert rate library" on public.rate_library;
create policy "Engineering and commercial roles insert rate library"
  on public.rate_library for insert to authenticated
  with check (
    public.has_any_role(array['super_admin', 'operations_manager', 'project_manager', 'civil_engineer', 'procurement_manager', 'accountant'])
  );

drop policy if exists "Engineering and commercial roles update rate library" on public.rate_library;
create policy "Engineering and commercial roles update rate library"
  on public.rate_library for update to authenticated
  using (
    public.has_any_role(array['super_admin', 'operations_manager', 'project_manager', 'civil_engineer', 'procurement_manager', 'accountant'])
  )
  with check (
    public.has_any_role(array['super_admin', 'operations_manager', 'project_manager', 'civil_engineer', 'procurement_manager', 'accountant'])
  );

drop policy if exists "Leadership delete rate library" on public.rate_library;
create policy "Leadership delete rate library"
  on public.rate_library for delete to authenticated
  using (public.has_any_role(array['super_admin', 'operations_manager']));

-- ----------------------------------------------------------------------------
-- 2. BOQ & Quotations Upgrade (Overheads, Profit, Unit System & Rate Link)
-- ----------------------------------------------------------------------------
alter table public.quotations
  add column if not exists overhead_pct numeric(5,2) not null default 0 check (overhead_pct >= 0),
  add column if not exists profit_pct numeric(5,2) not null default 0 check (profit_pct >= 0),
  add column if not exists overhead_amount numeric(14,2) not null default 0 check (overhead_amount >= 0),
  add column if not exists profit_amount numeric(14,2) not null default 0 check (profit_amount >= 0),
  add column if not exists measurement_system text not null default 'imperial'
    check (measurement_system in ('imperial', 'metric'));

alter table public.quotation_items
  add column if not exists rate_library_id uuid references public.rate_library(id) on delete set null;

-- ----------------------------------------------------------------------------
-- 3. Inventory & Material Management (`public.materials` & `material_transactions`)
-- ----------------------------------------------------------------------------
create table if not exists public.materials (
  id              uuid primary key default gen_random_uuid(),
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  user_id         uuid not null references auth.users(id) on delete cascade,

  sku             text not null unique,
  name            text not null check (char_length(trim(name)) >= 2),
  category        text not null,
  unit            text not null default 'bags',

  current_stock   numeric(14,3) not null default 0 check (current_stock >= 0),
  reorder_level   numeric(14,3) not null default 0 check (reorder_level >= 0),
  unit_cost       numeric(14,2) not null default 0 check (unit_cost >= 0),

  supplier_id     uuid references public.contractors(id) on delete set null,
  location_store  text,
  is_active       boolean not null default true
);

create index if not exists idx_materials_category on public.materials (category);
create index if not exists idx_materials_supplier on public.materials (supplier_id) where supplier_id is not null;

drop trigger if exists materials_set_updated_at on public.materials;
create trigger materials_set_updated_at
  before update on public.materials
  for each row execute function public.set_updated_at();

alter table public.materials enable row level security;

drop policy if exists "Internal staff view materials" on public.materials;
create policy "Internal staff view materials"
  on public.materials for select to authenticated
  using (public.is_internal_staff());

drop policy if exists "Ops and procurement insert materials" on public.materials;
create policy "Ops and procurement insert materials"
  on public.materials for insert to authenticated
  with check (
    public.has_any_role(array['super_admin', 'operations_manager', 'project_manager', 'procurement_manager', 'civil_engineer'])
  );

drop policy if exists "Ops and procurement update materials" on public.materials;
create policy "Ops and procurement update materials"
  on public.materials for update to authenticated
  using (
    public.has_any_role(array['super_admin', 'operations_manager', 'project_manager', 'procurement_manager', 'civil_engineer'])
  )
  with check (
    public.has_any_role(array['super_admin', 'operations_manager', 'project_manager', 'procurement_manager', 'civil_engineer'])
  );

drop policy if exists "Leadership delete materials" on public.materials;
create policy "Leadership delete materials"
  on public.materials for delete to authenticated
  using (public.has_any_role(array['super_admin', 'operations_manager']));

create table if not exists public.material_transactions (
  id              uuid primary key default gen_random_uuid(),
  created_at      timestamptz not null default now(),
  user_id         uuid not null references auth.users(id) on delete cascade,

  material_id     uuid not null references public.materials(id) on delete restrict,
  project_id      uuid references public.projects(id) on delete set null,
  tx_type         text not null
    check (tx_type in ('purchase_in', 'issue_to_site', 'return_to_store', 'wastage_loss', 'stock_adjustment')),
  quantity        numeric(14,3) not null check (quantity > 0),
  unit_cost       numeric(14,2) not null default 0 check (unit_cost >= 0),
  tx_date         date not null default current_date,
  reference_no    text,
  notes           text
);

create index if not exists idx_mat_tx_material on public.material_transactions (material_id, tx_date desc);
create index if not exists idx_mat_tx_project on public.material_transactions (project_id) where project_id is not null;

alter table public.material_transactions enable row level security;

drop policy if exists "Staff view material transactions" on public.material_transactions;
create policy "Staff view material transactions"
  on public.material_transactions for select to authenticated
  using (
    public.has_any_role(array['super_admin', 'operations_manager', 'procurement_manager', 'accountant'])
    or (project_id is not null and public.has_project_access(project_id))
    or public.is_internal_staff()
  );

drop policy if exists "Authorized staff insert material transactions" on public.material_transactions;
create policy "Authorized staff insert material transactions"
  on public.material_transactions for insert to authenticated
  with check (
    public.has_any_role(array['super_admin', 'operations_manager', 'project_manager', 'procurement_manager', 'civil_engineer', 'site_supervisor'])
    and (project_id is null or public.has_project_access(project_id))
  );

drop policy if exists "Leadership delete material transactions" on public.material_transactions;
create policy "Leadership delete material transactions"
  on public.material_transactions for delete to authenticated
  using (public.has_any_role(array['super_admin', 'operations_manager']));

-- Atomic Material Stock Movement RPC
create or replace function public.record_material_transaction(
  p_material_id uuid,
  p_tx_type text,
  p_quantity numeric,
  p_project_id uuid default null,
  p_unit_cost numeric default null,
  p_tx_date date default current_date,
  p_reference_no text default null,
  p_notes text default null
)
returns public.material_transactions
language plpgsql
security invoker
set search_path = public, auth, pg_temp
as $$
declare
  v_user_id uuid;
  v_mat record;
  v_next_stock numeric(14,3);
  v_effective_cost numeric(14,2);
  v_tx public.material_transactions;
begin
  v_user_id := auth.uid();
  if v_user_id is null or not public.has_any_role(array[
    'super_admin', 'operations_manager', 'project_manager', 'procurement_manager', 'civil_engineer', 'site_supervisor'
  ]) then
    raise exception 'Unauthorized: insufficient permissions for inventory transactions.';
  end if;

  if p_tx_type = 'purchase_in' and not public.has_any_role(array[
    'super_admin', 'operations_manager', 'project_manager', 'procurement_manager'
  ]) then
    raise exception 'Only Procurement, Project/Ops Managers, or Super Admin can log purchase inwards.';
  end if;

  if p_project_id is not null and not public.has_project_access(p_project_id) then
    raise exception 'Access denied to target project site.';
  end if;

  if p_quantity is null or p_quantity <= 0 then
    raise exception 'Transaction quantity must be greater than zero.';
  end if;

  select * into v_mat from public.materials where id = p_material_id for update;
  if not found then
    raise exception 'Material record not found.';
  end if;

  if p_tx_type in ('purchase_in', 'return_to_store', 'stock_adjustment') then
    v_next_stock := v_mat.current_stock + p_quantity;
  elsif p_tx_type in ('issue_to_site', 'wastage_loss') then
    if v_mat.current_stock < p_quantity then
      raise exception 'Insufficient stock: available % %, requested % %.', v_mat.current_stock, v_mat.unit, p_quantity, v_mat.unit;
    end if;
    v_next_stock := v_mat.current_stock - p_quantity;
  else
    raise exception 'Invalid transaction type: %', p_tx_type;
  end if;

  v_effective_cost := coalesce(p_unit_cost, v_mat.unit_cost, 0);

  update public.materials
  set current_stock = v_next_stock,
      unit_cost = case when p_tx_type = 'purchase_in' and p_unit_cost is not null and p_unit_cost > 0 then p_unit_cost else unit_cost end
  where id = p_material_id;

  insert into public.material_transactions (
    user_id, material_id, project_id, tx_type, quantity, unit_cost, tx_date, reference_no, notes
  ) values (
    v_user_id, p_material_id, p_project_id, p_tx_type, p_quantity, v_effective_cost,
    coalesce(p_tx_date, current_date), nullif(trim(p_reference_no), ''), nullif(trim(p_notes), '')
  )
  returning * into v_tx;

  if p_tx_type = 'wastage_loss' then
    perform public.log_audit_event(
      'MATERIAL_WASTAGE_LOGGED',
      'material_transactions',
      v_tx.id::text,
      format('Logged wastage of %s %s (%s)', p_quantity, v_mat.unit, v_mat.name),
      jsonb_build_object('material_id', p_material_id, 'project_id', p_project_id, 'quantity', p_quantity)
    );
  end if;

  return v_tx;
end;
$$;

-- ----------------------------------------------------------------------------
-- 4. Suppliers & Contractors Upgrades (Party Type, GSTIN, Performance Ratings)
-- ----------------------------------------------------------------------------
alter table public.contractors
  add column if not exists party_type text not null default 'contractor'
    check (party_type in ('contractor', 'supplier', 'both')),
  add column if not exists gstin text,
  add column if not exists rating_avg numeric(3,2) not null default 0,
  add column if not exists rating_count int not null default 0;

create table if not exists public.contractor_ratings (
  id               uuid primary key default gen_random_uuid(),
  created_at       timestamptz not null default now(),
  user_id          uuid not null references auth.users(id) on delete cascade,

  contractor_id    uuid not null references public.contractors(id) on delete cascade,
  project_id       uuid references public.projects(id) on delete set null,
  quality_score    int not null check (quality_score between 1 and 5),
  timeliness_score int not null check (timeliness_score between 1 and 5),
  safety_score     int not null check (safety_score between 1 and 5),
  overall_score    numeric(3,2) generated always as (round(((quality_score + timeliness_score + safety_score)::numeric / 3.0), 2)) stored,
  review_notes     text
);

create index if not exists idx_contractor_ratings_contractor on public.contractor_ratings (contractor_id, created_at desc);

alter table public.contractor_ratings enable row level security;

drop policy if exists "Internal staff view contractor ratings" on public.contractor_ratings;
create policy "Internal staff view contractor ratings"
  on public.contractor_ratings for select to authenticated
  using (public.is_internal_staff());

drop policy if exists "Project leadership insert contractor ratings" on public.contractor_ratings;
create policy "Project leadership insert contractor ratings"
  on public.contractor_ratings for insert to authenticated
  with check (
    public.has_any_role(array['super_admin', 'operations_manager', 'project_manager', 'civil_engineer', 'procurement_manager'])
  );

drop policy if exists "Leadership delete contractor ratings" on public.contractor_ratings;
create policy "Leadership delete contractor ratings"
  on public.contractor_ratings for delete to authenticated
  using (public.has_any_role(array['super_admin', 'operations_manager']));

create or replace function public.sync_contractor_rating_summary()
returns trigger
language plpgsql
security definer
set search_path = public, auth, pg_temp
as $$
declare
  v_cid uuid;
  v_avg numeric(3,2);
  v_cnt int;
begin
  v_cid := coalesce(new.contractor_id, old.contractor_id);
  select coalesce(round(avg(overall_score), 2), 0), count(*)
  into v_avg, v_cnt
  from public.contractor_ratings
  where contractor_id = v_cid;

  update public.contractors
  set rating_avg = v_avg,
      rating_count = v_cnt
  where id = v_cid;

  return coalesce(new, old);
end;
$$;

drop trigger if exists trg_sync_contractor_rating on public.contractor_ratings;
create trigger trg_sync_contractor_rating
  after insert or update or delete on public.contractor_ratings
  for each row execute function public.sync_contractor_rating_summary();

-- ----------------------------------------------------------------------------
-- 5. Mobile Daily Site Reports (`public.daily_site_reports`) & Private Photos
-- ----------------------------------------------------------------------------
create table if not exists public.daily_site_reports (
  id                 uuid primary key default gen_random_uuid(),
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now(),
  user_id            uuid not null references auth.users(id) on delete cascade,

  project_id         uuid not null references public.projects(id) on delete cascade,
  report_date        date not null default current_date,
  weather            text not null default 'Clear / Sunny'
    check (weather in ('Clear / Sunny', 'Cloudy', 'Light Rain', 'Heavy Rain', 'Storm / Halted')),

  masons_count       int not null default 0 check (masons_count >= 0),
  helpers_count      int not null default 0 check (helpers_count >= 0),
  skilled_count      int not null default 0 check (skilled_count >= 0),

  work_done          text not null check (char_length(trim(work_done)) >= 3),
  materials_consumed text,
  issues_blockers    text,
  next_day_plan      text,
  photo_paths        jsonb not null default '[]'::jsonb
);

create index if not exists idx_dsr_project_date on public.daily_site_reports (project_id, report_date desc);

drop trigger if exists daily_site_reports_set_updated_at on public.daily_site_reports;
create trigger daily_site_reports_set_updated_at
  before update on public.daily_site_reports
  for each row execute function public.set_updated_at();

alter table public.daily_site_reports enable row level security;

drop policy if exists "Project staff view daily site reports" on public.daily_site_reports;
create policy "Project staff view daily site reports"
  on public.daily_site_reports for select to authenticated
  using (public.has_project_access(project_id));

drop policy if exists "Site team insert daily site reports" on public.daily_site_reports;
create policy "Site team insert daily site reports"
  on public.daily_site_reports for insert to authenticated
  with check (
    public.has_any_role(array['super_admin', 'operations_manager', 'project_manager', 'civil_engineer', 'site_supervisor'])
    and public.has_project_access(project_id)
  );

drop policy if exists "Site team update daily site reports" on public.daily_site_reports;
create policy "Site team update daily site reports"
  on public.daily_site_reports for update to authenticated
  using (
    public.has_any_role(array['super_admin', 'operations_manager', 'project_manager', 'civil_engineer', 'site_supervisor'])
    and public.has_project_access(project_id)
  )
  with check (
    public.has_any_role(array['super_admin', 'operations_manager', 'project_manager', 'civil_engineer', 'site_supervisor'])
    and public.has_project_access(project_id)
  );

drop policy if exists "Leadership delete daily site reports" on public.daily_site_reports;
create policy "Leadership delete daily site reports"
  on public.daily_site_reports for delete to authenticated
  using (
    public.has_any_role(array['super_admin', 'operations_manager'])
    and public.has_project_access(project_id)
  );

-- Private Storage Bucket for Timestamped Site Report Photos
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'site-report-photos',
  'site-report-photos',
  false,
  5242880,
  array['image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do nothing;

drop policy if exists "Project staff view site photos" on storage.objects;
create policy "Project staff view site photos"
  on storage.objects for select to authenticated
  using (
    bucket_id = 'site-report-photos'
    and (storage.foldername(name))[1] ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
    and public.has_project_access(((storage.foldername(name))[1])::uuid)
  );

drop policy if exists "Site team upload site photos" on storage.objects;
create policy "Site team upload site photos"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'site-report-photos'
    and public.has_any_role(array['super_admin', 'operations_manager', 'project_manager', 'civil_engineer', 'site_supervisor'])
    and (storage.foldername(name))[1] ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
    and public.has_project_access(((storage.foldername(name))[1])::uuid)
  );

drop policy if exists "Leadership delete site photos" on storage.objects;
create policy "Leadership delete site photos"
  on storage.objects for delete to authenticated
  using (
    bucket_id = 'site-report-photos'
    and public.has_any_role(array['super_admin', 'operations_manager'])
  );

commit;
