import { supabase, isSupabaseConfigured } from '../lib/supabase'
import type { Project, ProjectInsert, ProjectUpdate } from '../types/project'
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

function sanitizeProjectError(error: PostgrestError | { code?: string; message?: string } | null, actionContext: string): string {
  if (!error) return 'An unexpected error occurred. Please try again.'

  if (import.meta.env.DEV) {
    console.warn(`[ProjectService Diagnostic] Action: ${actionContext}`, {
      code: error.code,
      message: error.message,
    })
  }

  switch (error.code) {
    case '23505':
      return 'A project with this project code already exists.'
    case '23514':
      return 'The information entered does not meet validation rules. Check dates and values.'
    case '23503':
      return 'Referenced customer was not found or cannot be modified.'
    case '42501':
      return 'Permission denied: you are not authorized to perform this operation.'
    case 'PGRST116':
      return 'The requested project could not be found.'
    default:
      return `Unable to ${actionContext}. Please check your connection and try again.`
  }
}

// -----------------------------------------------------------
// Fetch projects (with optional search, status filter, customer filter)
// -----------------------------------------------------------
export async function fetchProjects(filters?: {
  search?: string
  status?: string
  customerId?: string
}): Promise<ServiceResult<Project[]>> {
  if (!isSupabaseConfigured || !supabase) return notConfigured<Project[]>([])

  let query = supabase
    .from('projects')
    .select(`
      *,
      customer:customer_id (id, name, phone)
    `)
    .order('created_at', { ascending: false })

  if (filters?.status && filters.status !== 'All') {
    query = query.eq('status', filters.status)
  }

  if (filters?.customerId) {
    query = query.eq('customer_id', filters.customerId)
  }

  if (filters?.search) {
    const clean = escapePostgrestSearch(filters.search)
    if (clean) {
      const s = `%${clean}%`
      query = query.or(`name.ilike.${s},project_code.ilike.${s},site_address.ilike.${s}`)
    }
  }

  const { data, error } = await query

  if (error) {
    return { data: null, error: sanitizeProjectError(error, 'load projects') }
  }
  return { data: data as Project[], error: null }
}

// -----------------------------------------------------------
// Fetch single project by ID
// -----------------------------------------------------------
export async function fetchProjectById(id: string): Promise<ServiceResult<Project>> {
  if (!isSupabaseConfigured || !supabase) return notConfigured()

  const { data, error } = await supabase
    .from('projects')
    .select(`
      *,
      customer:customer_id (id, name, phone)
    `)
    .eq('id', id)
    .single()

  if (error) {
    return { data: null, error: sanitizeProjectError(error, 'load project details') }
  }
  return { data: data as Project, error: null }
}

// -----------------------------------------------------------
// Create project
// -----------------------------------------------------------
export async function createProject(project: ProjectInsert): Promise<ServiceResult<Project>> {
  if (!isSupabaseConfigured || !supabase) return notConfigured()

  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { data: null, error: 'You must be signed in to create a project.' }

  const { data, error } = await supabase
    .from('projects')
    .insert({ ...project, user_id: user.id })
    .select(`
      *,
      customer:customer_id (id, name, phone)
    `)
    .single()

  if (error) {
    return { data: null, error: sanitizeProjectError(error, 'create project') }
  }
  return { data: data as Project, error: null }
}

// -----------------------------------------------------------
// Update project
// -----------------------------------------------------------
export async function updateProject(id: string, updates: ProjectUpdate): Promise<ServiceResult<Project>> {
  if (!isSupabaseConfigured || !supabase) return notConfigured()

  const { data, error } = await supabase
    .from('projects')
    .update(updates)
    .eq('id', id)
    .select(`
      *,
      customer:customer_id (id, name, phone)
    `)
    .single()

  if (error) {
    return { data: null, error: sanitizeProjectError(error, 'update project') }
  }
  return { data: data as Project, error: null }
}

// -----------------------------------------------------------
// Delete project
// -----------------------------------------------------------
export async function deleteProject(id: string): Promise<ServiceResult<null>> {
  if (!isSupabaseConfigured || !supabase) return notConfigured()

  const { error } = await supabase
    .from('projects')
    .delete()
    .eq('id', id)

  if (error) {
    return { data: null, error: sanitizeProjectError(error, 'delete project') }
  }
  return { data: null, error: null }
}

// -----------------------------------------------------------
// Project counts (Running / Active projects count for dashboard)
// -----------------------------------------------------------
export async function fetchProjectCount(): Promise<ServiceResult<{ total: number; active: number }>> {
  if (!isSupabaseConfigured || !supabase) return notConfigured({ total: 0, active: 0 })

  const [totalRes, activeRes] = await Promise.all([
    supabase.from('projects').select('id', { count: 'exact', head: true }),
    supabase.from('projects').select('id', { count: 'exact', head: true }).in('status', ['Planning', 'Quotation', 'Approved', 'In Progress']),
  ])

  if (totalRes.error || activeRes.error) {
    return { data: null, error: sanitizeProjectError(totalRes.error || activeRes.error, 'count projects') }
  }

  return {
    data: {
      total: totalRes.count ?? 0,
      active: activeRes.count ?? 0,
    },
    error: null,
  }
}
