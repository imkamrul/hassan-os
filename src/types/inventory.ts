export const MATERIAL_CATEGORIES = [
  'Cement & Concrete',
  'Steel & Rebar',
  'Aggregates & Sand',
  'Bricks & Blocks',
  'Tiles & Finishing',
  'Plumbing & Pipes',
  'Electrical & Cables',
  'Timber & Shuttering',
  'Paint & Chemicals',
  'Tools & PPE',
] as const

export const MATERIAL_UNITS = [
  'bags',
  'kg',
  'ton',
  'cft',
  'cum',
  'nos',
  'pcs',
  'ltr',
  'mtr',
  'sqft',
] as const

export const MATERIAL_TX_TYPES = [
  { value: 'purchase_in', label: 'Purchase Inward (+Stock)' },
  { value: 'issue_to_site', label: 'Issue to Project Site (-Stock)' },
  { value: 'return_to_store', label: 'Return from Site (+Stock)' },
  { value: 'wastage_loss', label: 'Site Wastage / Damage (-Stock)' },
  { value: 'stock_adjustment', label: 'Audit Adjustment (+Stock)' },
] as const

export type MaterialTxType = (typeof MATERIAL_TX_TYPES)[number]['value']

export interface MaterialItem {
  id: string
  created_at: string
  updated_at: string
  user_id: string
  sku: string
  name: string
  category: string
  unit: string
  current_stock: number
  reorder_level: number
  unit_cost: number
  supplier_id: string | null
  location_store: string | null
  is_active: boolean
  supplier?: {
    id: string
    name: string
    phone: string
  } | null
}

export type MaterialInsert = Omit<
  MaterialItem,
  'id' | 'created_at' | 'updated_at' | 'user_id' | 'supplier'
>

export interface MaterialTransaction {
  id: string
  created_at: string
  user_id: string
  material_id: string
  project_id: string | null
  tx_type: MaterialTxType
  quantity: number
  unit_cost: number
  tx_date: string
  reference_no: string | null
  notes: string | null
  material?: {
    id: string
    sku: string
    name: string
    unit: string
  }
  project?: {
    id: string
    name: string
    project_code: string
  } | null
}
