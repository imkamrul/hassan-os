import { supabase, isSupabaseConfigured } from '../lib/supabase'
import { sanitizeServiceError } from '../lib/postgrest'
import type {
  PropertyInsert,
  PropertyRecord,
  PublicContractor,
  PublicProperty,
} from '../types/property'

export interface ServiceResult<T> {
  data: T | null
  error: string | null
}

function notConfigured<T>(fallback: T | null = null): ServiceResult<T> {
  return {
    data: fallback,
    error: 'Supabase is not configured. Add credentials to .env and restart.',
  }
}

export async function fetchPublicProperties(): Promise<ServiceResult<PublicProperty[]>> {
  if (!isSupabaseConfigured || !supabase) return notConfigured([])

  const { data, error } = await supabase
    .from('public_properties')
    .select('*')
    .order('created_at', { ascending: false })

  if (error) {
    if (error.code === '42P01' || error.code === 'PGRST205') {
      return {
        data: [],
        error: 'Marketplace listings require Migration 023 in Supabase SQL Editor.',
      }
    }
    return {
      data: null,
      error: sanitizeServiceError(error, 'load public properties', 'MarketplaceService'),
    }
  }
  return { data: (data as PublicProperty[]) || [], error: null }
}

export async function fetchPublicContractors(): Promise<ServiceResult<PublicContractor[]>> {
  if (!isSupabaseConfigured || !supabase) return notConfigured([])

  const { data, error } = await supabase
    .from('public_contractors')
    .select('*')
    .order('rating', { ascending: false })

  if (error) {
    if (error.code === '42P01' || error.code === 'PGRST205') {
      return { data: [], error: null }
    }
    return {
      data: null,
      error: sanitizeServiceError(error, 'load public contractors', 'MarketplaceService'),
    }
  }
  return { data: (data as PublicContractor[]) || [], error: null }
}

export interface PublicLeadSubmission {
  lead_type:
    | 'buy_property'
    | 'rent_property'
    | 'sell_property'
    | 'find_contractor'
    | 'construction_project'
  name: string
  phone: string
  email?: string | null
  district?: string | null
  locality?: string | null
  property_id?: string | null
  service_or_trade: string
  area_details?: string | null
  budget_or_asking_inr?: number | null
  message?: string | null
  referred_by_agent_id?: string | null
  referral_code_used?: string | null
}

export async function submitPublicMarketplaceLead(
  payload: PublicLeadSubmission
): Promise<ServiceResult<boolean>> {
  if (!isSupabaseConfigured || !supabase) return notConfigured(false)

  const cleanName = payload.name.trim()
  const cleanPhoneDigits = payload.phone.replace(/\D/g, '')
  if (cleanName.length < 2) {
    return { data: false, error: 'Please enter your full name (at least 2 characters).' }
  }
  if (cleanPhoneDigits.length < 10) {
    return { data: false, error: 'Please enter a valid 10-digit mobile number.' }
  }

  const { error } = await supabase.from('leads').insert({
    name: cleanName,
    phone: payload.phone.trim(),
    email: payload.email?.trim() || null,
    address: [payload.locality, payload.district].filter(Boolean).join(', ') || null,
    service_required: payload.service_or_trade,
    services_required: [payload.service_or_trade],
    service_or_trade: payload.service_or_trade,
    lead_source: 'Website',
    lead_type: payload.lead_type,
    property_id: payload.property_id || null,
    district: payload.district || null,
    locality: payload.locality || null,
    area_details: payload.area_details?.trim() || null,
    budget_max: payload.budget_or_asking_inr || null,
    notes: payload.message?.trim() || null,
    status: 'New Enquiry',
    referred_by_agent_id: payload.referred_by_agent_id || null,
    referral_code_used: payload.referral_code_used || null,
  })

  if (error) {
    return {
      data: false,
      error: sanitizeServiceError(error, 'submit your enquiry', 'MarketplaceService'),
    }
  }
  return { data: true, error: null }
}

// ----------------------------------------------------------------------------
// Internal Staff Properties Management
// ----------------------------------------------------------------------------

export async function fetchAllPropertiesAdmin(): Promise<ServiceResult<PropertyRecord[]>> {
  if (!isSupabaseConfigured || !supabase) return notConfigured([])

  const { data, error } = await supabase
    .from('properties')
    .select('*')
    .order('created_at', { ascending: false })

  if (error) {
    if (error.code === '42P01' || error.code === 'PGRST205') {
      return { data: [], error: 'Properties table requires Migration 023 in Supabase SQL Editor.' }
    }
    return { data: null, error: sanitizeServiceError(error, 'load properties', 'MarketplaceService') }
  }
  return { data: (data as PropertyRecord[]) || [], error: null }
}

export async function createPropertyAdmin(
  payload: PropertyInsert
): Promise<ServiceResult<PropertyRecord>> {
  if (!isSupabaseConfigured || !supabase) return notConfigured()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { data: null, error: 'You must be signed in.' }

  const { data, error } = await supabase
    .from('properties')
    .insert({ ...payload, created_by: user.id })
    .select()
    .single()

  if (error) {
    return { data: null, error: sanitizeServiceError(error, 'create property listing', 'MarketplaceService') }
  }
  return { data: data as PropertyRecord, error: null }
}

export async function updatePropertyAdmin(
  id: string,
  updates: Partial<PropertyInsert>
): Promise<ServiceResult<PropertyRecord>> {
  if (!isSupabaseConfigured || !supabase) return notConfigured()

  const { data, error } = await supabase
    .from('properties')
    .update(updates)
    .eq('id', id)
    .select()
    .single()

  if (error) {
    return { data: null, error: sanitizeServiceError(error, 'update property listing', 'MarketplaceService') }
  }
  return { data: data as PropertyRecord, error: null }
}

export async function deletePropertyAdmin(id: string): Promise<ServiceResult<boolean>> {
  if (!isSupabaseConfigured || !supabase) return notConfigured(false)
  const { error } = await supabase.from('properties').delete().eq('id', id)
  if (error) {
    return { data: false, error: sanitizeServiceError(error, 'delete property listing', 'MarketplaceService') }
  }
  return { data: true, error: null }
}

export function generatePropertyListingCode(count = 0): string {
  const num = String(Math.max(1, count + 1)).padStart(3, '0')
  return `HRE-ASM-${num}`
}
