-- ============================================================================
-- Hassan CRM — Migration 015 + Idempotent Import of 56 Clients (CLIENTS Sheet)
-- Source: HASSAN_CONSTRUCTION_MASTER_CONTACT_DATABASE.xlsx (Worksheet: CLIENTS)
-- Records: HC-CLI-001 through HC-CLI-056 (15 Active, 41 Previous Client)
-- Safe to rerun: Checks both contact_id and normalized 10-digit phone numbers.
-- Cost/Storage: Runs natively in Supabase Free Tier SQL Editor ($0 extra cost).
-- ============================================================================

begin;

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

-- ----------------------------------------------------------------------------
-- Idempotent Client Directory Import (HC-CLI-001 .. HC-CLI-056)
-- ----------------------------------------------------------------------------
do $$
declare
  v_owner_id uuid;
  v_rec record;
  v_inserted int := 0;
  v_skipped int := 0;
begin
  -- Resolve Master Admin / Owner user_id automatically (no hardcoded UUIDs)
  select id into v_owner_id
  from public.profiles
  where role = 'master_admin' and status = 'active'
  order by created_at asc
  limit 1;

  if v_owner_id is null then
    select id into v_owner_id
    from auth.users
    order by created_at asc
    limit 1;
  end if;

  if v_owner_id is null then
    raise exception 'No owner account found in public.profiles or auth.users. Please create/sign in your Master Admin account first.';
  end if;

  for v_rec in
    select *
    from (values
    ('HC-CLI-001', 'Jaan Da', '+91 80111 19494', '8011119494', NULL, '+91 80111 19494', NULL, 'Morigaon Town, Morigaon, Assam - 782105', 'Morigaon Town', 'Morigaon', 'Morigaon', 'Assam', '782105', 'Residential & Commercial Client', 'Phone Contacts / Direct Relationship', NULL, NULL, 'Active', 'Saved as ''A2Z Store''.'),
    ('HC-CLI-002', 'ABUL ALAM', '+91 60008 90580', '6000890580', NULL, '+91 60008 90580', NULL, 'Morigaon, Assam - 782105', NULL, 'Morigaon', 'Morigaon', 'Assam', '782105', 'Residential Construction', 'Phone Contacts / Direct Relationship', NULL, NULL, 'Previous Client', 'Saved as ''ABUL ALAM (Vararoom)''.'),
    ('HC-CLI-003', 'Aftab Ahmed Kangkan', '+91 60000 20393', '6000020393', NULL, '+91 60000 20393', NULL, 'Morigaon, Assam - 782105', NULL, 'Morigaon', 'Morigaon', 'Assam', '782105', 'Residential Construction', 'Phone Contacts / Direct Relationship', NULL, 'Kangkan', 'Previous Client', 'Saved as ''Aftab Ahmed Client Kangkan''.  Referred by Kangkan.'),
    ('HC-CLI-004', 'Ali Ajgar Sarkar', '+91 70020 56393', '7002056393', NULL, '+91 70020 56393', NULL, 'Morigaon, Assam - 782105', NULL, 'Morigaon', 'Morigaon', 'Assam', '782105', 'Residential Construction', 'Phone Contacts / Direct Relationship', NULL, NULL, 'Previous Client', 'Saved as ''Ali Ajgar Sarkar Client''.'),
    ('HC-CLI-005', 'Alikul', '+91 99573 43187', '9957343187', NULL, '+91 99573 43187', NULL, 'Morigaon, Assam - 782105', NULL, 'Morigaon', 'Morigaon', 'Assam', '782105', 'Residential Construction', 'Phone Contacts / Direct Relationship', NULL, 'Rejaul Da', 'Previous Client', 'Saved as ''Alikul (Client Rejaul Da)''.  Referred by Rejaul Da.'),
    ('HC-CLI-006', 'Arup Kalita Morigaon', '+91 80111 89104', '8011189104', NULL, '+91 80111 89104', NULL, 'Morigaon, Assam - 782105', NULL, 'Morigaon', 'Morigaon', 'Assam', '782105', 'Residential Construction', 'Phone Contacts / Direct Relationship', NULL, NULL, 'Previous Client', 'Saved as ''Arup Kalita Client Morigaon''.'),
    ('HC-CLI-007', 'ASHIQUE IKBAL', '+91 94012 55203', '9401255203', NULL, '+91 94012 55203', NULL, 'Morigaon, Assam - 782105', NULL, 'Morigaon', 'Morigaon', 'Assam', '782105', 'Residential Construction', 'Phone Contacts / Direct Relationship', NULL, NULL, 'Previous Client', 'Saved as ''ASHIQUE IKBAL Client''.'),
    ('HC-CLI-008', 'BHARAT DEKA Dalbari', '+91 60016 91619', '6001691619', NULL, '+91 60016 91619', NULL, 'Dalbari, Morigaon, Assam - 782105', 'Dalbari', 'Morigaon', 'Morigaon', 'Assam', '782105', 'Residential Construction', 'Phone Contacts / Direct Relationship', 'Dalbari Residential Project', NULL, 'Active', 'Saved as ''BHARAT DEKA Client Dalbari''. Associated with Dalbari Residential Project.'),
    ('HC-CLI-009', 'Bijoy Deka Morigaon Stadium', '+91 98594 69611', '9859469611', NULL, '+91 98594 69611', NULL, 'Morigaon, Assam - 782105', NULL, 'Morigaon', 'Morigaon', 'Assam', '782105', 'Residential Construction', 'Phone Contacts / Direct Relationship', 'Morigaon Stadium Project', NULL, 'Active', 'Saved as ''Bijoy Deka Client Morigaon Stadium''. Associated with Morigaon Stadium Project.'),
    ('HC-CLI-010', 'Chandan Doloi', '+91 70025 77276', '7002577276', NULL, '+91 70025 77276', NULL, 'Morigaon, Assam - 782105', NULL, 'Morigaon', 'Morigaon', 'Assam', '782105', 'Residential Construction', 'Phone Contacts / Direct Relationship', NULL, NULL, 'Previous Client', 'Saved as ''Chandan Doloi Client''.'),
    ('HC-CLI-011', 'Client 102', '+91 76369 03010', '7636903010', NULL, '+91 76369 03010', NULL, 'Morigaon, Assam - 782105', NULL, 'Morigaon', 'Morigaon', 'Assam', '782105', 'Residential Construction', 'Phone Contacts / Direct Relationship', 'Residential Project #102', NULL, 'Active', 'Saved as ''Client 102''. Associated with Residential Project #102.'),
    ('HC-CLI-012', 'Bhuragaon S', '+91 97072 04969', '9707204969', NULL, '+91 97072 04969', NULL, 'Bhuragaon, Morigaon Dist., Assam - 782121', NULL, 'Bhuragaon', 'Morigaon', 'Assam', '782121', 'Residential Construction', 'Phone Contacts / Direct Relationship', 'Bhuragaon Residential Project', NULL, 'Active', 'Saved as ''Client Bhuragaon S''. Associated with Bhuragaon Residential Project.'),
    ('HC-CLI-013', 'Borsola', '+91 91013 49193', '9101349193', NULL, '+91 91013 49193', NULL, 'Borsola, Morigaon, Assam - 782105', 'Borsola', 'Morigaon', 'Morigaon', 'Assam', '782105', 'Residential Construction', 'Phone Contacts / Direct Relationship', 'Borsola Residential Project', NULL, 'Active', 'Saved as ''Client Borsola''. Associated with Borsola Residential Project.'),
    ('HC-CLI-014', 'BULBUL Kasaribari', '+91 91010 84133', '9101084133', NULL, '+91 91010 84133', NULL, 'Kasaribari, Morigaon, Assam - 782105', 'Kasaribari', 'Morigaon', 'Morigaon', 'Assam', '782105', 'Residential Construction', 'Phone Contacts / Direct Relationship', 'Kasaribari Residential Project', NULL, 'Active', 'Saved as ''Client BULBUL Kasaribari''. Associated with Kasaribari Residential Project.'),
    ('HC-CLI-015', 'Duplex', '+91 70023 46992', '7002346992', NULL, '+91 70023 46992', NULL, 'Morigaon, Assam - 782105', NULL, 'Morigaon', 'Morigaon', 'Assam', '782105', 'Residential Construction', 'Phone Contacts / Direct Relationship', 'Duplex Residential Villa Project', NULL, 'Active', 'Saved as ''Client Duplex''. Associated with Duplex Residential Villa Project.'),
    ('HC-CLI-016', 'Hari Da', '+91 70861 66181', '7086166181', NULL, '+91 70861 66181', NULL, 'Morigaon, Assam - 782105', NULL, 'Morigaon', 'Morigaon', 'Assam', '782105', 'Residential Construction', 'Phone Contacts / Direct Relationship', NULL, NULL, 'Previous Client', 'Saved as ''Client Hari Da''.'),
    ('HC-CLI-017', 'Hojai', '+91 93650 19502', '9365019502', NULL, '+91 93650 19502', NULL, 'Hojai, Assam - 782435', NULL, 'Hojai', 'Hojai', 'Assam', '782435', 'Residential Construction', 'Phone Contacts / Direct Relationship', 'Hojai Building Project', NULL, 'Active', 'Saved as ''Client Hojai''. Associated with Hojai Building Project.'),
    ('HC-CLI-018', 'Kachua G+4', '+91 93952 36294', '9395236294', NULL, '+91 93952 36294', NULL, 'Kachua, Nagaon Dist., Assam - 782426', NULL, 'Kachua', 'Nagaon', 'Assam', '782426', 'Residential Construction', 'Phone Contacts / Direct Relationship', 'G+4 Commercial / Residential Building (Kachua)', NULL, 'Active', 'Saved as ''Client Kachua G+4''. Associated with G+4 Commercial / Residential Building (Kachua).'),
    ('HC-CLI-019', 'Nagaon', '+91 76359 06858', '7635906858', NULL, '+91 76359 06858', NULL, 'Nagaon, Assam - 782001', NULL, 'Nagaon', 'Nagaon', 'Assam', '782001', 'Residential Construction', 'Phone Contacts / Direct Relationship', NULL, NULL, 'Previous Client', 'Saved as ''Client Nagaon''.'),
    ('HC-CLI-020', 'Near Morigaon Town Masjid', '+91 99572 79689', '9957279689', NULL, '+91 99572 79689', NULL, 'Morigaon, Assam - 782105', NULL, 'Morigaon', 'Morigaon', 'Assam', '782105', 'Residential Construction', 'Phone Contacts / Direct Relationship', NULL, NULL, 'Previous Client', 'Saved as ''Client Near Morigaon Town Masjid''.'),
    ('HC-CLI-021', 'Roumari Masjid', '+91 94013 66234', '9401366234', NULL, '+91 94013 66234', NULL, 'Morigaon, Assam - 782105', NULL, 'Morigaon', 'Morigaon', 'Assam', '782105', 'Residential Construction', 'Phone Contacts / Direct Relationship', NULL, NULL, 'Previous Client', 'Saved as ''Client Roumari Masjid''.'),
    ('HC-CLI-022', 'Rupahi', '+91 70028 47628', '7002847628', NULL, '+91 70028 47628', NULL, 'Morigaon, Assam - 782105', NULL, 'Morigaon', 'Morigaon', 'Assam', '782105', 'Residential Construction', 'Phone Contacts / Direct Relationship', NULL, NULL, 'Previous Client', 'Saved as ''Client Rupahi''.'),
    ('HC-CLI-023', 'Dambaru Kalita', '+91 94352 25058', '9435225058', NULL, '+91 94352 25058', NULL, 'Morigaon, Assam - 782105', NULL, 'Morigaon', 'Morigaon', 'Assam', '782105', 'Residential Construction', 'Phone Contacts / Direct Relationship', NULL, NULL, 'Previous Client', 'Saved as ''Dambaru Kalita Client''.'),
    ('HC-CLI-024', 'Debajit Biswas 103', '+91 60034 01683', '6003401683', NULL, '+91 60034 01683', NULL, 'Morigaon, Assam - 782105', NULL, 'Morigaon', 'Morigaon', 'Assam', '782105', 'Residential Construction', 'Phone Contacts / Direct Relationship', NULL, NULL, 'Previous Client', 'Saved as ''Debajit Biswas Client 103''.'),
    ('HC-CLI-025', 'Debajit Biswas Oujari', '+91 70862 36023', '7086236023', NULL, '+91 70862 36023', NULL, 'Morigaon, Assam - 782105', NULL, 'Morigaon', 'Morigaon', 'Assam', '782105', 'Residential Construction', 'Phone Contacts / Direct Relationship', NULL, NULL, 'Previous Client', 'Saved as ''Debajit Biswas Client Oujari''.'),
    ('HC-CLI-026', 'Diluwar Hussain', '+91 98643 96446', '9864396446', NULL, '+91 98643 96446', NULL, 'Morigaon, Assam - 782105', NULL, 'Morigaon', 'Morigaon', 'Assam', '782105', 'Residential Construction', 'Phone Contacts / Direct Relationship', NULL, NULL, 'Previous Client', 'Saved as ''Diluwar Hussain Client''.'),
    ('HC-CLI-027', 'Dipak Medhi Doloichuba', '+91 91686 00633', '9168600633', NULL, '+91 91686 00633', NULL, 'Morigaon, Assam - 782105', NULL, 'Morigaon', 'Morigaon', 'Assam', '782105', 'Residential Construction', 'Phone Contacts / Direct Relationship', NULL, NULL, 'Previous Client', 'Saved as ''Dipak Medhi Client Doloichuba''.'),
    ('HC-CLI-028', 'Duplex Sasa', '+91 70023 13934', '7002313934', NULL, '+91 70023 13934', NULL, 'Morigaon, Assam - 782105', NULL, 'Morigaon', 'Morigaon', 'Assam', '782105', 'Residential Construction', 'Phone Contacts / Direct Relationship', NULL, NULL, 'Previous Client', 'Saved as ''Duplex Client Sasa''.'),
    ('HC-CLI-029', 'Kalipada Biswas Shohel', '+91 91017 45853', '9101745853', NULL, '+91 91017 45853', NULL, 'Morigaon, Assam - 782105', NULL, 'Morigaon', 'Morigaon', 'Assam', '782105', 'Residential Construction', 'Phone Contacts / Direct Relationship', NULL, NULL, 'Previous Client', 'Saved as ''Kalipada Biswas Client Shohel''.'),
    ('HC-CLI-030', 'Khurshid Alam', '+91 76368 15857', '7636815857', NULL, '+91 76368 15857', NULL, 'Morigaon, Assam - 782105', NULL, 'Morigaon', 'Morigaon', 'Assam', '782105', 'Residential Construction', 'Phone Contacts / Direct Relationship', NULL, NULL, 'Previous Client', 'Saved as ''Khurshid Alam Client''.'),
    ('HC-CLI-031', 'Luit Hazarika', '+91 94013 19556', '9401319556', NULL, '+91 94013 19556', NULL, 'Morigaon, Assam - 782105', NULL, 'Morigaon', 'Morigaon', 'Assam', '782105', 'Residential Construction', 'Phone Contacts / Direct Relationship', NULL, NULL, 'Previous Client', 'Saved as ''Luit Hazarika Client''.'),
    ('HC-CLI-032', 'Manager Vararoom', '+91 90898 55444', '9089855444', NULL, '+91 90898 55444', NULL, 'Morigaon, Assam - 782105', NULL, 'Morigaon', 'Morigaon', 'Assam', '782105', 'Residential Construction', 'Phone Contacts / Direct Relationship', NULL, NULL, 'Previous Client', 'Saved as ''Manager Vararoom''.'),
    ('HC-CLI-033', 'Mustafizur Ahmed Vararoom', '+91 86384 09164', '8638409164', NULL, '+91 86384 09164', NULL, 'Morigaon, Assam - 782105', NULL, 'Morigaon', 'Morigaon', 'Assam', '782105', 'Residential Construction', 'Phone Contacts / Direct Relationship', NULL, NULL, 'Previous Client', 'Saved as ''Mustafizur Ahmed Vararoom''.'),
    ('HC-CLI-034', 'Nakibul Hoque', '+91 86386 05341', '8638605341', NULL, '+91 86386 05341', 'hoquenakibul@gmail.com', 'Assam, Laharighat, Morigaon Dist., Assam - 782127', 'Assam', 'Laharighat', 'Morigaon', 'Assam', '782127', 'Residential Construction', 'Phone Contacts / Direct Relationship', 'Boundary Wall Project (Laharighat)', NULL, 'Active', 'Saved as ''Nakibul Hoque (Boundary Wall Laharighat)''. Associated with Boundary Wall Project (Laharighat).'),
    ('HC-CLI-035', 'Nayan Sarmah 3BHK', '+91 86386 19524', '8638619524', NULL, '+91 86386 19524', NULL, 'Morigaon, Assam - 782105', NULL, 'Morigaon', 'Morigaon', 'Assam', '782105', 'Residential Construction', 'Phone Contacts / Direct Relationship', NULL, NULL, 'Previous Client', 'Saved as ''Nayan Sarmah Client 3BHK''.'),
    ('HC-CLI-036', 'New Morigaon 7 Sept', '+91 60017 49485', '6001749485', NULL, '+91 60017 49485', NULL, 'Morigaon, Assam - 782105', NULL, 'Morigaon', 'Morigaon', 'Assam', '782105', 'Residential Construction', 'Phone Contacts / Direct Relationship', NULL, NULL, 'Previous Client', 'Saved as ''New Client Morigaon 7 Sept''.'),
    ('HC-CLI-037', 'Nilutpal', '+91 93952 16553', '9395216553', NULL, '+91 93952 16553', NULL, 'Morigaon, Assam - 782105', NULL, 'Morigaon', 'Morigaon', 'Assam', '782105', 'Residential Construction', 'Phone Contacts / Direct Relationship', NULL, NULL, 'Previous Client', 'Saved as ''Nilutpal Client''.'),
    ('HC-CLI-038', 'Niral Kakati', '+91 70029 26922', '7002926922', NULL, '+91 70029 26922', NULL, 'Morigaon, Assam - 782105', NULL, 'Morigaon', 'Morigaon', 'Assam', '782105', 'Residential Construction', 'Phone Contacts / Direct Relationship', NULL, NULL, 'Previous Client', 'Saved as ''Niral Kakati Client''.'),
    ('HC-CLI-039', 'Pankaj Deuri', '+91 76300 59389', '7630059389', NULL, '+91 76300 59389', NULL, 'Morigaon, Assam - 782105', NULL, 'Morigaon', 'Morigaon', 'Assam', '782105', 'Residential Construction', 'Phone Contacts / Direct Relationship', NULL, NULL, 'Previous Client', 'Saved as ''Pankaj Deuri Client''.'),
    ('HC-CLI-040', 'Police Vararoom', '+91 75770 17798', '7577017798', NULL, '+91 75770 17798', NULL, 'Morigaon, Assam - 782105', NULL, 'Morigaon', 'Morigaon', 'Assam', '782105', 'Residential Construction', 'Phone Contacts / Direct Relationship', NULL, NULL, 'Previous Client', 'Saved as ''Police Vararoom''.'),
    ('HC-CLI-041', 'Professor Sir', '+91 87219 48907', '8721948907', NULL, '+91 87219 48907', NULL, 'Morigaon, Assam - 782105', NULL, 'Morigaon', 'Morigaon', 'Assam', '782105', 'Residential Construction', 'Phone Contacts / Direct Relationship', NULL, NULL, 'Previous Client', 'Saved as ''Professor Sir (Vararoom)''.'),
    ('HC-CLI-042', 'Pulak Kakati', '+91 60013 96699', '6001396699', NULL, '+91 60013 96699', NULL, 'Morigaon, Assam - 782105', NULL, 'Morigaon', 'Morigaon', 'Assam', '782105', 'Residential Construction', 'Phone Contacts / Direct Relationship', NULL, 'Paran Bora', 'Previous Client', 'Saved as ''Pulak Kakati Client (Paran Bora)''.  Referred by Paran Bora.'),
    ('HC-CLI-043', 'Pushpalata Rajkhowa', '+91 60001 09833', '6000109833', NULL, '+91 60001 09833', NULL, 'Morigaon, Assam - 782105', NULL, 'Morigaon', 'Morigaon', 'Assam', '782105', 'Residential Construction', 'Phone Contacts / Direct Relationship', NULL, NULL, 'Previous Client', 'Saved as ''Pushpalata Rajkhowa (Vararoom)''.'),
    ('HC-CLI-044', 'Rajiqul Ahmed', '+91 76359 28399', '7635928399', NULL, '+91 76359 28399', NULL, 'Morigaon, Assam - 782105', NULL, 'Morigaon', 'Morigaon', 'Assam', '782105', 'Residential Construction', 'Phone Contacts / Direct Relationship', NULL, NULL, 'Previous Client', 'Saved as ''Rajiqul Ahmed Client''.'),
    ('HC-CLI-045', 'Rejaul Da', '+91 96782 68381', '9678268381', NULL, '+91 96782 68381', NULL, 'Morigaon, Assam - 782105', NULL, 'Morigaon', 'Morigaon', 'Assam', '782105', 'Residential Construction', 'Phone Contacts / Direct Relationship', NULL, 'Rejaul Da', 'Previous Client', 'Saved as ''Rejaul Da (Client Mohi Bhaijaan)''.  Referred by Rejaul Da.'),
    ('HC-CLI-046', 'Ritumoni Begum Vararoom', '+91 60001 83083', '6000183083', NULL, '+91 60001 83083', NULL, 'Morigaon, Assam - 782105', NULL, 'Morigaon', 'Morigaon', 'Assam', '782105', 'Residential Construction', 'Phone Contacts / Direct Relationship', NULL, NULL, 'Previous Client', 'Saved as ''Ritumoni Begum Vararoom''.'),
    ('HC-CLI-047', 'SADDAM HUSSAIN', '+91 70029 14865', '7002914865', NULL, '+91 70029 14865', NULL, 'Morigaon, Assam - 782105', NULL, 'Morigaon', 'Morigaon', 'Assam', '782105', 'Residential Construction', 'Phone Contacts / Direct Relationship', NULL, NULL, 'Previous Client', 'Saved as ''SADDAM HUSSAIN CLIENT''.'),
    ('HC-CLI-048', 'Sagar Biswas', '+91 73503 31840', '7350331840', NULL, '+91 73503 31840', NULL, 'Morigaon, Assam - 782105', NULL, 'Morigaon', 'Morigaon', 'Assam', '782105', 'Residential Construction', 'Phone Contacts / Direct Relationship', NULL, NULL, 'Previous Client', 'Saved as ''Sagar Biswas Client''.'),
    ('HC-CLI-049', 'Saiful Islam Bowalguri', '+91 96135 34567', '9613534567', NULL, '+91 96135 34567', NULL, 'Morigaon, Assam - 782105', NULL, 'Morigaon', 'Morigaon', 'Assam', '782105', 'Residential Construction', 'Phone Contacts / Direct Relationship', NULL, NULL, 'Previous Client', 'Saved as ''Saiful Islam Client Bowalguri''.'),
    ('HC-CLI-050', 'Sanjib Dandua', '+91 96224 52061', '9622452061', NULL, '+91 96224 52061', NULL, 'Dandua, Morigaon, Assam - 782105', 'Dandua', 'Morigaon', 'Morigaon', 'Assam', '782105', 'Residential Construction', 'Phone Contacts / Direct Relationship', NULL, NULL, 'Previous Client', 'Saved as ''Sanjib Dandua Client''.'),
    ('HC-CLI-051', 'Sk Engti Dighalbori', '+91 70350 67942', '7035067942', NULL, '+91 70350 67942', NULL, 'Dighalbori, Morigaon, Assam - 782105', 'Dighalbori', 'Morigaon', 'Morigaon', 'Assam', '782105', 'Residential Construction', 'Phone Contacts / Direct Relationship', 'Dighalbori Residential Project', NULL, 'Active', 'Saved as ''Sk Engti Client Dighalbori''. Associated with Dighalbori Residential Project.'),
    ('HC-CLI-052', 'Sultan Hussain Hojai', '+91 70022 89157', '7002289157', NULL, '+91 70022 89157', NULL, 'Hojai, Assam - 782435', NULL, 'Hojai', 'Hojai', 'Assam', '782435', 'Residential Construction', 'Phone Contacts / Direct Relationship', 'Hojai Building Project', NULL, 'Active', 'Saved as ''Sultan Hussain Client Hojai''. Associated with Hojai Building Project.'),
    ('HC-CLI-053', 'UJJAL DEKA', '+91 70021 44887', '7002144887', NULL, '+91 70021 44887', NULL, 'Morigaon, Assam - 782105', NULL, 'Morigaon', 'Morigaon', 'Assam', '782105', 'Residential Construction', 'Phone Contacts / Direct Relationship', 'Assam Type Residential Renovation', NULL, 'Active', 'Saved as ''UJJAL DEKA Client (Assam Type Renovation)''. Associated with Assam Type Residential Renovation.'),
    ('HC-CLI-054', 'Uncle New Room', '+91 94355 42822', '9435542822', NULL, '+91 94355 42822', NULL, 'Morigaon, Assam - 782105', NULL, 'Morigaon', 'Morigaon', 'Assam', '782105', 'Residential Construction', 'Phone Contacts / Direct Relationship', 'New Room Construction & Extension', 'Amiya Kalita', 'Active', 'Saved as ''Uncle New Room (Amiya Kalita)''. Associated with New Room Construction & Extension. Referred by Amiya Kalita.'),
    ('HC-CLI-055', 'Utpal Kumar Nath', '+91 70449 59756', '7044959756', NULL, '+91 70449 59756', NULL, 'Morigaon, Assam - 782105', NULL, 'Morigaon', 'Morigaon', 'Assam', '782105', 'Residential Construction', 'Phone Contacts / Direct Relationship', NULL, NULL, 'Previous Client', 'Saved as ''Utpal Kumar Nath Client''.'),
    ('HC-CLI-056', 'Vararoom With Bathroom', '+91 80996 22058', '8099622058', NULL, '+91 80996 22058', NULL, 'Morigaon, Assam - 782105', NULL, 'Morigaon', 'Morigaon', 'Assam', '782105', 'Residential Construction', 'Phone Contacts / Direct Relationship', NULL, NULL, 'Previous Client', 'Saved as ''Vararoom With Bathroom''.')
    ) as t(
      contact_id,
      name,
      phone,
      norm_phone,
      alt_phone,
      whatsapp,
      email,
      address,
      locality,
      city,
      district,
      state,
      pincode,
      client_category,
      lead_source,
      associated_projects_notes,
      referred_by,
      relationship_status,
      notes
    )
  loop
    -- Duplicate detection: check existing contact_id OR normalized last-10-digit phone
    if exists (
      select 1
      from public.customers c
      where c.contact_id = v_rec.contact_id
         or right(regexp_replace(c.phone, '\D', '', 'g'), 10) = v_rec.norm_phone
    ) then
      v_skipped := v_skipped + 1;
    else
      insert into public.customers (
        user_id,
        contact_id,
        name,
        phone,
        alt_phone,
        whatsapp,
        email,
        address,
        locality,
        city,
        district,
        state,
        pincode,
        client_category,
        lead_source,
        associated_projects_notes,
        referred_by,
        relationship_status,
        notes
      ) values (
        v_owner_id,
        v_rec.contact_id,
        v_rec.name,
        v_rec.phone,
        v_rec.alt_phone,
        v_rec.whatsapp,
        v_rec.email,
        v_rec.address,
        v_rec.locality,
        v_rec.city,
        v_rec.district,
        v_rec.state,
        v_rec.pincode,
        v_rec.client_category,
        v_rec.lead_source,
        v_rec.associated_projects_notes,
        v_rec.referred_by,
        v_rec.relationship_status,
        v_rec.notes
      );
      v_inserted := v_inserted + 1;
    end if;
  end loop;

  raise notice 'Hassan CRM Client Import Complete -> Inserted: %, Skipped Duplicates: %', v_inserted, v_skipped;
end $$;

commit;

-- Verification Query (Run automatically at end of script to confirm counts)
select
  count(*) as total_customers_now,
  count(*) filter (where contact_id like 'HC-CLI-%') as master_directory_clients,
  count(*) filter (where relationship_status = 'Active') as active_clients,
  count(*) filter (where relationship_status = 'Previous Client') as previous_clients
from public.customers;
