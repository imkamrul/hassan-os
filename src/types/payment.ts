export type PaymentMethod =
  | 'bank_transfer_neft_rtgs'
  | 'upi'
  | 'cheque'
  | 'cash'
  | 'other'

export type PaymentStage =
  | 'advance_booking'
  | 'foundation_plinth'
  | 'rcc_slab_casting'
  | 'brickwork_plastering'
  | 'flooring_finishing'
  | 'final_handover'
  | 'ad_hoc'

export type AccountingType =
  | 'advance_deposit'
  | 'invoice_payment'
  | 'direct_earned'

export const ACCOUNTING_TYPES: {
  value: AccountingType
  label: string
  hint: string
}[] = [
  {
    value: 'advance_deposit',
    label: 'Client Advance (Liability)',
    hint: 'Held on account until earned via milestone GST invoice',
  },
  {
    value: 'invoice_payment',
    label: 'Payment Against GST Invoice',
    hint: 'Settles an issued invoice and reduces receivables',
  },
  {
    value: 'direct_earned',
    label: 'Direct Earned Fee (Consultancy / Drawing)',
    hint: 'Immediately recognized earned revenue without separate bill',
  },
]

export type InvoiceStatus =
  | 'Draft'
  | 'Issued'
  | 'Partially Paid'
  | 'Paid'
  | 'Overdue'
  | 'Cancelled'

export const INVOICE_STATUSES: InvoiceStatus[] = [
  'Draft',
  'Issued',
  'Partially Paid',
  'Paid',
  'Overdue',
  'Cancelled',
]

export const GST_STATES = [
  'Assam (18)',
  'Meghalaya (17)',
  'Arunachal Pradesh (12)',
  'Nagaland (13)',
  'Manipur (14)',
  'Tripura (16)',
  'West Bengal (19)',
  'Other State (IGST)',
] as const

export type ExpenseCategory =
  | 'materials_cement_steel'
  | 'materials_sand_aggregate'
  | 'materials_bricks_blocks'
  | 'materials_finishing_tiles_paint'
  | 'contractor_labor_payout'
  | 'machinery_equipment_rental'
  | 'fuel_transportation'
  | 'government_permits_utility'
  | 'site_miscellaneous'

export interface Payment {
  id: string
  created_at: string
  updated_at: string
  user_id: string
  receipt_number: string
  amount: number
  payment_date: string
  payment_method: PaymentMethod
  stage: PaymentStage
  accounting_type?: AccountingType
  invoice_id?: string | null
  milestone_id?: string | null
  allocated_to_invoice_amount?: number
  transaction_ref: string | null
  bank_name: string | null
  project_id: string
  customer_id: string | null
  notes: string | null
  // Joined relations
  project?: {
    id: string
    name: string
    project_code: string
  }
  customer?: {
    id: string
    name: string
    phone: string
  }
  invoice?: {
    id: string
    invoice_number: string
    grand_total: number
  } | null
}

export type PaymentInsert = Omit<
  Payment,
  'id' | 'created_at' | 'updated_at' | 'user_id' | 'project' | 'customer' | 'invoice'
>

export interface InvoiceItem {
  id: string
  created_at: string
  updated_at: string
  user_id: string
  invoice_id: string
  description: string
  hsn_sac_code: string
  quantity: number
  unit: string
  unit_price: number
  taxable_amount: number
  sort_order: number
}

export type InvoiceItemInsert = Omit<
  InvoiceItem,
  'id' | 'created_at' | 'updated_at' | 'user_id' | 'invoice_id'
>

export interface Invoice {
  id: string
  created_at: string
  updated_at: string
  user_id: string
  invoice_number: string
  project_id: string
  customer_id: string | null
  milestone_id: string | null
  issue_date: string
  due_date: string | null
  status: InvoiceStatus
  place_of_supply: string
  client_gstin: string | null
  subtotal: number
  discount_amount: number
  cgst_rate: number
  sgst_rate: number
  igst_rate: number
  tax_amount: number
  grand_total: number
  advance_adjusted: number
  amount_paid: number
  notes: string | null
  terms_conditions: string | null
  project?: {
    id: string
    name: string
    project_code: string
    site_address?: string
  }
  customer?: {
    id: string
    name: string
    phone: string
    address?: string | null
  } | null
  items?: InvoiceItem[]
}

export type InvoiceInsert = Omit<
  Invoice,
  'id' | 'created_at' | 'updated_at' | 'user_id' | 'project' | 'customer' | 'items'
>

export interface AdvanceAllocation {
  id: string
  created_at: string
  user_id: string
  project_id: string
  payment_id: string
  invoice_id: string
  amount: number
  allocated_date: string
  notes: string | null
}

export interface Expense {
  id: string
  created_at: string
  updated_at: string
  user_id: string
  voucher_number: string
  amount: number
  expense_date: string
  category: ExpenseCategory
  payment_method: PaymentMethod
  payee_name: string
  invoice_ref: string | null
  contractor_id: string | null
  project_id: string
  notes: string | null
  bill_storage_path?: string | null
  bill_file_name?: string | null
  vendor_gstin?: string | null
  gst_amount?: number
  // Joined relations
  project?: {
    id: string
    name: string
    project_code: string
  }
  contractor?: {
    id: string
    name: string
    phone: string
    trade: string
  }
}

export type ExpenseInsert = Omit<
  Expense,
  'id' | 'created_at' | 'updated_at' | 'user_id' | 'project' | 'contractor'
>

export const PAYMENT_METHODS: { value: PaymentMethod; label: string }[] = [
  { value: 'bank_transfer_neft_rtgs', label: 'Bank Transfer (NEFT/RTGS/IMPS)' },
  { value: 'upi', label: 'UPI / Google Pay / PhonePe' },
  { value: 'cheque', label: 'Bank Cheque / Draft' },
  { value: 'cash', label: 'Cash (Formal Receipt)' },
  { value: 'other', label: 'Other Mode' },
]

export const PAYMENT_STAGES: { value: PaymentStage; label: string }[] = [
  { value: 'advance_booking', label: '1. Advance / Confirmation Deposit' },
  { value: 'foundation_plinth', label: '2. Plinth & Foundation Completion' },
  { value: 'rcc_slab_casting', label: '3. RCC Slab Casting Milestone' },
  { value: 'brickwork_plastering', label: '4. Brickwork & Plastering Stage' },
  { value: 'flooring_finishing', label: '5. Flooring & Finishing Stage' },
  { value: 'final_handover', label: '6. Final Handover & Clearance' },
  { value: 'ad_hoc', label: 'Ad-Hoc / Custom Milestone' },
]

export const EXPENSE_CATEGORIES: { value: ExpenseCategory; label: string }[] = [
  { value: 'materials_cement_steel', label: 'Cement & TMT Reinforcement Steel' },
  { value: 'materials_sand_aggregate', label: 'Coarse Sand, Stone Aggregate & Earth Filling' },
  { value: 'materials_bricks_blocks', label: 'Red Bricks & AAC Blocks' },
  { value: 'materials_finishing_tiles_paint', label: 'Tiles, Marbles, Plumbing & Paint' },
  { value: 'contractor_labor_payout', label: 'Contractor & Mason Labor Payout' },
  { value: 'machinery_equipment_rental', label: 'Mixer, Shuttering & Machinery Rental' },
  { value: 'fuel_transportation', label: 'Transport, Delivery & Generator Fuel' },
  { value: 'government_permits_utility', label: 'Electricity / Municipal Sanctions' },
  { value: 'site_miscellaneous', label: 'Site Tools & Miscellaneous' },
]
