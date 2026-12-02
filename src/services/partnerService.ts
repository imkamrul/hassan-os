import { supabase } from '../lib/supabase'
import {
  NEW_PROJECT_POINTS,
  PROJECT_VERIFICATION_POINTS,
  REFERRAL_STORAGE_KEY,
  REFERRAL_TTL_MS,
  type AgentApprovalStatus,
  type AgentPointsLedgerEntry,
  type AgentProfile,
  type CommissionStatus,
  type ProjectVerification,
  type PublicAgentBadge,
  type ReferralCommission,
  type VerificationChecklist,
} from '../types/partner'

function generateAgentCode(fullName: string): string {
  const prefix = fullName
    .replace(/[^a-zA-Z]/g, '')
    .toUpperCase()
    .slice(0, 3)
    .padEnd(3, 'X')
  const suffix = Math.floor(1000 + Math.random() * 9000)
  return `HRE-${prefix}-${suffix}`
}

export function saveReferralAttribution(agentCode: string): void {
  const clean = agentCode.trim().toUpperCase()
  if (!clean) return
  try {
    localStorage.setItem(
      REFERRAL_STORAGE_KEY,
      JSON.stringify({ code: clean, expiresAt: Date.now() + REFERRAL_TTL_MS }),
    )
  } catch {
    // ignore storage quota/private mode errors
  }
}

