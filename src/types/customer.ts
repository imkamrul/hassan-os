/**
 * Customer entity definition matching public.customers table
 */
export interface Customer {
  id: string
  created_at: string
  updated_at: string
  user_id: string

  name: string
  phone: string
  email: string | null
  address: string | null
  notes: string | null
  source_lead_id: string | null
}

export type CustomerInsert = Omit<Customer, 'id' | 'created_at' | 'updated_at' | 'user_id'>

export type CustomerUpdate = Partial<CustomerInsert>
