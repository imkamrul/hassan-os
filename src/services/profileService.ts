import { supabase, isSupabaseConfigured } from '../lib/supabase'
import { normalizeRole, type Profile, type CompanyRole, type MembershipStatus } from '../types/profile'
import { sanitizeServiceError } from '../lib/postgrest'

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

function normalizeProfileRecord(row: Profile): Profile {
  return {
    ...row,
    role: normalizeRole(row.role) ?? 'employee',
  }
}

/**
 * Fetch the authenticated user's profile
 */
export async function fetchMyProfile(): Promise<ServiceResult<Profile>> {
  if (!isSupabaseConfigured || !supabase) return notConfigured()

  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { data: null, error: 'User not authenticated' }

  const { data, error } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', user.id)
    .maybeSingle()

  if (error) {
    return { data: null, error: sanitizeServiceError(error, 'load profile', 'ProfileService') }
  }

  return { data: data ? normalizeProfileRecord(data as Profile) : null, error: null }
}

/**
 * Fetch all team member profiles (Super Admin or Operations Manager)
 */
export async function fetchAllProfiles(): Promise<ServiceResult<Profile[]>> {
  if (!isSupabaseConfigured || !supabase) return notConfigured([])

  const { data, error } = await supabase
    .from('profiles')
    .select('*')
    .order('created_at', { ascending: true })

  if (error) {
    return { data: null, error: sanitizeServiceError(error, 'load team profiles', 'ProfileService') }
  }

  const normalized = ((data as Profile[]) || []).map(normalizeProfileRecord)
  return { data: normalized, error: null }
}

/**
 * Fetch active internal staff directory (safe for lead/task assignment selectors)
 */
export async function fetchActiveStaffDirectory(): Promise<ServiceResult<Profile[]>> {
  if (!isSupabaseConfigured || !supabase) return notConfigured([])

  const { data, error } = await supabase
    .from('profiles')
    .select('id, full_name, email, role, status, designation')
    .eq('status', 'active')
    .order('full_name', { ascending: true })

  if (error) {
    return { data: null, error: sanitizeServiceError(error, 'load active staff', 'ProfileService') }
  }

  const normalized = ((data as Profile[]) || [])
    .map(normalizeProfileRecord)
    .filter((p) => p.role !== 'contractor' && p.role !== 'client')
  return { data: normalized, error: null }
}

/**
 * Update a profile's role, status, or designation (Super Admin only via RLS)
 */
export async function updateStaffProfile(
  id: string,
  updates: {
    role?: CompanyRole
    status?: MembershipStatus
    designation?: string
    notes?: string
  }
): Promise<ServiceResult<Profile>> {
  if (!isSupabaseConfigured || !supabase) return notConfigured()

  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { data: null, error: 'User not authenticated' }

  const payload: Record<string, unknown> = { ...updates }
  if (updates.status === 'active') {
    payload.approved_by = user.id
    payload.approved_at = new Date().toISOString()
  }

  const { data, error } = await supabase
    .from('profiles')
    .update(payload)
    .eq('id', id)
    .select()
    .single()

  if (error) {
    return { data: null, error: sanitizeServiceError(error, 'update staff profile', 'ProfileService') }
  }

  return { data: normalizeProfileRecord(data as Profile), error: null }
}

/**
 * Remove/delete a staff profile (Super Admin only via RLS)
 */
export async function deleteStaffProfile(id: string): Promise<ServiceResult<boolean>> {
  if (!isSupabaseConfigured || !supabase) return notConfigured(false)

  const { error } = await supabase
    .from('profiles')
    .delete()
    .eq('id', id)

  if (error) {
    return { data: false, error: sanitizeServiceError(error, 'remove staff account', 'ProfileService') }
  }

  return { data: true, error: null }
}