export function getStoredReferralCode(): string | null {
  try {
    const raw = localStorage.getItem(REFERRAL_STORAGE_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as { code?: string; expiresAt?: number }
    if (!parsed.code || !parsed.expiresAt || Date.now() > parsed.expiresAt) {
      localStorage.removeItem(REFERRAL_STORAGE_KEY)
      return null
    }
    return parsed.code
  } catch {
    return null
  }
}

export async function fetchPublicAgentByCode(
  agentCode: string,
): Promise<{ data: PublicAgentBadge | null; error: string | null }> {
  if (!supabase) return { data: null, error: 'Supabase not configured' }
  const { data, error } = await supabase
    .from('public_agent_badges')
    .select('id, agent_code, full_name, rera_verified, rera_number, service_districts, approval_status')
    .eq('agent_code', agentCode.trim().toUpperCase())
    .maybeSingle()

  if (error) return { data: null, error: error.message }
  return { data: (data as PublicAgentBadge) ?? null, error: null }
}

export async function uploadReraDocument(
  file: File,
  agentEmail: string,
): Promise<{ url: string | null; error: string | null }> {
  if (!supabase) return { url: null, error: 'Supabase not configured' }
  const ext = file.name.split('.').pop() || 'pdf'
  const safeEmail = agentEmail.replace(/[^a-zA-Z0-9]/g, '_').toLowerCase()
  const path = `rera-certificates/${safeEmail}-${Date.now()}.${ext}`

  const { error: uploadError } = await supabase.storage
    .from('documents')
    .upload(path, file, { upsert: false })

  if (uploadError) {
    return { url: null, error: uploadError.message }
  }

  const { data } = supabase.storage.from('documents').getPublicUrl(path)
  return { url: data.publicUrl, error: null }
}

export async function submitPartnerApplication(payload: {
  full_name: string
  phone: string
  email: string
  service_districts: string[]
  experience_years: number
  rera_number?: string
  rera_valid_until?: string
  rera_doc_url?: string
  bank_upi_details?: string
  profile_id?: string | null
}): Promise<{ data: AgentProfile | null; error: string | null }> {
  if (!supabase) return { data: null, error: 'Supabase not configured' }

  const agentCode = generateAgentCode(payload.full_name)
  const { data, error } = await supabase
    .from('agent_profiles')
    .insert({
      profile_id: payload.profile_id ?? null,
      agent_code: agentCode,
      full_name: payload.full_name.trim(),
      phone: payload.phone.trim(),
      email: payload.email.trim().toLowerCase(),
      service_districts: payload.service_districts,
      experience_years: payload.experience_years,
      approval_status: 'pending',
      rera_number: payload.rera_number?.trim() || null,
      rera_valid_until: payload.rera_valid_until || null,
      rera_doc_url: payload.rera_doc_url || null,
      rera_verified: false,
      bank_upi_details: payload.bank_upi_details?.trim() || null,
      total_points: 0,
    })
    .select()
    .single()

  if (error) return { data: null, error: error.message }
  return { data: data as AgentProfile, error: null }
}

export async function fetchMyAgentProfile(
  userId: string,
  email?: string,
): Promise<{ data: AgentProfile | null; error: string | null }> {
  if (!supabase) return { data: null, error: 'Supabase not configured' }
  const { data, error } = await supabase
    .from('agent_profiles')
    .select('*')
    .or(`profile_id.eq.${userId}${email ? `,email.ilike.${email}` : ''}`)
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle()

  if (error) return { data: null, error: error.message }
  return { data: (data as AgentProfile) ?? null, error: null }
}

export async function fetchAgentVerifications(
  agentId: string,
): Promise<{ data: ProjectVerification[]; error: string | null }> {
  if (!supabase) return { data: [], error: 'Supabase not configured' }
  const { data, error } = await supabase
    .from('project_verifications')
    .select('*')
    .eq('agent_id', agentId)
    .order('created_at', { ascending: false })

  if (error) return { data: [], error: error.message }
  return { data: (data as ProjectVerification[]) ?? [], error: null }
}

export async function submitProjectVerification(payload: {
  property_id: string
  agent_id: string
  checklist: VerificationChecklist
  photo_urls: string[]
}): Promise<{ data: ProjectVerification | null; error: string | null }> {
  if (!supabase) return { data: null, error: 'Supabase not configured' }
  const { data, error } = await supabase
    .from('project_verifications')
    .insert({
      property_id: payload.property_id,
      agent_id: payload.agent_id,
      checklist: payload.checklist,
      photo_urls: payload.photo_urls,
      status: 'pending_review',
      points_awarded: 0,
    })
    .select()
    .single()

  if (error) return { data: null, error: error.message }
  return { data: data as ProjectVerification, error: null }
}

export async function fetchAgentPointsLedger(
  agentId: string,
): Promise<{ data: AgentPointsLedgerEntry[]; error: string | null }> {
  if (!supabase) return { data: [], error: 'Supabase not configured' }
  const { data, error } = await supabase
    .from('agent_points_ledger')
    .select('*')
    .eq('agent_id', agentId)
    .order('created_at', { ascending: false })

  if (error) return { data: [], error: error.message }
  return { data: (data as AgentPointsLedgerEntry[]) ?? [], error: null }
}

export async function fetchAgentCommissions(
  agentId: string,
): Promise<{ data: ReferralCommission[]; error: string | null }> {
  if (!supabase) return { data: [], error: 'Supabase not configured' }
  const { data, error } = await supabase
    .from('referral_commissions')
    .select('*')
    .eq('agent_id', agentId)
    .order('created_at', { ascending: false })

  if (error) return { data: [], error: error.message }
  return { data: (data as ReferralCommission[]) ?? [], error: null }
}

export async function submitAgentProperty(payload: {
  agent_id: string
  title: string
  transaction_type: 'buy' | 'rent'
  property_type: 'plot' | 'house' | 'apartment' | 'commercial' | 'warehouse'
  district: string
  locality: string
  area_sqft: number
  frontage_ft?: number | null
  road_width_ft?: number | null
  price_inr: number
  price_unit: 'total' | 'per_katha' | 'per_month'
  description?: string
  cover_image_url?: string
}): Promise<{ error: string | null }> {
  if (!supabase) return { error: 'Supabase not configured' }
  const code = `HRE-AGT-${Math.floor(1000 + Math.random() * 9000)}`
  const { error } = await supabase.from('properties').insert({
    listing_code: code,
    title: payload.title.trim(),
    transaction_type: payload.transaction_type,
    property_type: payload.property_type,
    district: payload.district,
    locality: payload.locality.trim(),
    area_sqft: payload.area_sqft,
    frontage_ft: payload.frontage_ft ?? null,
    road_width_ft: payload.road_width_ft ?? null,
    price_inr: payload.price_inr,
    price_unit: payload.price_unit,
    description: payload.description?.trim() || null,
    cover_image_url: payload.cover_image_url?.trim() || null,
    is_public: false,
    is_verified: false,
    status: 'available',
    submitted_by_agent_id: payload.agent_id,
    listing_approval_status: 'pending_review',
  })

  return { error: error ? error.message : null }
}

// ---------------- CEO / MD ADMIN CONTROLS ----------------

export async function fetchAllAgentProfilesAdmin(): Promise<{
  data: AgentProfile[]
  error: string | null
}> {
  if (!supabase) return { data: [], error: 'Supabase not configured' }
  const { data, error } = await supabase
    .from('agent_profiles')
    .select('*')
    .order('created_at', { ascending: false })

  if (error) return { data: [], error: error.message }
  return { data: (data as AgentProfile[]) ?? [], error: null }
}

export async function updateAgentApprovalAdmin(
  agentId: string,
  updates: {
    approval_status?: AgentApprovalStatus
    rera_verified?: boolean
    commission_share_pct?: number
  },
  reviewerId?: string,
): Promise<{ error: string | null }> {
  if (!supabase) return { error: 'Supabase not configured' }
  const patch: Record<string, unknown> = {
    ...updates,
    updated_at: new Date().toISOString(),
  }
  if (updates.approval_status === 'approved') {
    patch.approved_by = reviewerId ?? null
    patch.approved_at = new Date().toISOString()
  }
  const { error } = await supabase.from('agent_profiles').update(patch).eq('id', agentId)
  return { error: error ? error.message : null }
}

export async function fetchAllVerificationsAdmin(): Promise<{
  data: ProjectVerification[]
  error: string | null
}> {
  if (!supabase) return { data: [], error: 'Supabase not configured' }
  const { data, error } = await supabase
    .from('project_verifications')
    .select('*')
    .order('created_at', { ascending: false })

  if (error) return { data: [], error: error.message }
  return { data: (data as ProjectVerification[]) ?? [], error: null }
}

async function creditAgentPoints(
  agentId: string,
  pointsDelta: number,
  eventType: 'new_project' | 'project_verification',
  referenceId: string,
  notes: string,
  reviewerId?: string,
): Promise<{ error: string | null }> {
  if (!supabase) return { error: 'Supabase not configured' }

  const { error: ledgerErr } = await supabase.from('agent_points_ledger').insert({
    agent_id: agentId,
    points_delta: pointsDelta,
    event_type: eventType,
    reference_id: referenceId,
    notes,
    created_by: reviewerId ?? null,
  })
  if (ledgerErr) return { error: ledgerErr.message }

  const { data: agentRow, error: fetchErr } = await supabase
    .from('agent_profiles')
    .select('total_points')
    .eq('id', agentId)
    .single()
  if (fetchErr) return { error: fetchErr.message }

  const nextTotal = ((agentRow as { total_points: number }).total_points ?? 0) + pointsDelta
  const { error: updErr } = await supabase
    .from('agent_profiles')
    .update({ total_points: nextTotal, updated_at: new Date().toISOString() })
    .eq('id', agentId)

  return { error: updErr ? updErr.message : null }
}

export async function reviewProjectVerificationAdmin(
  verification: ProjectVerification,
  decision: 'approved' | 'rejected',
  reviewerId?: string,
  reviewNotes?: string,
): Promise<{ error: string | null }> {
  if (!supabase) return { error: 'Supabase not configured' }
  const awarded = decision === 'approved' ? PROJECT_VERIFICATION_POINTS : 0

  const { error } = await supabase
    .from('project_verifications')
    .update({
      status: decision,
      points_awarded: awarded,
      reviewed_by: reviewerId ?? null,
      reviewed_at: new Date().toISOString(),
      review_notes: reviewNotes?.trim() || null,
    })
    .eq('id', verification.id)

  if (error) return { error: error.message }

  if (decision === 'approved') {
    await supabase
      .from('properties')
      .update({ is_verified: true, verification_badge: 'Ground Verified by Partner' })
      .eq('id', verification.property_id)

    return creditAgentPoints(
      verification.agent_id,
      PROJECT_VERIFICATION_POINTS,
      'project_verification',
      verification.id,
      'Ground verification approved by CEO/MD',
      reviewerId,
    )
  }

  return { error: null }
}

export async function approveOrRejectAgentPropertyAdmin(
  propertyId: string,
  agentId: string | null,
  decision: 'approved' | 'rejected',
  reviewerId?: string,
): Promise<{ error: string | null }> {
  if (!supabase) return { error: 'Supabase not configured' }

  const { error } = await supabase
    .from('properties')
    .update({
      listing_approval_status: decision,
      is_public: decision === 'approved',
    })
    .eq('id', propertyId)

  if (error) return { error: error.message }

  if (decision === 'approved' && agentId) {
    return creditAgentPoints(
      agentId,
      NEW_PROJECT_POINTS,
      'new_project',
      propertyId,
      'New partner property listing approved by CEO/MD',
      reviewerId,
    )
  }

  return { error: null }
}

export async function fetchAllCommissionsAdmin(): Promise<{
  data: ReferralCommission[]
  error: string | null
}> {
  if (!supabase) return { data: [], error: 'Supabase not configured' }
  const { data, error } = await supabase
    .from('referral_commissions')
    .select('*')
    .order('created_at', { ascending: false })

  if (error) return { data: [], error: error.message }
  return { data: (data as ReferralCommission[]) ?? [], error: null }
}

export async function createCommissionAdmin(payload: {
  agent_id: string
  deal_value_inr: number
  gross_commission_inr: number
  agent_commission_inr: number
  status: CommissionStatus
  payout_ref?: string
  created_by?: string
}): Promise<{ error: string | null }> {
  if (!supabase) return { error: 'Supabase not configured' }
  const { error } = await supabase.from('referral_commissions').insert({
    agent_id: payload.agent_id,
    deal_value_inr: payload.deal_value_inr,
    gross_commission_inr: payload.gross_commission_inr,
    agent_commission_inr: payload.agent_commission_inr,
    status: payload.status,
    payout_ref: payload.payout_ref?.trim() || null,
    paid_at: payload.status === 'paid' ? new Date().toISOString() : null,
    created_by: payload.created_by ?? null,
  })
  return { error: error ? error.message : null }
}

export async function updateCommissionStatusAdmin(
  commissionId: string,
  status: CommissionStatus,
  payoutRef?: string,
): Promise<{ error: string | null }> {
  if (!supabase) return { error: 'Supabase not configured' }
  const { error } = await supabase
    .from('referral_commissions')
    .update({
      status,
      payout_ref: payoutRef?.trim() || null,
      paid_at: status === 'paid' ? new Date().toISOString() : null,
    })
    .eq('id', commissionId)
  return { error: error ? error.message : null }
}
