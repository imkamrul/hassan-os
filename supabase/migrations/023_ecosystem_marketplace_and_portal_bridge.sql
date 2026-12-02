-- ============================================================================
-- Hassan OS — Migration 023: Public Marketplace, Privacy Views & Portal Bridge
-- Version: 023
-- ============================================================================

begin;

-- ----------------------------------------------------------------------------
-- 1. Public Properties Inventory (`public.properties`) & Privacy View
-- ----------------------------------------------------------------------------
create table if not exists public.properties (
  id                 uuid primary key default gen_random_uuid(),
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now(),
  created_by         uuid references auth.users(id) on delete set null,

  listing_code       text not null unique,
  transaction_type   text not null default 'buy' check (transaction_type in ('buy', 'rent')),
  property_type      text not null default 'plot'
    check (property_type in ('plot', 'house', 'apartment', 'commercial', 'warehouse')),
  title              text not null check (char_length(trim(title)) >= 3),
  description        text,

  district           text not null default 'Morigaon',
  locality           text not null default 'Jagiroad',
  latitude           numeric(9,6),
  longitude          numeric(9,6),

  area_sqft          numeric(14,2) not null default 0 check (area_sqft >= 0),
  frontage_ft        numeric(10,2),
  road_width_ft      numeric(10,2),

  price_inr          numeric(14,2) not null default 0 check (price_inr >= 0),
  price_unit         text not null default 'total'
    check (price_unit in ('total', 'per_katha', 'per_month')),

  is_verified        boolean not null default false,
  verification_badge text,
  status             text not null default 'available'
    check (status in ('available', 'under_offer', 'closed')),
  is_public          boolean not null default true,

  cover_image_url    text,
  gallery_urls       text[] not null default '{}',

  -- Private owner fields (never exposed in public_properties view)
  owner_name         text,
  owner_phone        text
);

create index if not exists idx_properties_public on public.properties (is_public, status, transaction_type);
create index if not exists idx_properties_district on public.properties (district, locality);

drop trigger if exists properties_set_updated_at on public.properties;
create trigger properties_set_updated_at
  before update on public.properties
  for each row execute function public.set_updated_at();

alter table public.properties enable row level security;

drop policy if exists "Internal staff view all properties" on public.properties;
create policy "Internal staff view all properties"
  on public.properties for select to authenticated
  using (public.is_internal_staff());

drop policy if exists "Staff insert properties" on public.properties;
create policy "Staff insert properties"
  on public.properties for insert to authenticated
  with check (
    public.has_any_role(array['super_admin', 'operations_manager', 'project_manager', 'sales_executive'])
  );

drop policy if exists "Staff update properties" on public.properties;
create policy "Staff update properties"
  on public.properties for update to authenticated
  using (
    public.has_any_role(array['super_admin', 'operations_manager', 'project_manager', 'sales_executive'])
  )
  with check (
    public.has_any_role(array['super_admin', 'operations_manager', 'project_manager', 'sales_executive'])
  );

drop policy if exists "Leadership delete properties" on public.properties;
create policy "Leadership delete properties"
  on public.properties for delete to authenticated
  using (public.has_any_role(array['super_admin', 'operations_manager']));

-- Public-safe view (hides owner_name, owner_phone, and rounds GPS coordinates)
create or replace view public.public_properties as
select
  id,
  created_at,
  listing_code,
  transaction_type,
  property_type,
  title,
  description,
  district,
  locality,
  round(latitude::numeric, 2) as latitude,
  round(longitude::numeric, 2) as longitude,
  area_sqft,
  frontage_ft,
  road_width_ft,
  price_inr,
  price_unit,
  is_verified,
  verification_badge,
  status,
  cover_image_url,
  gallery_urls
from public.properties
where is_public = true
  and status in ('available', 'under_offer');

grant select on public.public_properties to anon, authenticated;

-- ----------------------------------------------------------------------------
-- 2. Extend `public.leads` for Unified Public Marketplace Intake
-- ----------------------------------------------------------------------------
alter table public.leads
  alter column user_id drop not null;

alter table public.leads
  add column if not exists lead_type text not null default 'construction_project'
    check (lead_type in ('buy_property', 'rent_property', 'sell_property', 'find_contractor', 'construction_project')),
  add column if not exists property_id uuid references public.properties(id) on delete set null,
  add column if not exists district text,
  add column if not exists locality text,
  add column if not exists area_details text,
  add column if not exists service_or_trade text;

drop policy if exists "Public marketplace insert leads" on public.leads;
create policy "Public marketplace insert leads"
  on public.leads for insert to anon, authenticated
  with check (
    char_length(trim(name)) >= 2
    and char_length(regexp_replace(phone, '\D', '', 'g')) >= 10
    and status = 'New Enquiry'
  );

-- ----------------------------------------------------------------------------
-- 3. Extend `public.contractors` & Create Public-Safe View
-- ----------------------------------------------------------------------------
alter table public.contractors
  add column if not exists is_public_listed boolean not null default true,
  add column if not exists experience_years int not null default 5 check (experience_years >= 0),
  add column if not exists availability text not null default 'Available'
    check (availability in ('Available', 'Busy'));

-- Public-safe contractor directory view (hides phone and rate_amount)
create or replace view public.public_contractors as
select
  id,
  name as full_name,
  trade as skill_category,
  coalesce(service_districts, array[]::text[]) as service_areas,
  experience_years,
  availability,
  coalesce(nullif(rating_avg, 0), 4.8) as rating
from public.contractors
where is_active = true
  and is_public_listed = true;

grant select on public.public_contractors to anon, authenticated;

-- ----------------------------------------------------------------------------
-- 4. Client Portal Bridge on `public.projects`
-- ----------------------------------------------------------------------------
alter table public.projects
  add column if not exists client_profile_id uuid references auth.users(id) on delete set null;

create or replace function public.is_portal_client_for_project(p_project_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public, auth, pg_temp
as $$
  select exists (
    select 1
    from public.projects pr
    left join public.customers c on c.id = pr.customer_id
    join public.profiles p on p.id = auth.uid()
    where pr.id = p_project_id
      and p.status = 'active'
      and p.role = 'client'
      and (c.portal_user_id = auth.uid() or pr.client_profile_id = auth.uid())
  );
$$;

commit;
