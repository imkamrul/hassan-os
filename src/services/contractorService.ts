import { supabase, isSupabaseConfigured } from '../lib/supabase'
import type {
  Contractor,
  ContractorInsert,
  ContractorRating,
  ContractorRatingInsert,
  ContractorUpdate,
  ProjectContractor,
  ProjectContractorInsert,
  ProjectContractorUpdate,
} from '../types/contractor'
import type { Expense } from '../types/payment'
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
    const d = escapePostgrestSearch(filters.district)
    if (d) {
      query = query.or(`service_area.ilike.%${d}%,service_districts.cs.{${d}}`)
    }
  }

  if (filters?.isActive !== undefined) {
    query = query.eq('is_active', filters.isActive)
  }

  if (filters?.search) {
    const clean = escapePostgrestSearch(filters.search)
    if (clean) {
      const s = `%${clean}%`
      query = query.or(`name.ilike.${s},trade.ilike.${s},trade_other.ilike.${s},phone.ilike.${s},service_area.ilike.${s}`)
    }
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

export async function createContractor(payload: ContractorInsert): Promise<ServiceResult<Contractor>> {
  if (!isSupabaseConfigured || !supabase) return notConfigured()

  const { data: { user } } = await supabase.auth.getUser()
  if (!user) {
    return { data: null, error: 'You must be logged in to register a contractor.' }
  }

  // Synchronize service_area text from service_districts if needed
  const serviceArea = payload.service_districts && payload.service_districts.length > 0
    ? payload.service_districts.join(', ')
    : payload.service_area

  const { data, error } = await supabase
    .from('contractors')
    .insert([{
      ...payload,
      service_area: serviceArea,
      user_id: user.id,
    }])
    .select()
    .single()

  if (error) {
    return { data: null, error: sanitizeContractorError(error, 'register contractor') }
  }
  return { data: data as Contractor, error: null }
}

export async function updateContractor(id: string, updates: ContractorUpdate): Promise<ServiceResult<Contractor>> {
  if (!isSupabaseConfigured || !supabase) return notConfigured()

  const payload: ContractorUpdate = { ...updates }
  if (payload.service_districts !== undefined) {
    payload.service_area = payload.service_districts && payload.service_districts.length > 0
      ? payload.service_districts.join(', ')
      : null
  }

  const { data, error } = await supabase
    .from('contractors')
    .update(payload)
    .eq('id', id)
    .select()
    .single()

  if (error) {
    return { data: null, error: sanitizeContractorError(error, 'update contractor') }
  }
  return { data: data as Contractor, error: null }
}

export async function deleteContractor(id: string): Promise<ServiceResult<boolean>> {
  if (!isSupabaseConfigured || !supabase) return notConfigured(false)

  const { error } = await supabase
    .from('contractors')
    .delete()
    .eq('id', id)

  if (error) {
    return { data: false, error: sanitizeContractorError(error, 'delete contractor') }
  }
  return { data: true, error: null }
}

export async function fetchContractorCount(): Promise<number> {
  if (!isSupabaseConfigured || !supabase) return 0

  const { count } = await supabase
    .from('contractors')
    .select('id', { count: 'exact', head: true })
    .eq('is_active', true)

  return count ?? 0
}

// -----------------------------------------------------------
// Project-Contractor Assignment Junction CRUD
// -----------------------------------------------------------
export async function fetchProjectAssignments(projectId: string): Promise<ServiceResult<ProjectContractor[]>> {
  if (!isSupabaseConfigured || !supabase) return notConfigured<ProjectContractor[]>([])

  const { data, error } = await supabase
    .from('project_contractors')
    .select(`
      *,
      contractor:contractors ( id, name, phone, trade, entity_type )
    `)
    .eq('project_id', projectId)
    .order('created_at', { ascending: false })

  if (error) {
    return { data: null, error: sanitizeContractorError(error, 'load project contractor assignments') }
  }
  return { data: data as ProjectContractor[], error: null }
}

export async function fetchContractorAssignments(contractorId: string): Promise<ServiceResult<ProjectContractor[]>> {
  if (!isSupabaseConfigured || !supabase) return notConfigured<ProjectContractor[]>([])

  const { data, error } = await supabase
    .from('project_contractors')
    .select(`
      *,
      project:projects ( id, name, project_code, site_address, status )
    `)
    .eq('contractor_id', contractorId)
    .order('created_at', { ascending: false })

  if (error) {
    return { data: null, error: sanitizeContractorError(error, 'load contractor project history') }
  }
  return { data: data as ProjectContractor[], error: null }
}

export async function assignContractorToProject(payload: ProjectContractorInsert): Promise<ServiceResult<ProjectContractor>> {
  if (!isSupabaseConfigured || !supabase) return notConfigured()

  const { data: { user } } = await supabase.auth.getUser()
  if (!user) {
    return { data: null, error: 'You must be logged in to assign contractors.' }
  }

  const { data, error } = await supabase
    .from('project_contractors')
    .insert([{
      ...payload,
      user_id: user.id,
    }])
    .select(`
      *,
      contractor:contractors ( id, name, phone, trade, entity_type ),
      project:projects ( id, name, project_code, site_address, status )
    `)
    .single()

  if (error) {
    return { data: null, error: sanitizeContractorError(error, 'assign contractor to project') }
  }
  return { data: data as ProjectContractor, error: null }
}

export async function updateProjectAssignment(
  id: string,
  updates: ProjectContractorUpdate
): Promise<ServiceResult<ProjectContractor>> {
  if (!isSupabaseConfigured || !supabase) return notConfigured()

  const { data, error } = await supabase
    .from('project_contractors')
    .update(updates)
    .eq('id', id)
    .select(`
      *,
      contractor:contractors ( id, name, phone, trade, entity_type ),
      project:projects ( id, name, project_code, site_address, status )
    `)
    .single()

  if (error) {
    return { data: null, error: sanitizeContractorError(error, 'update contractor assignment') }
  }
  return { data: data as ProjectContractor, error: null }
}

export async function removeProjectAssignment(id: string): Promise<ServiceResult<boolean>> {
  if (!isSupabaseConfigured || !supabase) return notConfigured(false)

  const { error } = await supabase
    .from('project_contractors')
    .delete()
    .eq('id', id)

  if (error) {
    return { data: false, error: sanitizeContractorError(error, 'remove contractor assignment') }
  }
  return { data: true, error: null }
}

// ----------------------------------------------------------------------------
// Contractor Ratings & Site Payout History
// ----------------------------------------------------------------------------
export async function fetchContractorRatings(
  contractorId: string
): Promise<ServiceResult<ContractorRating[]>> {
  if (!isSupabaseConfigured || !supabase) return notConfigured<ContractorRating[]>([])

  const { data, error } = await supabase
    .from('contractor_ratings')
    .select(`
      *,
      project:projects ( id, name, project_code )
    `)
    .eq('contractor_id', contractorId)
    .order('created_at', { ascending: false })

  if (error) {
    if (error.code === '42P01' || error.code === 'PGRST205') {
      return { data: [], error: null }
    }
    return { data: null, error: sanitizeContractorError(error, 'load contractor ratings') }
  }
  return { data: (data as ContractorRating[]) || [], error: null }
}

export async function createContractorRating(
  payload: ContractorRatingInsert
): Promise<ServiceResult<ContractorRating>> {
  if (!isSupabaseConfigured || !supabase) return notConfigured()

  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { data: null, error: 'You must be signed in.' }

  const { data, error } = await supabase
    .from('contractor_ratings')
    .insert({ ...payload, user_id: user.id })
    .select(`
      *,
      project:projects ( id, name, project_code )
    `)
    .single()

  if (error) {
    return { data: null, error: sanitizeContractorError(error, 'save performance rating') }
  }
  return { data: data as ContractorRating, error: null }
}

export async function fetchContractorPayouts(
  contractorId: string
): Promise<ServiceResult<Expense[]>> {
  if (!isSupabaseConfigured || !supabase) return notConfigured<Expense[]>([])

  const { data, error } = await supabase
    .from('expenses')
    .select(`
      *,
      project:projects ( id, name, project_code )
    `)
    .eq('contractor_id', contractorId)
    .order('expense_date', { ascending: false })

  if (error) {
    if (error.code === '42501') {
      return { data: [], error: null }
    }
    return { data: null, error: sanitizeContractorError(error, 'load contractor payouts') }
  }
  return { data: (data as Expense[]) || [], error: null }
}
