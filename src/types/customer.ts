/**
 * Customer relationship status matching public.customers.relationship_status
 */
export type RelationshipStatus = 'Active' | 'Previous Client' | 'Prospective' | 'Inactive'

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

  // Directory & Contact Fields (Migration 015)
  contact_id?: string | null
  alt_phone?: string | null
  whatsapp?: string | null
  locality?: string | null
  city?: string | null
  district?: string | null
  state?: string | null
  pincode?: string | null
  client_category?: string | null
  lead_source?: string | null
  associated_projects_notes?: string | null
  referred_by?: string | null
  relationship_status?: RelationshipStatus | null
  portal_user_id?: string | null
}

export type CustomerInsert = Omit<Customer, 'id' | 'created_at' | 'updated_at' | 'user_id'>

export type CustomerUpdate = Partial<CustomerInsert>
