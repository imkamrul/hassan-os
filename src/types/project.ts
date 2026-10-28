export const PROJECT_STATUSES = [
  'Planning',
  'Quotation',
  'Approved',
  'In Progress',
  'On Hold',
  'Completed',
  'Cancelled',
] as const

export type ProjectStatus = (typeof PROJECT_STATUSES)[number]

export const PROJECT_TYPES = [
  'residential',
  'commercial',
  'renovation',
  'other',
] as const

export type ProjectType = (typeof PROJECT_TYPES)[number]

export interface Project {
  id: string
  created_at: string
  updated_at: string
  user_id: string

  name: string
  project_code: string
  customer_id: string
  source_lead_id?: string | null

  project_type: ProjectType
  site_address: string
  description: string | null

  contract_value: number
  start_date: string | null
  planned_completion_date: string | null
  actual_completion_date: string | null

  status: ProjectStatus
  notes: string | null

  // Joined relations
  customer?: {
    id: string
    name: string
    phone: string
  }
}

export type ProjectInsert = Omit<Project, 'id' | 'created_at' | 'updated_at' | 'user_id' | 'customer'>

export type ProjectUpdate = Partial<ProjectInsert>
