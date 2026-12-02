import { supabase, isSupabaseConfigured } from '../lib/supabase'
import type { Lead, LeadInsert, LeadUpdate } from '../types/lead'
import type { PostgrestError } from '@supabase/supabase-js'
import { escapePostgrestSearch } from '../lib/postgrest'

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

/**
 * Sanitizes PostgreSQL / PostgREST errors before surfacing them in UI states.
 * Prevents exposing internal schema structures, column names, or raw constraint strings.
 * Logs structured diagnostic information in development environments without leaking PII or secrets.
 */
function sanitizeError(error: PostgrestError | { code?: string; message?: string } | null, actionContext: string): string {
  if (!error) return 'An unexpected error occurred. Please try again.'

  if (import.meta.env.DEV) {
    console.warn(`[LeadService Diagnostic] Action: ${actionContext}`, {
      code: error.code,
      message: error.message,
    })
  }

  // Handle standard PostgreSQL error codes
  switch (error.code) {
    case '23505': // unique_violation
      return 'A record with these details already exists.'
    case '23514': // check_violation
      return 'The information entered does not meet validation rules. Please review the form fields.'
    case '23503': // foreign_key_violation
      return 'Unable to link record: referenced account was not found.'
    case '42501': // insufficient_privilege / RLS violation
      return 'Permission denied: you are not authorized to perform this operation.'
    case 'PGRST116': // JSON single row error (not found)
      return 'The requested lead record could not be found.'
    default:
      // Generic user-facing messages based on context without echoing error.message
      return `Unable to ${actionContext}. Please check your connection and try again.`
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
    const clean = escapePostgrestSearch(filters.search)
    if (clean) {
      const s = `%${clean}%`
      query = query.or(`name.ilike.${s},phone.ilike.${s},email.ilike.${s},address.ilike.${s}`)
    }
  }

  const { data, error } = await query

  if (error) {
    return { data: null, error: sanitizeError(error, 'load leads') }
  }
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

  if (error) {
    return { data: null, error: sanitizeError(error, 'load lead details') }
  }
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
    return { data: null, error: sanitizeError(error, 'create lead') }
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

  if (error) {
    return { data: null, error: sanitizeError(error, 'update lead') }
  }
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

  if (error) {
    return { data: null, error: sanitizeError(error, 'delete lead') }
  }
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
  if (err) {
    return { data: null, error: sanitizeError(err, 'load dashboard statistics') }
  }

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

  if (error) {
    return { data: null, error: sanitizeError(error, 'load upcoming follow-ups') }
  }
  return { data: data as Lead[], error: null }
}

// -----------------------------------------------------------
// Convert Lead to Client & Project (Atomic RPC with Frontend Fallback)
// -----------------------------------------------------------
export interface ConversionResult {
  customer_id: string
  project_id: string
  lead_id: string
  status: string
}

