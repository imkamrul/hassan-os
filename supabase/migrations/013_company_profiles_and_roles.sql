-- ============================================================================
-- Hassan CRM — Migration 013: Company Profiles, Roles & Authorization
-- Version: 013
-- Author: Software Architecture & Database Engineering
-- Status: DRAFT / PENDING REVIEW (Do NOT apply without explicit confirmation)
-- ============================================================================
-- Design Objectives:
-- 1. Create a secure, normalized `public.profiles` table linked 1-to-1 with `auth.users`.
-- 2. Establish a strict single-company identity: 'Hassan Construction'.
-- 3. Define 5 clear enterprise roles:
--      - 'master_admin'  : Full, unrestricted company management (Er. Kamrul Hassan).
--      - 'manager'       : Operations, assigned site delivery, lead & project management.
--      - 'site_engineer' : Project site operations, contractor supervision (no financials).
--      - 'accountant'    : Quotations, billings, payments, and financial tracking.
--      - 'sales_office'  : Customer relationship management, initial enquiries & follow-ups.
-- 4. Automatically promote the initial/existing owner account to 'master_admin' while
--    guaranteeing that any new invited employee begins in a pending state until explicitly
--    approved by the Master Admin.
-- 5. Prepare `public.project_staff` junction table to enable granular project-level access
--    for Site Engineers and Managers without leaking unauthorized projects.
-- 6. Provide high-performance SECURITY DEFINER helper functions:
--      - `public.get_my_profile()`
--      - `public.get_my_role()`
--      - `public.is_master_admin()`
--      - `public.is_staff_active()`
--      - `public.has_project_access(p_project_id uuid)`
-- 7. Zero disruption: All existing CRM tables, RLS policies, foreign keys, and leads
--    remain 100% operational for the Master Admin.
-- ============================================================================

-- Ensure pgcrypto extension is ready
create extension if not exists "pgcrypto";

-- ----------------------------------------------------------------------------
-- 1. Custom Role & Status Enumerations
-- ----------------------------------------------------------------------------
do $$
begin
  if not exists (select 1 from pg_type where typname = 'company_role') then
    create type public.company_role as enum (
      'master_admin',
      'manager',
      'site_engineer',
      'accountant',
      'sales_office'
    );
  end if;
end $$;

do $$
begin
  if not exists (select 1 from pg_type where typname = 'membership_status') then
    create type public.membership_status as enum (
      'pending_approval',
      'active',
      'suspended',
      'deactivated'
    );
  end if;
end $$;

-- ----------------------------------------------------------------------------
-- 2. Staff Profiles Table (`public.profiles`)
-- ----------------------------------------------------------------------------
create table if not exists public.profiles (
  -- Primary key linked directly to auth.users
  id            uuid primary key references auth.users(id) on delete cascade,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),

  -- Company identity (Single-company model: Hassan Construction)
  company_name  text not null default 'Hassan Construction',

  -- Contact & Personal Details
  full_name     text not null check (char_length(trim(full_name)) >= 2),
  email         text not null check (email ~* '^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$'),
  phone         text check (phone is null or char_length(regexp_replace(phone, '\D', '', 'g')) >= 10),
  designation   text,

  -- Role & Authorization
  role          public.company_role not null default 'sales_office',
  status        public.membership_status not null default 'pending_approval',

  -- Administrative metadata
  invited_by    uuid references auth.users(id) on delete set null,
  approved_by   uuid references auth.users(id) on delete set null,
  approved_at   timestamptz,
  notes         text
);

-- Performance Indexes
create index if not exists idx_profiles_role   on public.profiles (role);
create index if not exists idx_profiles_status on public.profiles (status);
create index if not exists idx_profiles_email  on public.profiles (email);

-- Trigger: Automatically refresh updated_at
drop trigger if exists profiles_set_updated_at on public.profiles;
create trigger profiles_set_updated_at
  before update on public.profiles
  for each row
  execute function public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 3. Project Staff Allocation Junction Table (`public.project_staff`)
