-- =============================================================
-- Hassan CRM — Migration 012: Website Enquiries Support & Idempotency
-- Version: 012
-- =============================================================
-- Description:
-- 1. Adds enquiry_reference (text, unique) to public.leads to store customer-facing
--    safe tracking numbers (e.g. HC-ENQ-202610-8472).
-- 2. Adds idempotency_key (text, unique) to public.leads to prevent double-submissions
--    or network retry duplicates from the website form.
-- 3. Adds website_metadata (jsonb) to capture submission context (IP hash, user-agent,
--    enquiry source page, approx built-up area) cleanly without schema pollution.
-- 4. Creates unique & lookup indexes for high performance.
-- 5. Preserves all existing RLS policies and table structures unchanged.
-- =============================================================

alter table public.leads
  add column if not exists enquiry_reference text unique,
  add column if not exists idempotency_key text unique,
  add column if not exists website_metadata jsonb default '{}'::jsonb;

-- Indexes for enquiry lookup and duplicate check
create index if not exists idx_leads_enquiry_reference on public.leads (enquiry_reference);
create index if not exists idx_leads_idempotency_key on public.leads (idempotency_key);
create index if not exists idx_leads_lead_source on public.leads (lead_source);
