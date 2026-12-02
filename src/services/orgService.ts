import { supabase, isSupabaseConfigured } from '../lib/supabase'
import { sanitizeServiceError } from '../lib/postgrest'
import { normalizeRole, type Profile } from '../types/profile'
import type { Project, ProjectMilestone, ProjectTask, TaskStatus } from '../types/project'
import type { Invoice, Payment } from '../types/payment'
import type { DailySiteReport } from '../types/siteReport'
import type { Customer } from '../types/customer'
import type {
  AttendanceRecord,
  AttendanceStatus,
  AuditLogEntry,
  DocumentFolder,
  LeaveRequest,
  LeaveStatus,
  LeaveType,
  NotificationItem,
  ProjectDocument,
} from '../types/org'

export interface ServiceResult<T> {
  data: T | null
  error: string | null
}

function notConfigured<T>(fallback: T | null = null): ServiceResult<T> {
  return {
    data: fallback,
    error: 'Supabase is not configured. Add credentials to .env and restart.',
  }
}

function isMissingPhase5Relation(err: { code?: string } | null): boolean {
  return Boolean(err && (err.code === '42P01' || err.code === 'PGRST205'))
}

// ----------------------------------------------------------------------------
// 1. Attendance & Leave Management
// ----------------------------------------------------------------------------

export async function fetchAttendanceRecords(
  dateFilter?: string
): Promise<ServiceResult<AttendanceRecord[]>> {
  if (!isSupabaseConfigured || !supabase) return notConfigured([])

  let q = supabase
    .from('employee_attendance')
    .select(`
      *,
      project:projects ( id, name, project_code )
    `)
    .order('attendance_date', { ascending: false })
    .limit(200)

  if (dateFilter) {
    q = q.eq('attendance_date', dateFilter)
  }

  const { data, error } = await q
  if (error) {
    if (isMissingPhase5Relation(error)) {
      return { data: [], error: 'Organization module requires Migration 021 in Supabase SQL Editor.' }
    }
    return { data: null, error: sanitizeServiceError(error, 'load attendance', 'OrgService') }
  }
  return { data: (data as AttendanceRecord[]) || [], error: null }
}

export async function upsertMyAttendance(params: {
  attendanceDate: string
  status: AttendanceStatus
  projectId?: string | null
  action: 'check_in' | 'check_out' | 'update'
  notes?: string
}): Promise<ServiceResult<AttendanceRecord>> {
  if (!isSupabaseConfigured || !supabase) return notConfigured()

  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { data: null, error: 'You must be signed in.' }

  const nowIso = new Date().toISOString()
  const payload: Record<string, unknown> = {
    user_id: user.id,
    attendance_date: params.attendanceDate,
    status: params.status,
    project_id: params.projectId || null,
    notes: params.notes?.trim() || null,
  }
  if (params.action === 'check_in') payload.check_in_time = nowIso
  if (params.action === 'check_out') payload.check_out_time = nowIso

  const { data, error } = await supabase
    .from('employee_attendance')
    .upsert(payload, { onConflict: 'user_id,attendance_date' })
    .select(`
      *,
      project:projects ( id, name, project_code )
    `)
    .single()

  if (error) {
    return { data: null, error: sanitizeServiceError(error, 'save attendance', 'OrgService') }
  }
  return { data: data as AttendanceRecord, error: null }
}

export async function fetchLeaveRequests(): Promise<ServiceResult<LeaveRequest[]>> {
  if (!isSupabaseConfigured || !supabase) return notConfigured([])

  const { data, error } = await supabase
    .from('leave_requests')
    .select('*')
    .order('created_at', { ascending: false })

  if (error) {
    if (isMissingPhase5Relation(error)) return { data: [], error: null }
    return { data: null, error: sanitizeServiceError(error, 'load leave requests', 'OrgService') }
  }
  return { data: (data as LeaveRequest[]) || [], error: null }
}

export async function submitLeaveRequest(params: {
  leaveType: LeaveType
  startDate: string
  endDate: string
  reason: string
}): Promise<ServiceResult<LeaveRequest>> {
  if (!isSupabaseConfigured || !supabase) return notConfigured()

  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { data: null, error: 'You must be signed in.' }

  const { data, error } = await supabase
    .from('leave_requests')
    .insert({
      user_id: user.id,
      leave_type: params.leaveType,
      start_date: params.startDate,
      end_date: params.endDate,
      reason: params.reason.trim(),
      status: 'Pending',
    })
    .select()
    .single()

  if (error) {
    return { data: null, error: sanitizeServiceError(error, 'submit leave request', 'OrgService') }
  }
  return { data: data as LeaveRequest, error: null }
}

