-- ============================================================================
-- Hassan CRM — Migration 015: Lean Customer Contact Directory Fields
-- Version: 015
-- Author: Senior Supabase Database Architect & PostgreSQL Performance Engineer
-- ============================================================================
-- Description:
-- Adds only essential directory & external reference fields to public.customers
-- to support the Master Contact Database (HC-CLI-001 through HC-CLI-056) with
-- minimum PostgreSQL storage overhead.
--
-- Storage Optimizations Applied:
-- 1. Lean PostgreSQL TEXT types (no fixed-width CHAR/VARCHAR padding).
-- 2. Eliminates repetitive boilerplate columns (company_name, verification, etc.).
-- 3. NULLs preserved strictly for missing fields (zero placeholder strings).
-- 4. Minimal indexing: only a partial unique index on contact_id (idempotency)
--    and a B-tree index on relationship_status (Active vs Previous Client filter).
-- ============================================================================

alter table public.customers
  add column if not exists contact_id                 text,
  add column if not exists alt_phone                  text,
  add column if not exists whatsapp                   text,
  add column if not exists locality                   text,
  add column if not exists city                       text,
  add column if not exists district                   text,
  add column if not exists state                      text default 'Assam',
  add column if not exists pincode                    text,
  add column if not exists client_category            text default 'Residential Construction',
  add column if not exists lead_source                text default 'Phone Contacts / Direct Relationship',
  add column if not exists associated_projects_notes  text,
  add column if not exists referred_by                text,
  add column if not exists relationship_status        text default 'Active'
    check (relationship_status in ('Active', 'Previous Client', 'Prospective', 'Inactive'));

-- Partial unique index for Contact ID (guarantees idempotent imports & zero bloat for NULLs)
create unique index if not exists uq_customers_contact_id
  on public.customers (contact_id)
  where contact_id is not null;

-- Index on relationship_status for Active vs Previous Client queries
create index if not exists idx_customers_relationship_status
  on public.customers (relationship_status);

-- ============================================================================
-- End of Migration 015
-- ============================================================================
