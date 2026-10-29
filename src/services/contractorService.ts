import { supabase, isSupabaseConfigured } from '../lib/supabase'
import type {
  Contractor,
  ContractorInsert,
  ContractorUpdate,
  ProjectContractor,
  ProjectContractorInsert,
  ProjectContractorUpdate,
} from '../types/contractor'
import type { PostgrestError } from '@supabase/supabase-js'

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

function sanitizeContractorError(error: PostgrestError | { code?: string; message?: string } | null, actionContext: string): string {
  if (!error) return 'An unexpected error occurred. Please try again.'

  if (import.meta.env.DEV) {
    console.warn(`[ContractorService Diagnostic] Action: ${actionContext}`, {
      code: error.code,
      message: error.message,
    })
  }

  switch (error.code) {
    case '23505':
      return 'This contractor is already actively assigned to this project.'
    case '23514':
      return 'Validation rule failed. Please check the dates, rates, and contact numbers.'
    case '23503':
      return 'Referenced contractor or project was not found.'
    case '42501':
      return 'Permission denied: you are not authorized to perform this operation.'
    case 'PGRST116':
      return 'The requested contractor or assignment could not be found.'
    default:
      return `Unable to ${actionContext}. Please check your connection and try again.`
  }
}

// -----------------------------------------------------------
// Contractors Directory CRUD
// -----------------------------------------------------------
export async function fetchContractors(filters?: {
  search?: string
  trade?: string
  district?: string
  isActive?: boolean
}): Promise<ServiceResult<Contractor[]>> {
  if (!isSupabaseConfigured || !supabase) return notConfigured<Contractor[]>([])

  let query = supabase
    .from('contractors')
    .select('*')
    .order('name', { ascending: true })

  if (filters?.trade && filters.trade !== 'All') {
    query = query.eq('trade', filters.trade)
  }

  if (filters?.district && filters.district !== 'All') {
    query = query.ilike('service_area', `%${filters.district}%`)
  }

  if (filters?.isActive !== undefined) {
    query = query.eq('is_active', filters.isActive)
  }

  if (filters?.search) {
    const s = `%${filters.search}%`
    query = query.or(`name.ilike.${s},trade.ilike.${s},phone.ilike.${s},service_area.ilike.${s}`)
  }

  const { data, error } = await query

  if (error) {
    return { data: null, error: sanitizeContractorError(error, 'load contractors') }
  }
  return { data: data as Contractor[], error: null }
}

export async function fetchContractorById(id: string): Promise<ServiceResult<Contractor>> {
  if (!isSupabaseConfigured || !supabase) return notConfigured()

  const { data, error } = await supabase
    .from('contractors')
    .select('*')
    .eq('id', id)
    .single()

  if (error) {
    return { data: null, error: sanitizeContractorError(error, 'load contractor profile') }
  }
  return { data: data as Contractor, error: null }
}

export async function createContractor(contractor: ContractorInsert): Promise<ServiceResult<Contractor>> {
  if (!isSupabaseConfigured || !supabase) return notConfigured()

  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { data: null, error: 'You must be signed in to add a contractor.' }

  const { data, error } = await supabase
    .from('contractors')
    .insert({ ...contractor, user_id: user.id })
    .select()
    .single()

  if (error) {
    return { data: null, error: sanitizeContractorError(error, 'create contractor') }
  }
  return { data: data as Contractor, error: null }
}

export async function updateContractor(id: string, updates: ContractorUpdate): Promise<ServiceResult<Contractor>> {
  if (!isSupabaseConfigured || !supabase) return notConfigured()

  const { data, error } = await supabase
    .from('contractors')
    .update(updates)
    .eq('id', id)
    .select()
    .single()

  if (error) {
    return { data: null, error: sanitizeContractorError(error, 'update contractor') }
  }
  return { data: data as Contractor, error: null }
}