export async function updateLeaveStatus(
  id: string,
  status: LeaveStatus,
  reviewNotes?: string
): Promise<ServiceResult<LeaveRequest>> {
  if (!isSupabaseConfigured || !supabase) return notConfigured()

  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { data: null, error: 'You must be signed in.' }

  const { data, error } = await supabase
    .from('leave_requests')
    .update({
      status,
      reviewed_by: status === 'Approved' || status === 'Rejected' ? user.id : null,
      reviewed_at: status === 'Approved' || status === 'Rejected' ? new Date().toISOString() : null,
      review_notes: reviewNotes?.trim() || null,
    })
    .eq('id', id)
    .select()
    .single()

  if (error) {
    return { data: null, error: sanitizeServiceError(error, 'update leave status', 'OrgService') }
  }
  return { data: data as LeaveRequest, error: null }
}

// ----------------------------------------------------------------------------
// 2. Cross-Project Tasks & Audit Activity Logs
// ----------------------------------------------------------------------------

export interface RoleTaskWithProject extends ProjectTask {
  project?: {
    id: string
    name: string
    project_code: string
  } | null
}

export async function fetchWorkspaceTasks(
  assignedUserId?: string
): Promise<ServiceResult<RoleTaskWithProject[]>> {
  if (!isSupabaseConfigured || !supabase) return notConfigured([])

  let q = supabase
    .from('project_tasks')
    .select(`
      *,
      project:projects ( id, name, project_code )
    `)
    .order('due_date', { ascending: true, nullsFirst: false })
    .order('created_at', { ascending: false })

  if (assignedUserId) {
    q = q.eq('assigned_to', assignedUserId)
  }

  const { data, error } = await q
  if (error) {
    if (isMissingPhase5Relation(error)) return { data: [], error: null }
    return { data: null, error: sanitizeServiceError(error, 'load role tasks', 'OrgService') }
  }
  return { data: (data as RoleTaskWithProject[]) || [], error: null }
}

export async function updateWorkspaceTaskStatus(
  taskId: string,
  status: TaskStatus
): Promise<ServiceResult<boolean>> {
  if (!isSupabaseConfigured || !supabase) return notConfigured(false)
  const { error } = await supabase.from('project_tasks').update({ status }).eq('id', taskId)
  if (error) {
    return { data: false, error: sanitizeServiceError(error, 'update task status', 'OrgService') }
  }
  return { data: true, error: null }
}

export async function fetchAuditActivityLogs(limit = 80): Promise<ServiceResult<AuditLogEntry[]>> {
  if (!isSupabaseConfigured || !supabase) return notConfigured([])

  const { data, error } = await supabase
    .from('audit_logs')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(limit)

  if (error) {
    if (error.code === '42501') {
      return { data: [], error: null }
    }
    return { data: null, error: sanitizeServiceError(error, 'load activity logs', 'OrgService') }
  }
  return { data: (data as AuditLogEntry[]) || [], error: null }
}

// ----------------------------------------------------------------------------
// 3. Document Vault (Organized by Customer / Project / FY + Versioning)
// ----------------------------------------------------------------------------

const ALLOWED_VAULT_TYPES = new Set([
  'application/pdf',
  'image/jpeg',
  'image/png',
  'image/webp',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'text/csv',
  'application/zip',
])
const MAX_VAULT_BYTES = 15 * 1024 * 1024

export async function fetchProjectDocuments(filters?: {
  projectId?: string
  customerId?: string
  financialYear?: string
}): Promise<ServiceResult<ProjectDocument[]>> {
  if (!isSupabaseConfigured || !supabase) return notConfigured([])

  let q = supabase
    .from('project_documents')
    .select(`
      *,
      customer:customers ( id, name ),
      project:projects ( id, name, project_code )
    `)
    .order('created_at', { ascending: false })

  if (filters?.projectId && filters.projectId !== 'all') {
    q = q.eq('project_id', filters.projectId)
  }
  if (filters?.customerId && filters.customerId !== 'all') {
    q = q.eq('customer_id', filters.customerId)
  }
  if (filters?.financialYear && filters.financialYear !== 'all') {
    q = q.eq('financial_year', filters.financialYear)
  }

  const { data, error } = await q
  if (error) {
    if (isMissingPhase5Relation(error)) {
      return { data: [], error: 'Document Vault requires Migration 021 in Supabase SQL Editor.' }
    }
    return { data: null, error: sanitizeServiceError(error, 'load documents', 'OrgService') }
  }
  return { data: (data as ProjectDocument[]) || [], error: null }
}

