-- =============================================================
-- Hassan CRM — Migration 011: Contractor Trade Other & Service Districts
-- Version: 011
-- =============================================================
-- Description:
-- 1. Adds trade_other text to public.contractors (custom specification for 'Other — Specify').
-- 2. Adds service_districts text[] to public.contractors (structured array of served Assam districts).
-- 3. Backfills service_districts from existing service_area strings where applicable.
-- 4. Creates GIN index on service_districts for fast containment/overlap queries.
-- 5. Preserves all existing records, RLS policies, foreign keys, and junction assignments.
-- =============================================================

-- 1. Add trade_other and service_districts columns safely if not present
alter table public.contractors
  add column if not exists trade_other text,
  add column if not exists service_districts text[];

-- 2. Backfill service_districts from service_area for existing records if service_districts is null
update public.contractors
set service_districts = (
  select array_agg(trim(val))
  from unnest(string_to_array(service_area, ',')) as val
  where length(trim(val)) > 0
)
where (service_districts is null or cardinality(service_districts) = 0)
  and service_area is not null
  and length(trim(service_area)) > 0;

-- 3. Add GIN index for efficient array filtering on service_districts
create index if not exists idx_contractors_service_districts
  on public.contractors using gin (service_districts);

create index if not exists idx_contractors_trade_other
  on public.contractors (trade_other);
