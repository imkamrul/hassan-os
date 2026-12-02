import { supabase, isSupabaseConfigured } from '../lib/supabase'
import type { Customer, CustomerInsert, CustomerUpdate } from '../types/customer'
import type { PostgrestError } from '@supabase/supabase-js'
import { escapePostgrestSearch } from '../lib/postgrest'

export interface ServiceResult<T> {
  data: T | null
  error: string | null
}

function notConfigured<T>(fallback: T | null = null): ServiceResult<T> {
  return {
    data: fallback,
    error: 'Supabase is not configured. Add your credentials to the .env file and restart the app.',
  }
}

function sanitizeCustomerError(error: PostgrestError | { code?: string; message?: string } | null, actionContext: string): string {
  if (!error) return 'An unexpected error occurred. Please try again.'

  if (import.meta.env.DEV) {
    console.warn(`[CustomerService Diagnostic] Action: ${actionContext}`, {
      code: error.code,
      message: error.message,
    })
  }

  switch (error.code) {
    case '23505':
      return 'A customer with these details already exists.'
    case '23514':
      return 'The information entered does not meet validation rules. Please review the customer fields.'
    case '23503':
      return 'Unable to link record: referenced account or lead was not found.'
    case '42501':
      return 'Permission denied: you are not authorized to perform this operation.'
    case 'PGRST116':
      return 'The requested customer record could not be found.'
    default:
      return `Unable to ${actionContext}. Please check your connection and try again.`
  }
}

// -----------------------------------------------------------
// Fetch all customers (with optional search)
// -----------------------------------------------------------
export async function fetchCustomers(filters?: { search?: string }): Promise<ServiceResult<Customer[]>> {
  if (!isSupabaseConfigured || !supabase) return notConfigured<Customer[]>([])

  let query = supabase
    .from('customers')
    .select('*')
    .order('created_at', { ascending: false })

  if (filters?.search) {
    const clean = escapePostgrestSearch(filters.search)
    if (clean) {
      const s = `%${clean}%`
      query = query.or(`name.ilike.${s},phone.ilike.${s},email.ilike.${s},address.ilike.${s}`)
    }
  }

  const { data, error } = await query

  if (error) {
    return { data: null, error: sanitizeCustomerError(error, 'load customers') }
  }
  return { data: data as Customer[], error: null }
}

// -----------------------------------------------------------
// Fetch single customer by ID
// -----------------------------------------------------------
export async function fetchCustomerById(id: string): Promise<ServiceResult<Customer>> {
  if (!isSupabaseConfigured || !supabase) return notConfigured()

  const { data, error } = await supabase
    .from('customers')
    .select('*')
    .eq('id', id)
    .single()

  if (error) {
    return { data: null, error: sanitizeCustomerError(error, 'load customer details') }
  }
  return { data: data as Customer, error: null }
}

// -----------------------------------------------------------
// Check for existing customer by phone number (Duplicate check)
// -----------------------------------------------------------
export async function checkCustomerPhoneExists(phone: string, excludeId?: string): Promise<Customer | null> {
  if (!isSupabaseConfigured || !supabase) return null

  const cleanPhone = phone.trim()
  if (!cleanPhone) return null

  let query = supabase
    .from('customers')
    .select('id, name, phone')
    .eq('phone', cleanPhone)

  if (excludeId) {
    query = query.neq('id', excludeId)
  }

  const { data } = await query.limit(1)
  if (data && data.length > 0) {
    return data[0] as Customer
  }
  return null
}

// -----------------------------------------------------------
// Check if lead was already converted to customer
// -----------------------------------------------------------
export async function getCustomerBySourceLeadId(leadId: string): Promise<Customer | null> {
  if (!isSupabaseConfigured || !supabase) return null

  const { data } = await supabase
    .from('customers')
    .select('id, name, phone, created_at')
    .eq('source_lead_id', leadId)
    .limit(1)

  if (data && data.length > 0) {
    return data[0] as Customer
  }
  return null
}

// -----------------------------------------------------------
// Create a new customer
// -----------------------------------------------------------
export async function createCustomer(customer: CustomerInsert): Promise<ServiceResult<Customer>> {
  if (!isSupabaseConfigured || !supabase) return notConfigured()

  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { data: null, error: 'You must be signed in to create a customer.' }

  const { data, error } = await supabase
    .from('customers')
    .insert({ ...customer, user_id: user.id })
    .select()
    .single()

  if (error) {
    return { data: null, error: sanitizeCustomerError(error, 'create customer') }
  }
  return { data: data as Customer, error: null }
}

// -----------------------------------------------------------
// Update an existing customer
// -----------------------------------------------------------
export async function updateCustomer(id: string, updates: CustomerUpdate): Promise<ServiceResult<Customer>> {
  if (!isSupabaseConfigured || !supabase) return notConfigured()

  const { data, error } = await supabase
    .from('customers')
    .update(updates)
    .eq('id', id)
    .select()
    .single()

  if (error) {
    return { data: null, error: sanitizeCustomerError(error, 'update customer') }
  }
  return { data: data as Customer, error: null }
}

// -----------------------------------------------------------
// Delete customer
// -----------------------------------------------------------
export async function deleteCustomer(id: string): Promise<ServiceResult<null>> {
  if (!isSupabaseConfigured || !supabase) return notConfigured()

  const { error } = await supabase
    .from('customers')
    .delete()
    .eq('id', id)

  if (error) {
    return { data: null, error: sanitizeCustomerError(error, 'delete customer') }
  }
  return { data: null, error: null }
}

// -----------------------------------------------------------
// Convert Lead to Customer (Transactional Integrity in Frontend)
// -----------------------------------------------------------
export async function convertLeadToCustomer(lead: {
  id: string
  name: string
  phone: string
  email: string | null
  address: string | null
  notes: string | null
}): Promise<ServiceResult<Customer>> {
  if (!isSupabaseConfigured || !supabase) return notConfigured()

  // 1. Double-check if customer already created from this lead
  const existing = await getCustomerBySourceLeadId(lead.id)
  if (existing) {
    return {
      data: existing,
      error: 'This lead has already been converted to a customer.',
    }
  }

  // 2. Insert customer with source_lead_id link
  const insertRes = await createCustomer({
    name: lead.name,
    phone: lead.phone,
    email: lead.email,
    address: lead.address,
    notes: lead.notes ? `Converted from Lead (${lead.id.slice(0, 8)}).\n${lead.notes}` : `Converted from Lead (${lead.id.slice(0, 8)}).`,
    source_lead_id: lead.id,
  })

  if (insertRes.error || !insertRes.data) {
    return insertRes
  }

  // 3. Update source lead status to 'Won' according to existing pipeline rules
  const { error: leadUpdateError } = await supabase
    .from('leads')
    .update({ status: 'Won' })
    .eq('id', lead.id)

  if (leadUpdateError) {
    if (import.meta.env.DEV) {
      console.warn('[convertLeadToCustomer] Customer created but lead status update encountered an issue:', leadUpdateError)
    }
  }

  return insertRes
}

// -----------------------------------------------------------
// Fetch total customer count for dashboard
// -----------------------------------------------------------
export async function fetchCustomerCount(): Promise<ServiceResult<number>> {
  if (!isSupabaseConfigured || !supabase) return notConfigured(0)

  const { count, error } = await supabase
    .from('customers')
    .select('id', { count: 'exact', head: true })

  if (error) {
    return { data: null, error: sanitizeCustomerError(error, 'count customers') }
  }
  return { data: count ?? 0, error: null }
}
