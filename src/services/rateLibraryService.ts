import { supabase, isSupabaseConfigured } from '../lib/supabase'
import { sanitizeServiceError } from '../lib/postgrest'
import type {
  RateLibraryItem,
  RateLibraryInsert,
  RateLibraryUpdate,
} from '../types/rateLibrary'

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

export async function fetchRateLibrary(activeOnly = true): Promise<ServiceResult<RateLibraryItem[]>> {
  if (!isSupabaseConfigured || !supabase) return notConfigured([])

  let q = supabase
    .from('rate_library')
    .select('*')
    .order('category', { ascending: true })
    .order('name', { ascending: true })

  if (activeOnly) {
    q = q.eq('is_active', true)
  }

  const { data, error } = await q
  if (error) {
    if (error.code === '42P01' || error.code === 'PGRST205') {
      return { data: [], error: 'Rate Library requires Migration 020 in Supabase SQL Editor.' }
    }
    return { data: null, error: sanitizeServiceError(error, 'load rate library', 'RateLibraryService') }
  }
  return { data: (data as RateLibraryItem[]) || [], error: null }
}

export async function createRateItem(payload: RateLibraryInsert): Promise<ServiceResult<RateLibraryItem>> {
  if (!isSupabaseConfigured || !supabase) return notConfigured()

  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { data: null, error: 'You must be signed in.' }

  const { data, error } = await supabase
    .from('rate_library')
    .insert({ ...payload, user_id: user.id })
    .select()
    .single()

  if (error) {
    return { data: null, error: sanitizeServiceError(error, 'create rate library item', 'RateLibraryService') }
  }
  return { data: data as RateLibraryItem, error: null }
}

export async function updateRateItem(
  id: string,
  updates: RateLibraryUpdate
): Promise<ServiceResult<RateLibraryItem>> {
  if (!isSupabaseConfigured || !supabase) return notConfigured()

  const { data, error } = await supabase
    .from('rate_library')
    .update(updates)
    .eq('id', id)
    .select()
    .single()

  if (error) {
    return { data: null, error: sanitizeServiceError(error, 'update rate library item', 'RateLibraryService') }
  }
  return { data: data as RateLibraryItem, error: null }
}

export async function deleteRateItem(id: string): Promise<ServiceResult<boolean>> {
  if (!isSupabaseConfigured || !supabase) return notConfigured(false)

  const { error } = await supabase.from('rate_library').delete().eq('id', id)
  if (error) {
    return { data: false, error: sanitizeServiceError(error, 'delete rate library item', 'RateLibraryService') }
  }
  return { data: true, error: null }
}
