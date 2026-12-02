export type AgentApprovalStatus = 'pending' | 'approved' | 'rejected' | 'suspended'
export type VerificationStatus = 'pending_review' | 'approved' | 'rejected'
export type CommissionStatus = 'pending_deal' | 'earned_unpaid' | 'paid' | 'cancelled'

export const NEW_PROJECT_POINTS = 50
export const PROJECT_VERIFICATION_POINTS = 30
export const REFERRAL_STORAGE_KEY = 'hassan_partner_ref_v1'
export const REFERRAL_TTL_MS = 30 * 24 * 60 * 60 * 1000 // 30 days

export interface AgentProfile {
  id: string
  profile_id: string | null
  agent_code: string
  full_name: string
  phone: string
  email: string
  service_districts: string[]
  experience_years: number
  approval_status: AgentApprovalStatus
  rera_number: string | null
  rera_valid_until: string | null
  rera_doc_url: string | null
  rera_verified: boolean
  bank_upi_details: string | null
  total_points: number
  commission_share_pct: number
  approved_by: string | null
  approved_at: string | null
  created_at: string
  updated_at: string
}

export interface PublicAgentBadge {
  id: string
  agent_code: string
  full_name: string
  rera_verified: boolean
  rera_number: string | null
  service_districts: string[]
  approval_status: AgentApprovalStatus
}

export interface VerificationChecklist {
  road_access_verified: boolean
  boundary_marked: boolean
  patta_checked: boolean
  locality_confirmed: boolean
  notes?: string
}

export interface ProjectVerification {
  id: string
  property_id: string
  agent_id: string
  checklist: VerificationChecklist
  photo_urls: string[]
  status: VerificationStatus
  points_awarded: number
  reviewed_by: string | null
  reviewed_at: string | null
  review_notes: string | null
  created_at: string
}

export interface AgentPointsLedgerEntry {
  id: string
  agent_id: string
  points_delta: number
  event_type: 'new_project' | 'project_verification' | 'manual_adjustment'
  reference_id: string | null
  notes: string | null
  created_by: string | null
  created_at: string
}

export interface ReferralCommission {
  id: string
  agent_id: string
  lead_id: string | null
  property_id: string | null
  deal_value_inr: number
  gross_commission_inr: number
  agent_commission_inr: number
  status: CommissionStatus
  payout_ref: string | null
  paid_at: string | null
  created_by: string | null
  created_at: string
}
