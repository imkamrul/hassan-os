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
}

export type PaymentInsert = Omit<Payment, 'id' | 'created_at' | 'updated_at' | 'user_id' | 'project' | 'customer'>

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

export type ExpenseInsert = Omit<Expense, 'id' | 'created_at' | 'updated_at' | 'user_id' | 'project' | 'contractor'>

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
