import XLSX from 'xlsx';
import fs from 'fs';
import path from 'path';

const EXCEL_PATH =
  'C:/Users/Kamrul Hassan/.gemini/antigravity/brain/75f34a3b-6209-4f5b-879f-d09c723a855d/.user_uploaded/media_1793438258152_24080406.xlsx';
const OUTPUT_SQL_PATH = path.join('supabase', 'imports', 'import_clients_hc_cli_001_056.sql');

function cleanVal(val) {
  if (val === null || val === undefined) return null;
  const s = String(val).trim();
  if (!s || s.toLowerCase() === 'not available' || s === '-' || s === 'N/A') return null;
  return s;
}

function normalizePhone10(val) {
  const cleaned = cleanVal(val);
  if (!cleaned) return null;
  const digits = cleaned.replace(/\D/g, '');
  if (digits.length >= 10) return digits.slice(-10);
  return digits || null;
}

function formatIndianPhone(val) {
  const digits = normalizePhone10(val);
  if (!digits) return null;
  if (digits.length === 10) {
    return `+91 ${digits.slice(0, 5)} ${digits.slice(5)}`;
  }
  return cleanVal(val);
}

function sqlLiteral(val) {
  if (val === null || val === undefined) return 'NULL';
  return `'${String(val).replace(/'/g, "''")}'`;
}

// Read workbook (Read-only, never modifies original Excel file)
const workbook = XLSX.readFile(EXCEL_PATH);
const sheet = workbook.Sheets['CLIENTS'];
if (!sheet) {
  console.error('Error: Worksheet CLIENTS not found.');
  process.exit(1);
}

const rawRows = XLSX.utils.sheet_to_json(sheet, { header: 1, defval: null });
const headers = rawRows[1];
const dataRows = rawRows.slice(2).filter((row) => row && cleanVal(row[0]));

if (dataRows.length !== 56) {
  console.error(`Expected 56 records in CLIENTS sheet, found ${dataRows.length}`);
  process.exit(1);
}

const seenNormPhones = new Set();
const seenContactIds = new Set();
const clientRecords = [];

for (const row of dataRows) {
  const rec = {};
  headers.forEach((h, i) => {
    rec[h] = row[i];
  });

  const contactId = cleanVal(rec['Contact ID']);
  const name = cleanVal(rec['Full Name']);
  const primaryPhone = formatIndianPhone(rec['Primary Phone']);
  const normPhone = normalizePhone10(rec['Primary Phone']);

  if (!contactId || !name || !primaryPhone || !normPhone) {
    console.error('Invalid mandatory record:', rec);
    process.exit(1);
  }
  if (seenContactIds.has(contactId)) {
    console.error('Duplicate Contact ID in source:', contactId);
    process.exit(1);
  }
  if (seenNormPhones.has(normPhone)) {
    console.error('Duplicate normalized phone in source:', normPhone, contactId);
    process.exit(1);
  }
  seenContactIds.add(contactId);
  seenNormPhones.add(normPhone);

  const altPhone = formatIndianPhone(rec['Alt Phone']);
  const whatsapp = formatIndianPhone(rec['WhatsApp']);
  const email = cleanVal(rec['Email']);
  const locality = cleanVal(rec['Locality']);
  const city = cleanVal(rec['Town/City']);
  const district = cleanVal(rec['District']);
  const state = cleanVal(rec['State']) || 'Assam';
  const pincode = cleanVal(rec['PIN Code']);

  // Build concise human-readable address for existing CRM cards
  const addressParts = [locality, city, district && district !== city ? `${district} Dist.` : null, state]
    .filter(Boolean);
  let address = addressParts.length > 0 ? addressParts.join(', ') : null;
  if (address && pincode) {
    address = `${address} - ${pincode}`;
  }

  const clientCategory = cleanVal(rec['Secondary Category']) || 'Residential Construction';
  const leadSource = cleanVal(rec['Lead Source']) || 'Phone Contacts / Direct Relationship';
  const associatedProjects = cleanVal(rec['Associated Projects']);
  const referredBy = cleanVal(rec['Referred By']);

  const rawRelStatus = cleanVal(rec['Relationship Status']);
  const relationshipStatus = rawRelStatus === 'Previous Client' ? 'Previous Client' : 'Active';

  const businessNotes = cleanVal(rec['Business Notes']);
  const savedPhoneName = cleanVal(rec['Saved Phone Name']);
  let notes = businessNotes;
  if (!notes && savedPhoneName) {
    notes = `Saved as '${savedPhoneName}'.`;
  }

  clientRecords.push({
    contactId,
    name,
    phone: primaryPhone,
    normPhone,
    altPhone,
    whatsapp,
    email,
    address,
    locality,
    city,
    district,
    state,
    pincode,
    clientCategory,
    leadSource,
    associatedProjects,
    referredBy,
    relationshipStatus,
    notes,
  });
}