export async function uploadVaultDocument(params: {
  file: File
  title: string
  folderCategory: DocumentFolder
  financialYear: string
  projectId: string | null
  customerId: string | null
  documentGroupKey: string
  versionNumber: number
  clientVisible: boolean
  notes?: string
}): Promise<ServiceResult<ProjectDocument>> {
  if (!isSupabaseConfigured || !supabase) return notConfigured()

  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { data: null, error: 'You must be signed in.' }

  if (!ALLOWED_VAULT_TYPES.has(params.file.type)) {
    return {
      data: null,
      error: 'Unsupported document format. Upload PDF, JPG, PNG, WEBP, XLSX, DOCX, CSV, or ZIP.',
    }
  }
  if (params.file.size > MAX_VAULT_BYTES) {
    return { data: null, error: 'Document exceeds 15 MB maximum file size limit.' }
  }

  const folderScope = params.projectId || params.customerId || 'company'
  const safeName = params.file.name.replace(/[^a-zA-Z0-9._-]/g, '_')
  const storagePath = `${folderScope}/${params.financialYear.replace(/\s+/g, '')}/${Date.now()}_v${params.versionNumber}_${safeName}`

  const { error: uploadErr } = await supabase.storage
    .from('document-vault')
    .upload(storagePath, params.file, {
      contentType: params.file.type,
      upsert: false,
    })

  if (uploadErr) {
    return {
      data: null,
      error: sanitizeServiceError(uploadErr, 'upload document file', 'OrgService'),
    }
  }

  const { data, error } = await supabase
    .from('project_documents')
    .insert({
      user_id: user.id,
      customer_id: params.customerId,
      project_id: params.projectId,
      financial_year: params.financialYear,
      folder_category: params.folderCategory,
      title: params.title.trim(),
      document_group_key: params.documentGroupKey,
      version_number: params.versionNumber,
      is_latest: true,
      client_visible: params.clientVisible,
      storage_path: storagePath,
      file_name: params.file.name,
      mime_type: params.file.type,
      file_size_bytes: params.file.size,
      notes: params.notes?.trim() || null,
    })
    .select(`
      *,
      customer:customers ( id, name ),
      project:projects ( id, name, project_code )
    `)
    .single()

  if (error) {
    await supabase.storage.from('document-vault').remove([storagePath])
    return { data: null, error: sanitizeServiceError(error, 'save document metadata', 'OrgService') }
  }
  return { data: data as ProjectDocument, error: null }
}

export async function toggleDocumentClientVisible(
  id: string,
  clientVisible: boolean
): Promise<ServiceResult<ProjectDocument>> {
  if (!isSupabaseConfigured || !supabase) return notConfigured()

  const { data, error } = await supabase
    .from('project_documents')
    .update({ client_visible: clientVisible })
    .eq('id', id)
    .select()
    .single()

  if (error) {
    return { data: null, error: sanitizeServiceError(error, 'update document visibility', 'OrgService') }
  }
  return { data: data as ProjectDocument, error: null }
}

export async function getVaultDocumentSignedUrl(storagePath: string): Promise<ServiceResult<string>> {
  if (!isSupabaseConfigured || !supabase) return notConfigured()

  const { data, error } = await supabase.storage
    .from('document-vault')
    .createSignedUrl(storagePath, 300)

  if (error || !data?.signedUrl) {
    return { data: null, error: sanitizeServiceError(error, 'open vault document', 'OrgService') }
  }
  return { data: data.signedUrl, error: null }
}

export async function deleteProjectDocument(
  id: string,
  storagePath: string
): Promise<ServiceResult<boolean>> {
  if (!isSupabaseConfigured || !supabase) return notConfigured(false)

  const { error } = await supabase.from('project_documents').delete().eq('id', id)
  if (error) {
    return { data: false, error: sanitizeServiceError(error, 'delete document', 'OrgService') }
  }
  await supabase.storage.from('document-vault').remove([storagePath])
  return { data: true, error: null }
}

// ----------------------------------------------------------------------------
// 4. Event-Driven Notifications
// ----------------------------------------------------------------------------

export async function fetchNotifications(): Promise<ServiceResult<NotificationItem[]>> {
  if (!isSupabaseConfigured || !supabase) return notConfigured([])

  const { data, error } = await supabase
    .from('notifications')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(40)

  if (error) {
    if (isMissingPhase5Relation(error)) return { data: [], error: null }
    return { data: null, error: sanitizeServiceError(error, 'load notifications', 'OrgService') }
  }
  return { data: (data as NotificationItem[]) || [], error: null }
}

