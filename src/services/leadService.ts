import { supabase, isSupabaseConfigured } from '../lib/supabase'
import type { Lead, LeadInsert, LeadUpdate } from '../types/lead'

/** Standard result wrapper for all service calls */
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

// -----------------------------------------------------------
// Fetch all leads (with optional search & status filter)
// -----------------------------------------------------------
export async function fetchLeads(filters?: {
  search?: string
  status?: string
}): Promise<ServiceResult<Lead[]>> {
  if (!isSupabaseConfigured || !supabase) return notConfigured<Lead[]>([])

  let query = supabase
    .from('leads')
    .select('*')
    .order('created_at', { ascending: false })

  if (filters?.status && filters.status !== 'All') {
    query = query.eq('status', filters.status)
  }

  if (filters?.search) {
    const s = `%${filters.search}%`
    query = query.or(`name.ilike.${s},phone.ilike.${s},email.ilike.${s},address.ilike.${s}`)
  }

  const { data, error } = await query

  if (error) return { data: null, error: error.message }
  return { data: data as Lead[], error: null }
}

// -----------------------------------------------------------
// Fetch a single lead by ID
// -----------------------------------------------------------
export async function fetchLeadById(id: string): Promise<ServiceResult<Lead>> {
  if (!isSupabaseConfigured || !supabase) return notConfigured()

  const { data, error } = await supabase
    .from('leads')
    .select('*')
    .eq('id', id)
    .single()

  if (error) return { data: null, error: error.message }
  return { data: data as Lead, error: null }
}

// -----------------------------------------------------------
// Create a new lead
// -----------------------------------------------------------
export async function createLead(lead: LeadInsert): Promise<ServiceResult<Lead>> {
  if (!isSupabaseConfigured || !supabase) return notConfigured()

  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { data: null, error: 'You must be signed in to create a lead.' }

  const { data, error } = await supabase
    .from('leads')
    .insert({ ...lead, user_id: user.id })
    .select()
    .single()

  if (error) {
    if (error.code === '23505') {
      return { data: null, error: 'A lead with this information already exists.' }
    }
    return { data: null, error: error.message }
  }
  return { data: data as Lead, error: null }
}

// -----------------------------------------------------------
// Update an existing lead
// -----------------------------------------------------------
export async function updateLead(id: string, updates: LeadUpdate): Promise<ServiceResult<Lead>> {
  if (!isSupabaseConfigured || !supabase) return notConfigured()

  const { data, error } = await supabase
    .from('leads')
    .update(updates)
    .eq('id', id)
    .select()
    .single()

  if (error) return { data: null, error: error.message }
  return { data: data as Lead, error: null }
}

// -----------------------------------------------------------
// Delete a lead
// -----------------------------------------------------------
export async function deleteLead(id: string): Promise<ServiceResult<null>> {
  if (!isSupabaseConfigured || !supabase) return notConfigured()

  const { error } = await supabase
    .from('leads')
    .delete()
    .eq('id', id)

  if (error) return { data: null, error: error.message }
  return { data: null, error: null }
}

// -----------------------------------------------------------
// Dashboard stats
// -----------------------------------------------------------
export interface DashboardStats {
  totalLeads: number
  pendingFollowUps: number
  wonLeads: number
  lostLeads: number
}

export async function fetchDashboardStats(): Promise<ServiceResult<DashboardStats>> {
  if (!isSupabaseConfigured || !supabase) return notConfigured()

  const [totalRes, followUpRes, wonRes, lostRes] = await Promise.all([
    supabase.from('leads').select('id', { count: 'exact', head: true }),
    supabase
      .from('leads')
      .select('id', { count: 'exact', head: true })
      .not('follow_up_date', 'is', null)
      .lte('follow_up_date', new Date().toISOString().split('T')[0])
      .not('status', 'in', '("Won","Lost")'),
    supabase
      .from('leads')
      .select('id', { count: 'exact', head: true })
      .eq('status', 'Won'),
    supabase
      .from('leads')
      .select('id', { count: 'exact', head: true })
      .eq('status', 'Lost'),
  ])

  const err = totalRes.error || followUpRes.error || wonRes.error || lostRes.error
  if (err) return { data: null, error: err.message }

  return {
    data: {
      totalLeads: totalRes.count ?? 0,
      pendingFollowUps: followUpRes.count ?? 0,
      wonLeads: wonRes.count ?? 0,
      lostLeads: lostRes.count ?? 0,
    },
    error: null,
  }
}

// -----------------------------------------------------------
// Upcoming follow-ups for dashboard
// -----------------------------------------------------------
export async function fetchUpcomingFollowUps(): Promise<ServiceResult<Lead[]>> {
  if (!isSupabaseConfigured || !supabase) return notConfigured<Lead[]>([])

  const { data, error } = await supabase
    .from('leads')
    .select('*')
    .not('follow_up_date', 'is', null)
    .not('status', 'in', '("Won","Lost")')
    .order('follow_up_date', { ascending: true })
    .limit(10)

  if (error) return { data: null, error: error.message }
  return { data: data as Lead[], error: null }
}
