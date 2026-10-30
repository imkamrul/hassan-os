import { supabase, isSupabaseConfigured } from '../lib/supabase'
import type { Profile, CompanyRole, MembershipStatus } from '../types/profile'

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
    return { data: null, error: error.message }
  }

  return { data: data as Profile, error: null }
}

/**
 * Fetch all team member profiles (Master Admin or active staff)
 */
export async function fetchAllProfiles(): Promise<ServiceResult<Profile[]>> {
  if (!isSupabaseConfigured || !supabase) return notConfigured([])

  const { data, error } = await supabase
    .from('profiles')
    .select('*')
    .order('created_at', { ascending: true })

  if (error) {
    return { data: null, error: error.message }
  }

  return { data: (data as Profile[]) || [], error: null }
}

/**
 * Update a profile's role, status, or designation (Master Admin only)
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
    return { data: null, error: error.message }
  }

  return { data: data as Profile, error: null }
}

/**
 * Remove/delete a staff profile (Master Admin only)
 */
export async function deleteStaffProfile(id: string): Promise<ServiceResult<boolean>> {
  if (!isSupabaseConfigured || !supabase) return notConfigured(false)

  const { error } = await supabase
    .from('profiles')
    .delete()
    .eq('id', id)

  if (error) {
    return { data: false, error: error.message }
  }

  return { data: true, error: null }
}
