import { supabase, isSupabaseConfigured } from '../lib/supabase'
import { sanitizeServiceError } from '../lib/postgrest'
import type { HassanAiGroundedContext, ProposedAiAction } from '../lib/hassanAiEngine'
import type {
  AutomationRule,
  CommissionStatus,
  MarketingCampaign,
  MarketingCampaignInsert,
  ReferralCommission,
  ReferralPartner,
  ReferralPartnerInsert,
  WhatsAppMessageLog,
} from '../types/marketing'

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

function isMissingPhase6(err: { code?: string } | null): boolean {
  return Boolean(err && (err.code === '42P01' || err.code === 'PGRST205' || err.code === 'PGRST202' || err.code === '42883'))
}

// ----------------------------------------------------------------------------
// 1. Marketing Campaigns & Referrals
// ----------------------------------------------------------------------------

export async function fetchMarketingCampaigns(): Promise<ServiceResult<MarketingCampaign[]>> {
  if (!isSupabaseConfigured || !supabase) return notConfigured([])
  const { data, error } = await supabase
    .from('marketing_campaigns')
    .select('*')
    .order('period_start', { ascending: false })

  if (error) {
    if (isMissingPhase6(error)) {
      return { data: [], error: 'Phase 6 tables require Migration 022 in Supabase SQL Editor.' }
    }
    return { data: null, error: sanitizeServiceError(error, 'load campaigns', 'IntelligenceService') }
  }
  return { data: (data as MarketingCampaign[]) || [], error: null }
}

export async function createMarketingCampaign(
  payload: MarketingCampaignInsert
): Promise<ServiceResult<MarketingCampaign>> {
  if (!isSupabaseConfigured || !supabase) return notConfigured()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { data: null, error: 'You must be signed in.' }

  const { data, error } = await supabase
    .from('marketing_campaigns')
    .insert({ ...payload, user_id: user.id })
    .select()
    .single()

  if (error) {
    return { data: null, error: sanitizeServiceError(error, 'create campaign', 'IntelligenceService') }
  }
  return { data: data as MarketingCampaign, error: null }
}

export async function deleteMarketingCampaign(id: string): Promise<ServiceResult<boolean>> {
  if (!isSupabaseConfigured || !supabase) return notConfigured(false)
  const { error } = await supabase.from('marketing_campaigns').delete().eq('id', id)
  if (error) {
    return { data: false, error: sanitizeServiceError(error, 'delete campaign', 'IntelligenceService') }
  }
  return { data: true, error: null }
}

export async function fetchReferralPartners(): Promise<ServiceResult<ReferralPartner[]>> {
  if (!isSupabaseConfigured || !supabase) return notConfigured([])
  const { data, error } = await supabase
    .from('referral_partners')
    .select('*')
    .order('partner_name', { ascending: true })

  if (error) {
    if (isMissingPhase6(error)) return { data: [], error: null }
    return { data: null, error: sanitizeServiceError(error, 'load referral partners', 'IntelligenceService') }
  }
  return { data: (data as ReferralPartner[]) || [], error: null }
}

export async function createReferralPartner(
  payload: ReferralPartnerInsert
): Promise<ServiceResult<ReferralPartner>> {
  if (!isSupabaseConfigured || !supabase) return notConfigured()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { data: null, error: 'You must be signed in.' }

  const { data, error } = await supabase
    .from('referral_partners')
    .insert({ ...payload, user_id: user.id })
    .select()
    .single()

  if (error) {
    return { data: null, error: sanitizeServiceError(error, 'create referral partner', 'IntelligenceService') }
  }
  return { data: data as ReferralPartner, error: null }
}

export async function fetchReferralCommissions(): Promise<ServiceResult<ReferralCommission[]>> {
  if (!isSupabaseConfigured || !supabase) return notConfigured([])
  const { data, error } = await supabase
    .from('referral_commissions')
    .select(`
      *,
      partner:referral_partners ( id, partner_name, phone ),
      project:projects ( id, name, project_code )
    `)
    .order('created_at', { ascending: false })

  if (error) {
    if (isMissingPhase6(error)) return { data: [], error: null }
    return { data: null, error: sanitizeServiceError(error, 'load commissions', 'IntelligenceService') }
  }
  return { data: (data as ReferralCommission[]) || [], error: null }
}

