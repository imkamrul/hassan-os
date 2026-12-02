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

export const SERVICE_WORKFLOWS = [
  { value: 'turnkey', label: 'Full Turnkey Construction' },
  { value: 'building_construction', label: 'Building Construction (Civil/RCC)' },
  { value: 'drawing_only', label: 'House Planning & 2D/3D Drawings Only' },
  { value: 'structural_design', label: 'Structural Design & Analysis' },
  { value: 'estimation_boq', label: 'BOQ & Cost Estimation' },
  { value: 'renovation', label: 'Renovation & Remodelling' },
  { value: 'interior', label: 'Interior Design & Execution' },
  { value: 'consultancy', label: 'Site Supervision / Consultancy' },
] as const

export type ServiceWorkflow = (typeof SERVICE_WORKFLOWS)[number]['value']

export const MILESTONE_STATUSES = ['Pending', 'In Progress', 'Completed', 'Delayed'] as const
export type MilestoneStatus = (typeof MILESTONE_STATUSES)[number]

export const TASK_STATUSES = ['To Do', 'In Progress', 'Review', 'Done'] as const
export type TaskStatus = (typeof TASK_STATUSES)[number]

export const TASK_PRIORITIES = ['Low', 'Medium', 'High', 'Urgent'] as const
export type TaskPriority = (typeof TASK_PRIORITIES)[number]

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
  service_workflow?: ServiceWorkflow | null
  progress_pct?: number
  site_address: string
  description: string | null

  contract_value: number
  start_date: string | null
  planned_completion_date: string | null
  actual_completion_date: string | null

  status: ProjectStatus
  notes: string | null

  customer?: {
    id: string
    name: string
    phone: string
  }
}

export type ProjectInsert = Omit<Project, 'id' | 'created_at' | 'updated_at' | 'user_id' | 'customer'>
export type ProjectUpdate = Partial<ProjectInsert>

export interface ProjectMilestone {
  id: string
  created_at: string
  updated_at: string
  user_id: string
  project_id: string
  title: string
  description: string | null
  sequence_order: number
  due_date: string | null
  completed_date: string | null
  status: MilestoneStatus
  payment_percentage: number
}

export type ProjectMilestoneInsert = Omit<
  ProjectMilestone,
  'id' | 'created_at' | 'updated_at' | 'user_id'
>
export type ProjectMilestoneUpdate = Partial<ProjectMilestoneInsert>

export interface ProjectTask {
  id: string
  created_at: string
  updated_at: string
  user_id: string
  project_id: string
  milestone_id: string | null
  title: string
  description: string | null
  assigned_to: string | null
  priority: TaskPriority
  status: TaskStatus
  due_date: string | null
}

export type ProjectTaskInsert = Omit<ProjectTask, 'id' | 'created_at' | 'updated_at' | 'user_id'>
export type ProjectTaskUpdate = Partial<ProjectTaskInsert>

export function formatWorkflowLabel(workflow?: string | null): string {
  const match = SERVICE_WORKFLOWS.find((w) => w.value === workflow)
  return match ? match.label : 'Full Turnkey Construction'
}

export function generateProjectCodeHint(existingCount = 0): string {
  const year = new Date().getFullYear()
  const seq = String(Math.max(1, existingCount + 1)).padStart(3, '0')
  return `HC-${year}-${seq}`
}

export function getDefaultMilestonesForWorkflow(
  workflow?: string | null
): Array<{ title: string; sequence_order: number; payment_percentage: number }> {
  if (workflow === 'drawing_only' || workflow === 'structural_design' || workflow === 'estimation_boq') {
    return [
      { title: 'Site Measurement & Client Brief', sequence_order: 1, payment_percentage: 20 },
      { title: 'Concept 2D Layout & Revisions', sequence_order: 2, payment_percentage: 25 },
      { title: '3D Elevation / Structural Analysis', sequence_order: 3, payment_percentage: 25 },
      { title: 'Working Drawings & BOQ Delivery', sequence_order: 4, payment_percentage: 30 },
    ]
  }
  if (workflow === 'renovation' || workflow === 'interior') {
    return [
      { title: 'Site Assessment & Scope Lock', sequence_order: 1, payment_percentage: 20 },
      { title: 'Civil Prep / Dismantling & Services', sequence_order: 2, payment_percentage: 25 },
      { title: 'Core Execution & Carpentry / Flooring', sequence_order: 3, payment_percentage: 35 },
      { title: 'Finishing, Fixtures & Handover', sequence_order: 4, payment_percentage: 20 },
    ]
  }
  if (workflow === 'consultancy') {
    return [
      { title: 'Initial Inspection & Technical Audit', sequence_order: 1, payment_percentage: 30 },
      { title: 'Periodic Site Supervision & Quality Checks', sequence_order: 2, payment_percentage: 50 },
      { title: 'Completion Sign-off Report', sequence_order: 3, payment_percentage: 20 },
    ]
  }
  return [
    { title: 'Booking, Layout & Soil Verification', sequence_order: 1, payment_percentage: 15 },
    { title: 'Excavation, Foundation & Plinth Beam', sequence_order: 2, payment_percentage: 20 },
    { title: 'RCC Columns, Beams & Slab Casting', sequence_order: 3, payment_percentage: 25 },
    { title: 'Brickwork, Concealed Electrical & Plumbing', sequence_order: 4, payment_percentage: 20 },
    { title: 'Plastering, Tiles, Paint & Final Handover', sequence_order: 5, payment_percentage: 20 },
  ]
}