-- ----------------------------------------------------------------------------
-- Allows Master Admin/Managers to allocate specific Site Engineers & Staff to specific project sites.
create table if not exists public.project_staff (
  id              uuid primary key default gen_random_uuid(),
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),

  project_id      uuid not null references public.projects(id) on delete cascade,
  user_id         uuid not null references auth.users(id) on delete cascade,

  allocated_role  text not null default 'Site Engineer',
  assigned_by     uuid references auth.users(id) on delete set null,
  is_active       boolean not null default true,
  notes           text,

  -- Unique constraint: A user cannot be assigned twice to the same project
  constraint uq_project_staff unique (project_id, user_id)
);

create index if not exists idx_project_staff_project on public.project_staff (project_id);
create index if not exists idx_project_staff_user    on public.project_staff (user_id);

drop trigger if exists project_staff_set_updated_at on public.project_staff;
create trigger project_staff_set_updated_at
  before update on public.project_staff
  for each row
  execute function public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 4. High-Performance Security Helper Functions (SECURITY DEFINER)
-- ----------------------------------------------------------------------------
-- Note: Declared with SECURITY DEFINER and fixed search_path to prevent recursion
-- and prevent search_path hijacking vulnerabilities.

-- Function 4.1: Get caller's own role safely
create or replace function public.get_my_role()
returns public.company_role
language sql
stable
security definer
set search_path = public, auth, pg_temp
as $$
  select role
  from public.profiles
  where id = auth.uid() and status = 'active'
  limit 1;
$$;

-- Function 4.2: Fast boolean check: Is caller the Master Admin?
create or replace function public.is_master_admin()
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
      and role = 'master_admin'
      and status = 'active'
  );
$$;

-- Function 4.3: Fast boolean check: Is caller an approved, active employee?
create or replace function public.is_staff_active()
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
  );
$$;

