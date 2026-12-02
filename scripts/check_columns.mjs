import { createClient } from '@supabase/supabase-js';

process.loadEnvFile('.env');
const supabase = createClient(process.env.VITE_SUPABASE_URL, process.env.VITE_SUPABASE_ANON_KEY);

async function checkColumns() {
  const { error } = await supabase
    .from('customers')
    .select('id, name, phone, email, address, notes, source_lead_id, user_id, created_at, updated_at')
    .limit(1);

  console.log('Migration 003 columns query:', error ? `Error: ${error.message}` : 'OK');

  const { error: e2 } = await supabase
    .from('customers')
    .select('contact_id, relationship_status, whatsapp, district, referred_by')
    .limit(1);

  console.log('Migration 015 columns query:', e2 ? `Missing (${e2.message})` : 'OK (Applied)');
}

checkColumns();