export async function deleteContractor(id: string): Promise<ServiceResult<null>> {
  if (!isSupabaseConfigured || !supabase) return notConfigured()

  const { error } = await supabase
    .from('contractors')
    .delete()
    .eq('id', id)

  if (error) {
    return { data: null, error: sanitizeContractorError(error, 'delete contractor') }
  }
  return { data: null, error: null }
}

export async function fetchContractorCount(): Promise<ServiceResult<number>> {
  if (!isSupabaseConfigured || !supabase) return notConfigured(0)

  const { count, error } = await supabase
    .from('contractors')
    .select('id', { count: 'exact', head: true })
    .eq('is_active', true)

  if (error) {
    return { data: null, error: sanitizeContractorError(error, 'count contractors') }
  }
  return { data: count ?? 0, error: null }
}

// -----------------------------------------------------------
// Project-Contractor Assignments (Many-to-Many)
// -----------------------------------------------------------
export async function fetchProjectAssignments(projectId: string): Promise<ServiceResult<ProjectContractor[]>> {
  if (!isSupabaseConfigured || !supabase) return notConfigured<ProjectContractor[]>([])

  const { data, error } = await supabase
    .from('project_contractors')
    .select(`
      *,
      contractor:contractor_id (id, name, phone, trade, entity_type)
    `)
    .eq('project_id', projectId)
    .order('created_at', { ascending: false })

  if (error) {
    return { data: null, error: sanitizeContractorError(error, 'load project contractors') }
  }
  return { data: data as ProjectContractor[], error: null }
}

export async function fetchContractorAssignments(contractorId: string): Promise<ServiceResult<ProjectContractor[]>> {
  if (!isSupabaseConfigured || !supabase) return notConfigured<ProjectContractor[]>([])

  const { data, error } = await supabase
    .from('project_contractors')
    .select(`
      *,
      project:project_id (id, name, project_code, site_address, status)
    `)
    .eq('contractor_id', contractorId)
    .order('created_at', { ascending: false })

  if (error) {
    return { data: null, error: sanitizeContractorError(error, 'load contractor project history') }
  }
  return { data: data as ProjectContractor[], error: null }
}

export async function assignContractorToProject(assignment: ProjectContractorInsert): Promise<ServiceResult<ProjectContractor>> {
  if (!isSupabaseConfigured || !supabase) return notConfigured()

  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { data: null, error: 'You must be signed in to assign a contractor.' }

  const { data, error } = await supabase
    .from('project_contractors')
    .insert({ ...assignment, user_id: user.id })
    .select(`
      *,
      contractor:contractor_id (id, name, phone, trade, entity_type),
      project:project_id (id, name, project_code, site_address, status)
    `)
    .single()

  if (error) {
    return { data: null, error: sanitizeContractorError(error, 'assign contractor to project') }
  }
  return { data: data as ProjectContractor, error: null }
}

export async function updateProjectAssignment(
  id: string,
  updates: ProjectContractorUpdate,
): Promise<ServiceResult<ProjectContractor>> {
  if (!isSupabaseConfigured || !supabase) return notConfigured()

  const { data, error } = await supabase
    .from('project_contractors')
    .update(updates)
    .eq('id', id)
    .select(`
      *,
      contractor:contractor_id (id, name, phone, trade, entity_type),
      project:project_id (id, name, project_code, site_address, status)
    `)
    .single()

  if (error) {
    return { data: null, error: sanitizeContractorError(error, 'update contractor assignment') }
  }
  return { data: data as ProjectContractor, error: null }
}

export async function removeProjectAssignment(id: string): Promise<ServiceResult<null>> {
  if (!isSupabaseConfigured || !supabase) return notConfigured()

  const { error } = await supabase
    .from('project_contractors')
    .delete()
    .eq('id', id)

  if (error) {
    return { data: null, error: sanitizeContractorError(error, 'remove contractor assignment') }
  }
  return { data: null, error: null }
}