export async function createReferralCommission(params: {
  partnerId: string
  projectId: string | null
  commissionPct: number
  commissionAmount: number
  notes?: string
}): Promise<ServiceResult<ReferralCommission>> {
  if (!isSupabaseConfigured || !supabase) return notConfigured()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { data: null, error: 'You must be signed in.' }

  const { data, error } = await supabase
    .from('referral_commissions')
    .insert({
      user_id: user.id,
      partner_id: params.partnerId,
      project_id: params.projectId,
      commission_pct: params.commissionPct,
      commission_amount: params.commissionAmount,
      status: 'Pending',
      notes: params.notes?.trim() || null,
    })
    .select(`
      *,
      partner:referral_partners ( id, partner_name, phone ),
      project:projects ( id, name, project_code )
    `)
    .single()

  if (error) {
    return { data: null, error: sanitizeServiceError(error, 'record commission', 'IntelligenceService') }
  }
  return { data: data as ReferralCommission, error: null }
}

export async function updateCommissionStatus(
  id: string,
  status: CommissionStatus
): Promise<ServiceResult<boolean>> {
  if (!isSupabaseConfigured || !supabase) return notConfigured(false)
  const updates: Record<string, unknown> = { status }
  if (status === 'Paid') {
    updates.paid_date = new Date().toISOString().split('T')[0]
  }
  const { error } = await supabase.from('referral_commissions').update(updates).eq('id', id)
  if (error) {
    return { data: false, error: sanitizeServiceError(error, 'update commission status', 'IntelligenceService') }
  }
  return { data: true, error: null }
}

// ----------------------------------------------------------------------------
// 2. Automations & WhatsApp Business API Readiness
// ----------------------------------------------------------------------------

export async function fetchAutomationRules(): Promise<ServiceResult<AutomationRule[]>> {
  if (!isSupabaseConfigured || !supabase) return notConfigured([])
  const { data, error } = await supabase
    .from('automation_rules')
    .select('*')
    .order('rule_key', { ascending: true })

  if (error) {
    if (isMissingPhase6(error)) return { data: [], error: null }
    return { data: null, error: sanitizeServiceError(error, 'load automation rules', 'IntelligenceService') }
  }
  return { data: (data as AutomationRule[]) || [], error: null }
}

export async function toggleAutomationRule(
  id: string,
  isEnabled: boolean
): Promise<ServiceResult<boolean>> {
  if (!isSupabaseConfigured || !supabase) return notConfigured(false)
  const { error } = await supabase
    .from('automation_rules')
    .update({ is_enabled: isEnabled })
    .eq('id', id)
  if (error) {
    return { data: false, error: sanitizeServiceError(error, 'toggle automation rule', 'IntelligenceService') }
  }
  return { data: true, error: null }
}

export async function fetchWhatsAppLogs(): Promise<ServiceResult<WhatsAppMessageLog[]>> {
  if (!isSupabaseConfigured || !supabase) return notConfigured([])
  const { data, error } = await supabase
    .from('whatsapp_message_logs')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(50)

  if (error) {
    if (isMissingPhase6(error)) return { data: [], error: null }
    return { data: null, error: sanitizeServiceError(error, 'load WhatsApp logs', 'IntelligenceService') }
  }
  return { data: (data as WhatsAppMessageLog[]) || [], error: null }
}

export async function queueWhatsAppTemplate(params: {
  recipientPhone: string
  recipientName: string
  templateName: string
  messageBody: string
  relatedEntityType?: string
  relatedEntityId?: string
}): Promise<ServiceResult<WhatsAppMessageLog>> {
  if (!isSupabaseConfigured || !supabase) return notConfigured()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { data: null, error: 'You must be signed in.' }

  const { data, error } = await supabase
    .from('whatsapp_message_logs')
    .insert({
      user_id: user.id,
      direction: 'outbound_template',
      recipient_phone: params.recipientPhone.trim(),
      recipient_name: params.recipientName.trim() || null,
      template_name: params.templateName,
      related_entity_type: params.relatedEntityType || null,
      related_entity_id: params.relatedEntityId || null,
      message_body: params.messageBody.trim(),
      status: 'queued_pending_approval',
    })
    .select()
    .single()

  if (error) {
    return { data: null, error: sanitizeServiceError(error, 'queue WhatsApp template', 'IntelligenceService') }
  }
  return { data: data as WhatsAppMessageLog, error: null }
}