// Generate atomic idempotent SQL script
const migrationSql = fs.readFileSync(
  path.join('supabase', 'migrations', '015_customer_contact_directory_fields.sql'),
  'utf8'
);

const valueRows = clientRecords
  .map(
    (c) =>
      `    (${sqlLiteral(c.contactId)}, ${sqlLiteral(c.name)}, ${sqlLiteral(c.phone)}, ${sqlLiteral(
        c.normPhone
      )}, ${sqlLiteral(c.altPhone)}, ${sqlLiteral(c.whatsapp)}, ${sqlLiteral(c.email)}, ${sqlLiteral(
        c.address
      )}, ${sqlLiteral(c.locality)}, ${sqlLiteral(c.city)}, ${sqlLiteral(c.district)}, ${sqlLiteral(
        c.state
      )}, ${sqlLiteral(c.pincode)}, ${sqlLiteral(c.clientCategory)}, ${sqlLiteral(c.leadSource)}, ${sqlLiteral(
        c.associatedProjects
      )}, ${sqlLiteral(c.referredBy)}, ${sqlLiteral(c.relationshipStatus)}, ${sqlLiteral(c.notes)})`
  )
  .join(',\n');

const sqlOutput = `-- ============================================================================
-- Hassan CRM — Migration 015 + Idempotent Import of 56 Clients (CLIENTS Sheet)
-- Source: HASSAN_CONSTRUCTION_MASTER_CONTACT_DATABASE.xlsx (Worksheet: CLIENTS)
-- Records: HC-CLI-001 through HC-CLI-056 (15 Active, 41 Previous Client)
-- Safe to rerun: Checks both contact_id and normalized 10-digit phone numbers.
-- Cost/Storage: Runs natively in Supabase Free Tier SQL Editor ($0 extra cost).
-- ============================================================================

begin;

${migrationSql.trim()}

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
${valueRows}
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
         or right(regexp_replace(c.phone, '\\D', '', 'g'), 10) = v_rec.norm_phone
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
`;

fs.mkdirSync(path.dirname(OUTPUT_SQL_PATH), { recursive: true });
fs.writeFileSync(OUTPUT_SQL_PATH, sqlOutput, 'utf8');

console.log(`Generated ${OUTPUT_SQL_PATH} successfully.`);
console.log(`Total records encoded: ${clientRecords.length}`);
console.log(`Active: ${clientRecords.filter((c) => c.relationshipStatus === 'Active').length}`);
console.log(`Previous Client: ${clientRecords.filter((c) => c.relationshipStatus === 'Previous Client').length}`);
console.log(`With Email: ${clientRecords.filter((c) => c.email).length}`);
console.log(`With Locality: ${clientRecords.filter((c) => c.locality).length}`);
console.log(`With Associated Projects: ${clientRecords.filter((c) => c.associatedProjects).length}`);
console.log(`With Referred By: ${clientRecords.filter((c) => c.referredBy).length}`);
