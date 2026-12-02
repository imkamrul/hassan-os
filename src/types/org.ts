export const ATTENDANCE_STATUSES = [
  'Present',
  'Work From Site',
  'Half Day',
  'Absent',
  'On Leave',
] as const

export type AttendanceStatus = (typeof ATTENDANCE_STATUSES)[number]

export interface AttendanceRecord {
  id: string
  created_at: string
  updated_at: string
  user_id: string
  attendance_date: string
  status: AttendanceStatus
  check_in_time: string | null
  check_out_time: string | null
  project_id: string | null
  notes: string | null
  project?: {
    id: string
    name: string
    project_code: string
  } | null
}

export const LEAVE_TYPES = ['Casual', 'Sick', 'Earned', 'Unpaid'] as const
export type LeaveType = (typeof LEAVE_TYPES)[number]

export const LEAVE_STATUSES = ['Pending', 'Approved', 'Rejected', 'Cancelled'] as const
export type LeaveStatus = (typeof LEAVE_STATUSES)[number]

export interface LeaveRequest {
  id: string
  created_at: string
  updated_at: string
  user_id: string
  leave_type: LeaveType
  start_date: string
  end_date: string
  reason: string
  status: LeaveStatus
  reviewed_by: string | null
  reviewed_at: string | null
  review_notes: string | null
}

export interface AuditLogEntry {
  id: string
  created_at: string
  actor_id: string | null
  action: string
  entity_type: string
  entity_id: string | null
  summary: string | null
  metadata: Record<string, unknown> | null
}

export const DOCUMENT_FOLDERS = [
  'Drawings & Plans',
  'Agreements & Approvals',
  'BOQ & Estimates',
  'Invoices & Receipts',
  'Site Photos & Reports',
  'Handover & Compliance',
] as const

export type DocumentFolder = (typeof DOCUMENT_FOLDERS)[number]

export interface ProjectDocument {
  id: string
  created_at: string
  updated_at: string
  user_id: string
  customer_id: string | null
  project_id: string | null
  financial_year: string
  folder_category: DocumentFolder
  title: string
  document_group_key: string
  version_number: number
  is_latest: boolean
  client_visible: boolean
  storage_path: string
  file_name: string
  mime_type: string | null
  file_size_bytes: number | null
  notes: string | null
  customer?: {
    id: string
    name: string
  } | null
  project?: {
    id: string
    name: string
    project_code: string
  } | null
}

export type NotificationEventType =
  | 'NEW_LEAD'
  | 'OVERDUE_TASK'
  | 'LOW_STOCK'
  | 'PAYMENT_DUE'
  | 'LEAVE_REQUEST'
  | 'FOLLOW_UP_DUE'
  | 'CLIENT_DOC_SHARED'

export type NotificationSeverity = 'info' | 'warning' | 'critical'

export interface NotificationItem {
  id: string
  created_at: string
  user_id: string | null
  target_roles: string[] | null
  event_type: NotificationEventType
  severity: NotificationSeverity
  title: string
  message: string
  link_path: string | null
  entity_key: string | null
  is_read: boolean
  read_at: string | null
}