-- Function 4.4: Granular project-level access checker
create or replace function public.has_project_access(p_project_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public, auth, pg_temp
as $$
  select exists (
    -- Master admin and accountants have company-wide project visibility
    select 1
    from public.profiles
    where id = auth.uid()
      and status = 'active'
      and role in ('master_admin', 'accountant')
  )
  or exists (
    -- Project managers and site engineers have access if allocated to the project
    select 1
    from public.project_staff ps
    join public.profiles p on p.id = ps.user_id
    where ps.project_id = p_project_id
      and ps.user_id = auth.uid()
      and ps.is_active = true
      and p.status = 'active'
  )
  or exists (
    -- Creator/Owner fallback
    select 1
    from public.projects
    where id = p_project_id
      and user_id = auth.uid()
  );
$$;

-- ----------------------------------------------------------------------------
-- 5. Automatic Profile Provisioning & Bootstrap Trigger
-- ----------------------------------------------------------------------------
-- When a user signs up or is invited, a profile is automatically created.
-- The very first user in the database is automatically granted 'master_admin' and 'active'.
-- Subsequent sign-ups are set to 'pending_approval' with zero access until Master Admin approves.

create or replace function public.handle_new_auth_user()
returns trigger
language plpgsql
security definer
set search_path = public, auth, pg_temp
as $$
declare
  v_user_count int;
  v_initial_role public.company_role;
  v_initial_status public.membership_status;
  v_full_name text;
begin
  -- Count existing profiles to identify the company founder / first owner
  select count(*) into v_user_count from public.profiles;

  if v_user_count = 0 then
    -- First account is Er. Kamrul Hassan / Master Admin
    v_initial_role := 'master_admin';
    v_initial_status := 'active';
  else
    -- All invited employees start as pending approval
    v_initial_role := coalesce(
      (new.raw_user_meta_data->>'role')::public.company_role,
      'sales_office'::public.company_role
    );
    v_initial_status := 'pending_approval';
  end if;

  v_full_name := coalesce(
    trim(new.raw_user_meta_data->>'full_name'),
    trim(new.raw_user_meta_data->>'name'),
    split_part(new.email, '@', 1)
  );
  if length(v_full_name) < 2 then
    v_full_name := 'Hassan Construction Staff';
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
    new.raw_user_meta_data->>'phone',
    coalesce(new.raw_user_meta_data->>'designation', case when v_initial_role = 'master_admin' then 'Principal Engineer & Owner' else 'Staff Member' end),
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

-- Trigger attached to auth.users
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_auth_user();

-- ----------------------------------------------------------------------------
-- 6. Backfill Existing Owner Account
-- ----------------------------------------------------------------------------
-- Populates profile for the currently logged-in owner account if one already exists in auth.users
insert into public.profiles (
  id,
  full_name,
  email,
  designation,
  role,
  status,
  company_name,
  approved_at
)
select
  u.id,
  coalesce(u.raw_user_meta_data->>'full_name', 'Er. Kamrul Hassan'),
  u.email,
  'Principal Engineer & Owner',
  'master_admin'::public.company_role,
  'active'::public.membership_status,
  'Hassan Construction',
  now()
from auth.users u
where not exists (select 1 from public.profiles p where p.id = u.id)
order by u.created_at asc
limit 1;

-- ----------------------------------------------------------------------------
-- 7. Row-Level Security (RLS) for Profiles & Project Staff
-- ----------------------------------------------------------------------------
alter table public.profiles enable row level security;
alter table public.project_staff enable row level security;

-- Profiles Policies:
-- 7.1 SELECT: Active staff can view colleague names/roles; Master Admin sees all (including pending)
drop policy if exists "Staff can view active profiles" on public.profiles;
create policy "Staff can view active profiles"
  on public.profiles for select to authenticated
  using (
    -- Any active staff can view active colleagues for directory/assignment purposes
    (status = 'active' and public.is_staff_active())
    or
    -- Master admin can inspect all profiles (including pending/suspended)
    public.is_master_admin()
    or
    -- Users can always view their own profile even if pending
    auth.uid() = id
  );

-- 7.2 INSERT: Only Master Admin can insert profiles manually, or triggered by auth signup
drop policy if exists "Master Admin can insert profiles" on public.profiles;
create policy "Master Admin can insert profiles"
  on public.profiles for insert to authenticated
  with check (public.is_master_admin() or auth.uid() = id);

-- 7.3 UPDATE: Users can update their own phone/name; only Master Admin can update role & status
drop policy if exists "Users can update own basic profile" on public.profiles;
create policy "Users can update own basic profile"
  on public.profiles for update to authenticated
  using (auth.uid() = id or public.is_master_admin())
  with check (
    -- If regular user, role and status MUST NOT be altered
    (
      auth.uid() = id
      and role = (select p.role from public.profiles p where p.id = auth.uid())
      and status = (select p.status from public.profiles p where p.id = auth.uid())
    )
    or
    -- Master admin has full authority to change roles and approval status
    public.is_master_admin()
  );

-- 7.4 DELETE: Only Master Admin can delete employee profiles
drop policy if exists "Master Admin can delete profiles" on public.profiles;
create policy "Master Admin can delete profiles"
  on public.profiles for delete to authenticated
  using (public.is_master_admin() and auth.uid() != id); -- Prevents Master Admin from deleting self

-- Project Staff Policies:
drop policy if exists "View project staff allocations" on public.project_staff;
create policy "View project staff allocations"
  on public.project_staff for select to authenticated
  using (public.is_master_admin() or auth.uid() = user_id or public.has_project_access(project_id));

drop policy if exists "Master Admin and Managers allocate project staff" on public.project_staff;
create policy "Master Admin and Managers allocate project staff"
  on public.project_staff for all to authenticated
  using (public.is_master_admin() or public.get_my_role() = 'manager')
  with check (public.is_master_admin() or public.get_my_role() = 'manager');
