-- Migration 024: Approved Agent / Partner System, Project Verification Points, Referral Links & RERA Badge
-- Idempotent migration extending Hassan OS + Public Marketplace

create or replace function public.is_ceo()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.is_super_admin();
$$;

-- 1. Agent / Partner Profiles
create table if not exists public.agent_profiles (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid references public.profiles(id) on delete set null,
  agent_code text unique not null,
  full_name text not null,
  phone text not null,
  email text not null,
  service_districts text[] not null default '{}',
  experience_years int not null default 0,
  approval_status text not null default 'pending'
    check (approval_status in ('pending', 'approved', 'rejected', 'suspended')),
  rera_number text,
  rera_valid_until date,
  rera_doc_url text,
  rera_verified boolean not null default false,
  bank_upi_details text,
  total_points int not null default 0,
  commission_share_pct numeric(5,2) not null default 50.00,
  approved_by uuid references auth.users(id) on delete set null,
  approved_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 2. Extend leads with referral attribution
alter table public.leads
  add column if not exists referred_by_agent_id uuid references public.agent_profiles(id) on delete set null,
  add column if not exists referral_code_used text;

-- 3. Extend properties with agent submission & approval status
alter table public.properties
  add column if not exists submitted_by_agent_id uuid references public.agent_profiles(id) on delete set null,
  add column if not exists listing_approval_status text not null default 'approved'
    check (listing_approval_status in ('pending_review', 'approved', 'rejected'));

-- 4. Project Verifications (Ground verification by approved agents for points)
create table if not exists public.project_verifications (
  id uuid primary key default gen_random_uuid(),
  property_id uuid not null references public.properties(id) on delete cascade,
  agent_id uuid not null references public.agent_profiles(id) on delete cascade,
  checklist jsonb not null default '{}'::jsonb,
  photo_urls text[] not null default '{}',
  status text not null default 'pending_review'
    check (status in ('pending_review', 'approved', 'rejected')),
  points_awarded int not null default 0,
  reviewed_by uuid references auth.users(id) on delete set null,
  reviewed_at timestamptz,
  review_notes text,
  created_at timestamptz not null default now()
);

-- 5. Immutable Agent Points Ledger
create table if not exists public.agent_points_ledger (
  id uuid primary key default gen_random_uuid(),
  agent_id uuid not null references public.agent_profiles(id) on delete cascade,
  points_delta int not null,
  event_type text not null
    check (event_type in ('new_project', 'project_verification', 'manual_adjustment')),
  reference_id uuid,
  notes text,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);

-- 6. Referral Commissions
create table if not exists public.referral_commissions (
  id uuid primary key default gen_random_uuid(),
  agent_id uuid not null references public.agent_profiles(id) on delete cascade,
  lead_id uuid references public.leads(id) on delete set null,
  property_id uuid references public.properties(id) on delete set null,
  deal_value_inr numeric not null default 0,
  gross_commission_inr numeric not null default 0,
  agent_commission_inr numeric not null default 0,
  status text not null default 'pending_deal'
    check (status in ('pending_deal', 'earned_unpaid', 'paid', 'cancelled')),
  payout_ref text,
  paid_at timestamptz,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);

-- 7. Public-safe view for referral badge display (no phone, email, or bank details)
create or replace view public.public_agent_badges as
select
  id,
  agent_code,
  full_name,
  rera_verified,
  rera_number,
  service_districts,
  approval_status
from public.agent_profiles
where approval_status = 'approved';

grant select on public.public_agent_badges to anon, authenticated;

-- Ensure agent_id exists if tables were pre-created
alter table public.project_verifications
  add column if not exists agent_id uuid references public.agent_profiles(id) on delete cascade;

alter table public.agent_points_ledger
  add column if not exists agent_id uuid references public.agent_profiles(id) on delete cascade;

alter table public.referral_commissions
  add column if not exists agent_id uuid references public.agent_profiles(id) on delete cascade;

-- 8. Enable RLS
alter table public.agent_profiles enable row level security;
alter table public.project_verifications enable row level security;
alter table public.agent_points_ledger enable row level security;
alter table public.referral_commissions enable row level security;

-- Helper: check if current user is an approved agent for a given agent_id
create or replace function public.is_approved_agent(target_agent_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.agent_profiles ap
    where ap.id = target_agent_id
      and ap.approval_status = 'approved'
      and (
        ap.profile_id = auth.uid()
        or lower(ap.email) = lower(coalesce(auth.jwt() ->> 'email', ''))
      )
  );
$$;

-- RLS: agent_profiles
drop policy if exists "Public can apply as pending agent" on public.agent_profiles;
create policy "Public can apply as pending agent"
  on public.agent_profiles
  for insert
  to anon, authenticated
  with check (
    approval_status = 'pending'
    and rera_verified = false
    and total_points = 0
  );

drop policy if exists "Users can view own agent profile" on public.agent_profiles;
create policy "Users can view own agent profile"
  on public.agent_profiles
  for select
  to authenticated
  using (
    profile_id = auth.uid()
    or lower(email) = lower(coalesce(auth.jwt() ->> 'email', ''))
    or public.is_ceo()
  );

drop policy if exists "CEO full access agent_profiles" on public.agent_profiles;
create policy "CEO full access agent_profiles"
  on public.agent_profiles
  for all
  to authenticated
  using (public.is_ceo())
  with check (public.is_ceo());

-- RLS: project_verifications
drop policy if exists "Approved agents can submit pending verifications" on public.project_verifications;
create policy "Approved agents can submit pending verifications"
  on public.project_verifications
  for insert
  to authenticated
  with check (
    status = 'pending_review'
    and points_awarded = 0
    and public.is_approved_agent(agent_id)
  );

drop policy if exists "Approved agents can view own verifications" on public.project_verifications;
create policy "Approved agents can view own verifications"
  on public.project_verifications
  for select
  to authenticated
  using (
    public.is_approved_agent(agent_id)
    or public.is_ceo()
  );

drop policy if exists "CEO full access project_verifications" on public.project_verifications;
create policy "CEO full access project_verifications"
  on public.project_verifications
  for all
  to authenticated
  using (public.is_ceo())
  with check (public.is_ceo());

-- RLS: agent_points_ledger
drop policy if exists "Approved agents can view own points ledger" on public.agent_points_ledger;
create policy "Approved agents can view own points ledger"
  on public.agent_points_ledger
  for select
  to authenticated
  using (
    public.is_approved_agent(agent_id)
    or public.is_ceo()
  );

drop policy if exists "CEO full access agent_points_ledger" on public.agent_points_ledger;
create policy "CEO full access agent_points_ledger"
  on public.agent_points_ledger
  for all
  to authenticated
  using (public.is_ceo())
  with check (public.is_ceo());

-- RLS: referral_commissions
drop policy if exists "Approved agents can view own commissions" on public.referral_commissions;
create policy "Approved agents can view own commissions"
  on public.referral_commissions
  for select
  to authenticated
  using (
    public.is_approved_agent(agent_id)
    or public.is_ceo()
  );

drop policy if exists "CEO full access referral_commissions" on public.referral_commissions;
create policy "CEO full access referral_commissions"
  on public.referral_commissions
  for all
  to authenticated
  using (public.is_ceo())
  with check (public.is_ceo());

-- RLS: Approved agents can submit pending properties
drop policy if exists "Approved agents can submit pending properties" on public.properties;
create policy "Approved agents can submit pending properties"
  on public.properties
  for insert
  to authenticated
  with check (
    listing_approval_status = 'pending_review'
    and submitted_by_agent_id is not null
    and public.is_approved_agent(submitted_by_agent_id)
  );
