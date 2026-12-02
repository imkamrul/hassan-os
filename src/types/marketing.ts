export interface MarketingCampaign {
  id: string
  created_at: string
  updated_at: string
  user_id: string
  name: string
  channel: string
  period_start: string
  period_end: string | null
  budget_spent: number
  leads_target: number
  utm_source: string | null
  notes: string | null
  is_active: boolean
}

export type MarketingCampaignInsert = Omit<
  MarketingCampaign,
  'id' | 'created_at' | 'updated_at' | 'user_id'
>

export const REFERRAL_PARTNER_TYPES = [
  'Architect/Engineer',
  'Past Client',
  'Broker / Agent',
  'Vendor / Contractor',
  'Community / Other',
] as const

export type ReferralPartnerType = (typeof REFERRAL_PARTNER_TYPES)[number]

export interface ReferralPartner {
  id: string
  created_at: string
  updated_at: string
  user_id: string
  partner_name: string
  phone: string
  partner_type: ReferralPartnerType
  default_commission_pct: number
  upi_or_bank: string | null
  notes: string | null
  is_active: boolean
}

export type ReferralPartnerInsert = Omit<
  ReferralPartner,
  'id' | 'created_at' | 'updated_at' | 'user_id'
>

export const COMMISSION_STATUSES = ['Pending', 'Approved', 'Paid', 'Cancelled'] as const
export type CommissionStatus = (typeof COMMISSION_STATUSES)[number]

export interface ReferralCommission {
  id: string
  created_at: string
  updated_at: string
  user_id: string
  partner_id: string
  lead_id: string | null
  project_id: string | null
  commission_pct: number
  commission_amount: number
  status: CommissionStatus
  paid_date: string | null
  payment_ref: string | null
  notes: string | null
  partner?: {
    id: string
    partner_name: string
    phone: string
  }
  project?: {
    id: string
    name: string
    project_code: string
  } | null
}

export interface AutomationRule {
  id: string
  rule_key: string
  name: string
  trigger_event: string
  action_description: string
  is_enabled: boolean
  requires_human_approval: boolean
  last_run_at: string | null
  run_count: number
}

export interface WhatsAppMessageLog {
  id: string
  created_at: string
  user_id: string | null
  direction: 'outbound_template' | 'inbound_webhook'
  recipient_phone: string
  recipient_name: string | null
  template_name: string | null
  related_entity_type: string | null
  related_entity_id: string | null
  message_body: string
  status: 'queued_pending_approval' | 'dispatched' | 'delivered' | 'failed' | 'received'
  provider_message_id: string | null
  approved_by: string | null
  approved_at: string | null
}
