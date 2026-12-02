import { supabase, isSupabaseConfigured } from '../lib/supabase'
import type { FollowUp, FollowUpInsert, FollowUpUpdate } from '../types/followUp'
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

function sanitizeFollowUpError(error: PostgrestError | { code?: string; message?: string } | null, actionContext: string): string {
  if (!error) return 'An unexpected error occurred. Please try again.'

  if (import.meta.env.DEV) {
    console.warn(`[FollowUpService Diagnostic] Action: ${actionContext}`, {
      code: error.code,
      message: error.message,
    })
  }

  switch (error.code) {
    case '23514':
      return 'The information entered does not meet validation rules. Please check the due date.'
    case '42501':
      return 'Permission denied: you are not authorized to perform this operation.'
    case 'PGRST116':
      return 'The requested follow-up could not be found.'
    default:
      return `Unable to ${actionContext}. Please check your connection and try again.`
  }
}

// -----------------------------------------------------------
// Fetch follow-ups with filter
// -----------------------------------------------------------
export async function fetchFollowUps(filters?: {
  tab?: 'all' | 'dueToday' | 'overdue' | 'upcoming' | 'completed' | 'cancelled'
  search?: string
}): Promise<ServiceResult<FollowUp[]>> {
  if (!isSupabaseConfigured || !supabase) return notConfigured<FollowUp[]>([])

  const todayStr = new Date().toISOString().split('T')[0]

  let query = supabase
    .from('follow_ups')
    .select(`
      *,
      lead:lead_id (id, name, phone),
      customer:customer_id (id, name, phone),
      project:project_id (id, name, project_code)
    `)
    .order('due_date', { ascending: true })

  if (filters?.tab === 'dueToday') {
    query = query.eq('status', 'Pending').eq('due_date', todayStr)
  } else if (filters?.tab === 'overdue') {
    query = query.eq('status', 'Pending').lt('due_date', todayStr)
  } else if (filters?.tab === 'upcoming') {
    query = query.eq('status', 'Pending').gt('due_date', todayStr)
  } else if (filters?.tab === 'completed') {
    query = query.eq('status', 'Completed')
  } else if (filters?.tab === 'cancelled') {
    query = query.eq('status', 'Cancelled')
  }

  if (filters?.search) {
    const clean = escapePostgrestSearch(filters.search)
    if (clean) {
      const s = `%${clean}%`
      query = query.or(`title.ilike.${s},notes.ilike.${s}`)
    }
  }

  const { data, error } = await query

  if (error) {
    return { data: null, error: sanitizeFollowUpError(error, 'load follow-ups') }
  }
  return { data: data as FollowUp[], error: null }
}

// -----------------------------------------------------------
// Create follow-up
// -----------------------------------------------------------
export async function createFollowUp(followUp: FollowUpInsert): Promise<ServiceResult<FollowUp>> {
  if (!isSupabaseConfigured || !supabase) return notConfigured()

  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { data: null, error: 'You must be signed in to create a follow-up.' }

  const { data, error } = await supabase
    .from('follow_ups')
    .insert({ ...followUp, user_id: user.id })
    .select(`
      *,
      lead:lead_id (id, name, phone),
      customer:customer_id (id, name, phone),
      project:project_id (id, name, project_code)
    `)
    .single()

  if (error) {
    return { data: null, error: sanitizeFollowUpError(error, 'create follow-up') }
  }
  return { data: data as FollowUp, error: null }
}

// -----------------------------------------------------------
// Update follow-up
// -----------------------------------------------------------
export async function updateFollowUp(id: string, updates: FollowUpUpdate): Promise<ServiceResult<FollowUp>> {
  if (!isSupabaseConfigured || !supabase) return notConfigured()

  const { data, error } = await supabase
    .from('follow_ups')
    .update(updates)
    .eq('id', id)
    .select(`
      *,
      lead:lead_id (id, name, phone),
      customer:customer_id (id, name, phone),
      project:project_id (id, name, project_code)
    `)
    .single()

  if (error) {
    return { data: null, error: sanitizeFollowUpError(error, 'update follow-up') }
  }
  return { data: data as FollowUp, error: null }
}

// -----------------------------------------------------------
// Delete follow-up
// -----------------------------------------------------------
export async function deleteFollowUp(id: string): Promise<ServiceResult<null>> {
  if (!isSupabaseConfigured || !supabase) return notConfigured()

  const { error } = await supabase
    .from('follow_ups')
    .delete()
    .eq('id', id)

  if (error) {
    return { data: null, error: sanitizeFollowUpError(error, 'delete follow-up') }
  }
  return { data: null, error: null }
}

// -----------------------------------------------------------
// Follow-up counts for Dashboard
// -----------------------------------------------------------
export async function fetchFollowUpCounts(): Promise<ServiceResult<{
  totalPending: number
  dueToday: number
  overdue: number
}>> {
  if (!isSupabaseConfigured || !supabase) return notConfigured({ totalPending: 0, dueToday: 0, overdue: 0 })

  const todayStr = new Date().toISOString().split('T')[0]

  const [totalPendingRes, dueTodayRes, overdueRes] = await Promise.all([
    supabase.from('follow_ups').select('id', { count: 'exact', head: true }).eq('status', 'Pending'),
    supabase.from('follow_ups').select('id', { count: 'exact', head: true }).eq('status', 'Pending').eq('due_date', todayStr),
    supabase.from('follow_ups').select('id', { count: 'exact', head: true }).eq('status', 'Pending').lt('due_date', todayStr),
  ])

  if (totalPendingRes.error || dueTodayRes.error || overdueRes.error) {
    return { data: null, error: sanitizeFollowUpError(totalPendingRes.error || dueTodayRes.error || overdueRes.error, 'count follow-ups') }
  }

  return {
    data: {
      totalPending: totalPendingRes.count ?? 0,
      dueToday: dueTodayRes.count ?? 0,
      overdue: overdueRes.count ?? 0,
    },
    error: null,
  }
}