export async function convertLeadToClientAndProject(
  leadId: string,
  projectName?: string,
  projectType?: string,
): Promise<ServiceResult<ConversionResult>> {
  if (!isSupabaseConfigured || !supabase) return notConfigured()

  // 1. Try atomic database function (RPC)
  const { data: rpcData, error: rpcError } = await supabase.rpc('convert_lead_to_client_and_project', {
    p_lead_id: leadId,
    p_project_name: projectName || null,
    p_project_type: projectType || null,
  })

  if (!rpcError && rpcData) {
    return { data: rpcData as ConversionResult, error: null }
  }

  // If RPC is missing in development before migration is run, execute client-side orchestration fallback
  if (rpcError && (rpcError.code === '42883' || rpcError.message.includes('function') || rpcError.code === 'PGRST202')) {
    if (import.meta.env.DEV) {
      console.warn('[convertLeadToClientAndProject] RPC not found, falling back to client-side transaction flow:', rpcError)
    }

    // Step A: Fetch current lead
    const { data: lead, error: fetchErr } = await supabase
      .from('leads')
      .select('*')
      .eq('id', leadId)
      .single()

    if (fetchErr || !lead) {
      return { data: null, error: 'Could not fetch lead details for conversion.' }
    }

    // Verify condition: payment_received > 0 OR agreement_status === 'signed'
    const isPaymentTrigger = Boolean(lead.payment_received && lead.payment_amount && lead.payment_amount > 0)
    const isAgreementTrigger = Boolean(lead.agreement_status === 'signed' && lead.agreement_signed_date)

    if (!isPaymentTrigger && !isAgreementTrigger) {
      return {
        data: null,
        error: 'Cannot convert lead: Either a confirmed payment (> ₹0) or a signed agreement is required.',
      }
    }

    const { data: { user } } = await supabase.auth.getUser()
    if (!user) {
      return { data: null, error: 'User must be authenticated.' }
    }

    // Step B: Resolve Customer
    let customerId = lead.converted_customer_id
    if (!customerId) {
      const { data: existingCust } = await supabase
        .from('customers')
        .select('id')
        .eq('source_lead_id', lead.id)
        .maybeSingle()

      if (existingCust) {
        customerId = existingCust.id
      } else {
        const { data: newCust, error: custErr } = await supabase
          .from('customers')
          .insert([{
            user_id: user.id,
            name: lead.name,
            phone: lead.phone,
            email: lead.email,
            address: lead.address,
            notes: lead.notes ? `Converted from Lead (${lead.id.slice(0, 8)}).\n${lead.notes}` : `Converted from Lead (${lead.id.slice(0, 8)}).`,
            source_lead_id: lead.id,
          }])
          .select('id')
          .single()

        if (custErr || !newCust) {
          return { data: null, error: sanitizeError(custErr, 'create customer profile during conversion') }
        }
        customerId = newCust.id
      }
    }

    // Step C: Resolve Project
    let projectId = lead.converted_project_id
    if (!projectId) {
      const { data: existingProj } = await supabase
        .from('projects')
        .select('id')
        .eq('source_lead_id', lead.id)
        .maybeSingle()

      if (existingProj) {
        projectId = existingProj.id
      } else {
        // Map project type from primary service
        let derivedType: 'residential' | 'commercial' | 'renovation' | 'other' = 'other'
        const primaryService = (lead.services_required && lead.services_required[0]) || lead.service_required || ''
        if (projectType && ['residential', 'commercial', 'renovation', 'other'].includes(projectType)) {
          derivedType = projectType as any
        } else if (['Turnkey Construction', 'House Planning & Design', 'RCC Construction', 'New House Construction'].includes(primaryService)) {
          derivedType = 'residential'
        } else if (['Renovation', 'Interior Design', 'Renovation/Remodelling'].includes(primaryService)) {
          derivedType = 'renovation'
        } else if (primaryService.includes('Commercial')) {
          derivedType = 'commercial'
        }

        const servicesSummary = lead.services_required?.join(', ') || lead.service_required
        const derivedName = projectName?.trim() || `${lead.name} - ${primaryService}`
        const projectCode = `PRJ-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`
        // Strictly use agreed_contract_value if present; never infer exact contract value from budget range
        const contractVal = lead.agreed_contract_value != null ? lead.agreed_contract_value : 0

        const { data: newProj, error: projErr } = await supabase
          .from('projects')
          .insert([{
            user_id: user.id,
            name: derivedName,
            project_code: projectCode,
            customer_id: customerId,
            source_lead_id: lead.id,
            project_type: derivedType,
            site_address: lead.address || 'Site Address Pending',
            description: `Auto-created upon lead conversion. Services: ${servicesSummary}`,
            contract_value: contractVal,
            start_date: lead.expected_start_date,
            status: 'Approved',
            notes: lead.notes,
          }])
          .select('id')
          .single()

        if (projErr || !newProj) {
          return { data: null, error: sanitizeError(projErr, 'create project during conversion') }
        }
        projectId = newProj.id
      }
    }

    // Step D: Update Lead
    await supabase
      .from('leads')
      .update({
        status: 'Won',
        converted_customer_id: customerId,
        converted_project_id: projectId,
      })
      .eq('id', lead.id)

    return {
      data: {
        customer_id: customerId,
        project_id: projectId,
        lead_id: lead.id,
        status: 'Won',
      },
      error: null,
    }
  }

  return { data: null, error: sanitizeError(rpcError, 'convert lead to client and project') }
}
