/**
 * Lead pipeline status values.
 * Ordered from initial contact through to final outcome.
 */
export const LEAD_STATUSES = [
  'New Enquiry',
  'Contacted',
  'Qualified',
  'Consultation/Site Visit',
  'Estimation',
  'Quotation Sent',
  'Negotiation',
  'Won',
  'Lost',
] as const

export type LeadStatus = (typeof LEAD_STATUSES)[number]

export const LOSS_REASONS = [
  'Price / Budget too high',
  'Chose another contractor',
  'Project cancelled or postponed indefinitely',
  'Lead unreachable',
  'No longer interested',
  'Timeline mismatch',
  'Other',
] as const

export type LossReason = (typeof LOSS_REASONS)[number]

/** How the lead heard about Hassan Construction */
export const LEAD_SOURCES = [
  'Referral',
  'Walk-in',
  'Phone Call',
  'Website',
  'Social Media',
  'Newspaper Ad',
  'Hoarding/Banner',
  'Architect/Engineer',
  'Repeat Client',
  'Other',
] as const

export type LeadSource = (typeof LEAD_SOURCES)[number]

/** Construction services offered */
export const AVAILABLE_SERVICES = [
  'House Planning & Design',
  'Structural Design',
  'BOQ & Estimation',
  'Turnkey Construction',
  'RCC Construction',
  'Interior Design',
  'Renovation',
  'Project Management',
  'Site Supervision',
  'Building Permission Assistance',
  'Other',
] as const

export type AvailableService = (typeof AVAILABLE_SERVICES)[number]

/** Legacy construction services for backward compatibility */
export const SERVICE_TYPES = [
  'New House Construction',
  'Renovation/Remodelling',
  'Interior Design',
  'Commercial Construction',
  'Boundary Wall/Fencing',
  'Architectural Design',
  'Structural Consultation',
  'Other',
] as const

export type ServiceType = (typeof SERVICE_TYPES)[number]

/**
 * A lead record as stored in the database.
 * All fields match the Supabase `leads` table columns.
 */
export interface Lead {
  id: string
  created_at: string
  updated_at: string
  user_id: string

  // Contact
  name: string
  phone: string
  email: string | null
  address: string | null

  // Project info
  service_required: string
  services_required?: string[] | null
  service_other?: string | null
  agreed_contract_value?: number | null
  lead_source: LeadSource
  budget_min: number | null
  budget_max: number | null
  expected_start_date: string | null

  // Pipeline
  status: LeadStatus
  notes: string | null
  follow_up_date: string | null

  // Outcome
  loss_reason: string | null
  lost_date?: string | null
  won_date?: string | null

  // Conversion Triggers & Agreement Details
  payment_received?: boolean
  payment_amount?: number | null
  payment_date?: string | null
  payment_method?: 'Cash' | 'Bank Transfer / NEFT' | 'UPI' | 'Cheque' | 'Credit/Debit Card' | 'Other' | null
  payment_reference?: string | null

  agreement_status?: 'none' | 'draft' | 'sent' | 'signed' | 'cancelled'
  agreement_signed_date?: string | null
  agreement_reference?: string | null

  converted_customer_id?: string | null
  converted_project_id?: string | null
}

/**
 * Fields required to create a new lead.
 * id, timestamps, and user_id are set by the database.
 */
export type LeadInsert = Omit<Lead, 'id' | 'created_at' | 'updated_at' | 'user_id'>

/**
 * Fields that can be updated on an existing lead.
 */
export type LeadUpdate = Partial<LeadInsert>