export async function approveWhatsAppMessage(
  id: string
): Promise<ServiceResult<{ mode: 'live' | 'dry_run'; detail: string }>> {
  if (!isSupabaseConfigured || !supabase) return notConfigured()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { data: null, error: 'You must be signed in.' }

  const { error: approveErr } = await supabase
    .from('whatsapp_message_logs')
    .update({
      approved_by: user.id,
      approved_at: new Date().toISOString(),
    })
    .eq('id', id)

  if (approveErr) {
    return { data: null, error: sanitizeServiceError(approveErr, 'approve WhatsApp message', 'IntelligenceService') }
  }

  const { data: fnData, error: fnErr } = await supabase.functions.invoke('whatsapp-send-approved', {
    body: { messageLogId: id },
  })

  if (fnErr) {
    return {
      data: {
        mode: 'dry_run',
        detail: 'Approved in PostgreSQL. Deploy `whatsapp-send-approved` Edge Function & Meta secrets for live Cloud API delivery.',
      },
      error: null,
    }
  }

  return {
    data: {
      mode: fnData?.mode === 'live' ? 'live' : 'dry_run',
      detail: String(fnData?.message || 'Approved & processed.'),
    },
    error: null,
  }
}

// ----------------------------------------------------------------------------
// 3. Database-Grounded Hassan AI & Approved Action Executor
// ----------------------------------------------------------------------------

export async function fetchHassanAiGroundedContext(): Promise<
  ServiceResult<HassanAiGroundedContext>
> {
  if (!isSupabaseConfigured || !supabase) return notConfigured()

  const { data, error } = await supabase.rpc('get_hassan_ai_grounded_context')
  if (error) {
    if (isMissingPhase6(error)) {
      return {
        data: null,
        error: 'Hassan AI grounded RPC requires Migration 022 in Supabase SQL Editor.',
      }
    }
    return {
      data: null,
      error: sanitizeServiceError(error, 'query grounded Hassan AI snapshot', 'IntelligenceService'),
    }
  }
  return { data: data as HassanAiGroundedContext, error: null }
}

export async function executeApprovedAiAction(
  action: ProposedAiAction
): Promise<ServiceResult<string>> {
  if (!isSupabaseConfigured || !supabase) return notConfigured()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { data: null, error: 'You must be signed in.' }

  if (action.actionType === 'CREATE_FOLLOWUP_FOR_LEAD') {
    const leadId = String(action.payload.leadId || '')
    const leadName = String(action.payload.leadName || 'Lead')
    const tomorrow = new Date(Date.now() + 86400000).toISOString().split('T')[0]

    const { error } = await supabase.from('follow_ups').insert({
      user_id: user.id,
      title: `Follow-up call: ${leadName}`,
      lead_id: leadId,
      due_date: tomorrow,
      status: 'Pending',
      priority: 'Medium',
      notes: `Hassan AI approved proposal: Initial follow-up with ${leadName}`,
    })
    if (error) {
      return { data: null, error: sanitizeServiceError(error, 'create follow-up', 'IntelligenceService') }
    }
    await supabase.rpc('log_audit_event', {
      p_action: 'AI_ACTION_APPROVED',
      p_entity_type: 'follow_ups',
      p_entity_id: leadId,
      p_summary: `Human-approved AI follow-up scheduled for ${leadName}`,
      p_metadata: action.payload,
    })
    return { data: `Scheduled follow-up call for ${leadName} on ${tomorrow}.`, error: null }
  }

  if (action.actionType === 'QUEUE_WHATSAPP_INVOICE_REMINDER') {
    const phone = String(action.payload.phone || '')
    const customerName = String(action.payload.customerName || 'Client')
    const invoiceNumber = String(action.payload.invoiceNumber || '')
    const balanceDue = Number(action.payload.balanceDue || 0)
    const dueDate = String(action.payload.dueDate || '')

    const res = await queueWhatsAppTemplate({
      recipientPhone: phone,
      recipientName: customerName,
      templateName: 'hassan_invoice_payment_reminder',
      messageBody: `Namaskar ${customerName}, gentle payment reminder from Hassan Construction for Tax Invoice ${invoiceNumber}. Balance due: ₹${balanceDue.toLocaleString('en-IN')} (Due date: ${dueDate}). Thank you.`,
      relatedEntityType: 'invoices',
      relatedEntityId: String(action.payload.invoiceId || ''),
    })
    if (res.error) return { data: null, error: res.error }

    await supabase.rpc('log_audit_event', {
      p_action: 'AI_ACTION_APPROVED',
      p_entity_type: 'whatsapp_message_logs',
      p_entity_id: res.data?.id || null,
      p_summary: `Human-approved AI draft reminder queued for ${invoiceNumber}`,
      p_metadata: action.payload,
    })
    return {
      data: `Queued WhatsApp reminder for ${invoiceNumber} in Marketing & WhatsApp Approval Queue.`,
      error: null,
    }
  }

  return { data: null, error: 'Unsupported action proposal.' }
}
