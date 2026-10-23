-- =============================================================
-- Hassan CRM — Migration 002: Harden Leads RLS Policies
-- Target Role: authenticated
-- =============================================================
-- Description:
-- Updates the four Row Level Security (RLS) policies on public.leads
-- to explicitly target the 'authenticated' role instead of the
-- default 'public' role. Preserves strict owner ownership checks
-- (auth.uid() = user_id) on all operations and maintains both USING
-- and WITH CHECK checks on UPDATE to prevent ownership transfers.
-- =============================================================

-- Ensure RLS is active on public.leads
alter table public.leads enable row level security;

-- Drop existing policies if present
drop policy if exists "Users can view own leads"   on public.leads;
drop policy if exists "Users can insert own leads"  on public.leads;
drop policy if exists "Users can update own leads"  on public.leads;
drop policy if exists "Users can delete own leads"  on public.leads;

-- 1. SELECT: Only authenticated users can view leads matching their auth.uid()
create policy "Users can view own leads"
  on public.leads
  for select
  to authenticated
  using (auth.uid() = user_id);

-- 2. INSERT: Only authenticated users can insert leads assigned to their auth.uid()
create policy "Users can insert own leads"
  on public.leads
  for insert
  to authenticated
  with check (auth.uid() = user_id);

-- 3. UPDATE: Only authenticated users can update their own leads, and cannot transfer ownership
create policy "Users can update own leads"
  on public.leads
  for update
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- 4. DELETE: Only authenticated users can delete their own leads
create policy "Users can delete own leads"
  on public.leads
  for delete
  to authenticated
  using (auth.uid() = user_id);

-- End of Migration 002