export async function syncDueNotifications(): Promise<void> {
  if (!isSupabaseConfigured || !supabase) return
  await supabase.rpc('refresh_due_notifications')
}

export async function markNotificationRead(id: string): Promise<ServiceResult<boolean>> {
  if (!isSupabaseConfigured || !supabase) return notConfigured(false)

  const { error } = await supabase
    .from('notifications')
    .update({ is_read: true, read_at: new Date().toISOString() })
    .eq('id', id)

  if (error) {
    return { data: false, error: sanitizeServiceError(error, 'mark notification read', 'OrgService') }
  }
  return { data: true, error: null }
}

export async function markAllNotificationsRead(ids: string[]): Promise<ServiceResult<boolean>> {
  if (!isSupabaseConfigured || !supabase || ids.length === 0) return { data: true, error: null }

  const { error } = await supabase
    .from('notifications')
    .update({ is_read: true, read_at: new Date().toISOString() })
    .in('id', ids)

  if (error) {
    return { data: false, error: sanitizeServiceError(error, 'mark notifications read', 'OrgService') }
  }
  return { data: true, error: null }
}

// ----------------------------------------------------------------------------
// 5. Secure Client Portal Linking & Snapshot
// ----------------------------------------------------------------------------

export async function fetchApprovedClientUsers(): Promise<ServiceResult<Profile[]>> {
  if (!isSupabaseConfigured || !supabase) return notConfigured([])

  const { data, error } = await supabase
    .from('profiles')
    .select('id, full_name, email, phone, role, status')
    .eq('status', 'active')
    .order('full_name', { ascending: true })

  if (error) {
    return { data: null, error: sanitizeServiceError(error, 'load client portal users', 'OrgService') }
  }

  const clientAccounts = ((data as Profile[]) || [])
    .map((p) => ({ ...p, role: normalizeRole(p.role) ?? p.role }))
    .filter((p) => p.role === 'client')
  return { data: clientAccounts, error: null }
}

export async function linkCustomerPortalUser(
  customerId: string,
  portalUserId: string | null
): Promise<ServiceResult<boolean>> {
  if (!isSupabaseConfigured || !supabase) return notConfigured(false)

  const { error } = await supabase
    .from('customers')
    .update({ portal_user_id: portalUserId || null })
    .eq('id', customerId)

  if (error) {
    return { data: false, error: sanitizeServiceError(error, 'link portal user', 'OrgService') }
  }
  return { data: true, error: null }
}

export interface ClientPortalSnapshot {
  customer: Customer | null
  projects: Project[]
  milestones: ProjectMilestone[]
  documents: ProjectDocument[]
  invoices: Invoice[]
  payments: Payment[]
  siteReports: DailySiteReport[]
}

export async function fetchClientPortalSnapshot(): Promise<ServiceResult<ClientPortalSnapshot>> {
  if (!isSupabaseConfigured || !supabase) {
    return notConfigured({
      customer: null,
      projects: [],
      milestones: [],
      documents: [],
      invoices: [],
      payments: [],
      siteReports: [],
    })
  }

  const [custRes, projRes, msRes, docRes, invRes, payRes, dsrRes] = await Promise.all([
    supabase.from('customers').select('*').limit(1).maybeSingle(),
    supabase.from('projects').select('*').order('created_at', { ascending: false }),
    supabase.from('project_milestones').select('*').order('sequence_order', { ascending: true }),
    supabase.from('project_documents').select('*').eq('client_visible', true).order('created_at', { ascending: false }),
    supabase.from('invoices').select('*, items:invoice_items (*)').order('issue_date', { ascending: false }),
    supabase.from('payments').select('*').order('payment_date', { ascending: false }),
    supabase.from('daily_site_reports').select('*').order('report_date', { ascending: false }).limit(20),
  ])

  const firstErr = custRes.error || projRes.error || msRes.error || docRes.error || invRes.error || payRes.error || dsrRes.error
  if (firstErr && isMissingPhase5Relation(firstErr)) {
    return {
      data: null,
      error: 'Client Portal requires Migration 021 in Supabase SQL Editor.',
    }
  }

  return {
    data: {
      customer: (custRes.data as Customer) || null,
      projects: (projRes.data as Project[]) || [],
      milestones: (msRes.data as ProjectMilestone[]) || [],
      documents: (docRes.data as ProjectDocument[]) || [],
      invoices: (invRes.data as Invoice[]) || [],
      payments: (payRes.data as Payment[]) || [],
      siteReports: (dsrRes.data as DailySiteReport[]) || [],
    },
    error: firstErr ? sanitizeServiceError(firstErr, 'load client portal', 'OrgService') : null,
  }
}
