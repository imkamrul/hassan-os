export const QUOTATION_STATUSES = [
  'Draft',
  'Sent',
  'Approved',
  'Rejected',
  'Expired',
] as const

export type QuotationStatus = (typeof QUOTATION_STATUSES)[number]

export const QUOTATION_ITEM_UNITS = [
  'sqft',
  'sqm',
  'rft',
  'nos',
  'bags',
  'brass',
  'kg',
  'ton',
  'trips',
  'hours',
  'days',
  'lumpsum',
] as const

export type QuotationItemUnit = (typeof QUOTATION_ITEM_UNITS)[number]

export interface QuotationItem {
  id: string
  created_at: string
  updated_at: string
  user_id: string
  quotation_id: string
  rate_library_id?: string | null

  item_order: number
  category: string
  description: string
  quantity: number
  unit: string
  unit_price: number
  amount: number
}

export type QuotationItemInsert = Omit<QuotationItem, 'id' | 'created_at' | 'updated_at' | 'user_id' | 'quotation_id'>

export interface Quotation {
  id: string
  created_at: string
  updated_at: string
  user_id: string

  quotation_number: string
  title: string

  customer_id: string
  project_id: string | null

  issue_date: string
  valid_until: string | null

  status: QuotationStatus

  subtotal: number
  discount_amount: number
  overhead_pct?: number
  profit_pct?: number
  overhead_amount?: number
  profit_amount?: number
  measurement_system?: 'imperial' | 'metric'
  tax_rate: number
  tax_amount: number
  grand_total: number

  terms_conditions: string | null
  notes: string | null

  // Joined relations
  customer?: {
    id: string
    name: string
    phone: string
    email: string | null
    address: string | null
  }
  project?: {
    id: string
    name: string
    project_code: string
    site_address: string
  }
  items?: QuotationItem[]
}

export type QuotationInsert = Omit<Quotation, 'id' | 'created_at' | 'updated_at' | 'user_id' | 'customer' | 'project' | 'items'>
export type QuotationUpdate = Partial<QuotationInsert>
