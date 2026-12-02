import { useState, useEffect, useCallback, useMemo } from 'react'
import {
  CheckSquare,
  Clock,
  CalendarOff,
  History,
  LogIn,
  LogOut,
  Check,
  X,
  AlertCircle,
} from 'lucide-react'
import { PageHeader } from '../components/PageHeader'
import { useAuth } from '../context/useAuth'
import { useProjects } from '../hooks/useProjects'
import { useActiveTeamDirectory } from '../hooks/useProjectWork'
import { TASK_STATUSES, type TaskStatus } from '../types/project'
import {
  ATTENDANCE_STATUSES,
  LEAVE_TYPES,
  type AttendanceRecord,
  type AttendanceStatus,
  type AuditLogEntry,
  type LeaveRequest,
  type LeaveType,
} from '../types/org'
import {
  fetchAttendanceRecords,
  upsertMyAttendance,
  fetchLeaveRequests,
  submitLeaveRequest,
  updateLeaveStatus,
  fetchWorkspaceTasks,
  updateWorkspaceTaskStatus,
  fetchAuditActivityLogs,
  type RoleTaskWithProject,
} from '../services/orgService'
import { computeLeaveDays, computeWorkHoursLabel } from '../lib/orgUtils'

type WorkforceTab = 'tasks' | 'attendance' | 'leave' | 'activity'

function getTodayIso(): string {
  return new Date().toISOString().split('T')[0]
}

export function TeamWorkforcePage() {
  const { user, role, isSuperAdmin } = useAuth()
  const { projects } = useProjects()
  const { staff: teamDirectory } = useActiveTeamDirectory()

  const isLeadership = Boolean(
    isSuperAdmin || role === 'operations_manager' || role === 'project_manager'
  )
  const canApproveLeave = Boolean(isSuperAdmin || role === 'operations_manager')
  const canViewAudit = Boolean(
    isSuperAdmin || role === 'operations_manager' || role === 'accountant'
  )

  const [activeTab, setActiveTab] = useState<WorkforceTab>('tasks')
  const [onlyMyTasks, setOnlyMyTasks] = useState(true)
  const [tasks, setTasks] = useState<RoleTaskWithProject[]>([])
  const [attendance, setAttendance] = useState<AttendanceRecord[]>([])
  const [leaves, setLeaves] = useState<LeaveRequest[]>([])
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  // Attendance composer state
  const [attStatus, setAttStatus] = useState<AttendanceStatus>('Work From Site')
  const [attProjectId, setAttProjectId] = useState('')
  const [attNotes, setAttNotes] = useState('')

  // Leave form state
  const [leaveType, setLeaveType] = useState<LeaveType>('Casual')
  const [leaveStart, setLeaveStart] = useState(() => getTodayIso())
  const [leaveEnd, setLeaveEnd] = useState(() => getTodayIso())
  const [leaveReason, setLeaveReason] = useState('')

  const reloadAll = useCallback(async () => {
    setLoading(true)
    setError(null)
    const [taskRes, attRes, leaveRes, logRes] = await Promise.all([
      fetchWorkspaceTasks(onlyMyTasks && user ? user.id : undefined),
      fetchAttendanceRecords(),
      fetchLeaveRequests(),
      canViewAudit ? fetchAuditActivityLogs(80) : Promise.resolve({ data: [] as AuditLogEntry[], error: null }),
    ])
    if (taskRes.data) setTasks(taskRes.data)
    if (attRes.data) setAttendance(attRes.data)
    if (leaveRes.data) setLeaves(leaveRes.data)
    if (logRes.data) setAuditLogs(logRes.data)
    setError(taskRes.error || attRes.error || leaveRes.error || logRes.error)
    setLoading(false)
  }, [onlyMyTasks, user, canViewAudit])

  useEffect(() => {
    let cancelled = false
    Promise.all([
      fetchWorkspaceTasks(onlyMyTasks && user ? user.id : undefined),
      fetchAttendanceRecords(),
      fetchLeaveRequests(),
      canViewAudit ? fetchAuditActivityLogs(80) : Promise.resolve({ data: [] as AuditLogEntry[], error: null }),
    ]).then(([taskRes, attRes, leaveRes, logRes]) => {
      if (cancelled) return
      if (taskRes.data) setTasks(taskRes.data)
      if (attRes.data) setAttendance(attRes.data)
      if (leaveRes.data) setLeaves(leaveRes.data)
      if (logRes.data) setAuditLogs(logRes.data)
      setError(taskRes.error || attRes.error || leaveRes.error || logRes.error)
      setLoading(false)
    })
    return () => {
      cancelled = true
    }
  }, [onlyMyTasks, user, canViewAudit])

  const staffNameMap = useMemo(() => {
    const map = new Map<string, string>()
    teamDirectory.forEach((m) => map.set(m.id, m.full_name))
    return map
  }, [teamDirectory])

  const todayIso = getTodayIso()
  const myTodayAttendance = useMemo(
    () => attendance.find((a) => a.user_id === user?.id && a.attendance_date === todayIso) || null,
    [attendance, user?.id, todayIso]
  )

  async function handleCheckInOut(action: 'check_in' | 'check_out') {
    setBusy(true)
    setError(null)
    const res = await upsertMyAttendance({
      attendanceDate: todayIso,
      status: attStatus,
      projectId: attProjectId || null,
      action,
      notes: attNotes,
    })
    setBusy(false)
    if (res.error) {
      setError(res.error)
      return
    }
    await reloadAll()
  }

  async function handleLeaveSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (leaveReason.trim().length < 3) {
      setError('Enter a brief reason for your leave application.')
      return
    }
    setBusy(true)
    setError(null)
    const res = await submitLeaveRequest({
      leaveType,
      startDate: leaveStart,
      endDate: leaveEnd,
      reason: leaveReason,
    })
    setBusy(false)
    if (res.error) {
      setError(res.error)
      return
    }
    setLeaveReason('')
    await reloadAll()
  }

  async function handleLeaveDecision(id: string, status: 'Approved' | 'Rejected' | 'Cancelled') {
    setBusy(true)
    const res = await updateLeaveStatus(id, status)
    setBusy(false)
    if (res.error) setError(res.error)
    await reloadAll()
  }

  return (
    <>
      <PageHeader
        title="Workforce, Tasks, Attendance & Activity"
        description="Role-based project task assignments, daily check-in/out attendance, leave approvals, and audit trails."
      />

      {error && (
        <div className="mb-4 p-3.5 bg-amber-50 border border-amber-200 rounded-lg text-xs text-amber-900 flex items-center gap-2">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Navigation Tabs */}
      <div className="flex flex-wrap items-center gap-1 bg-gray-100 p-1 rounded-lg mb-5 w-fit">
        <button
          type="button"
          onClick={() => setActiveTab('tasks')}
          className={`px-3.5 py-2 text-xs font-semibold rounded-md inline-flex items-center gap-1.5 ${
            activeTab === 'tasks' ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-600'
          }`}
        >
          <CheckSquare className="h-3.5 w-3.5" />
          Assigned Tasks ({tasks.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('attendance')}
          className={`px-3.5 py-2 text-xs font-semibold rounded-md inline-flex items-center gap-1.5 ${
            activeTab === 'attendance' ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-600'
          }`}
        >
          <Clock className="h-3.5 w-3.5" />
          Attendance ({attendance.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('leave')}
          className={`px-3.5 py-2 text-xs font-semibold rounded-md inline-flex items-center gap-1.5 ${
            activeTab === 'leave' ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-600'
          }`}
        >
          <CalendarOff className="h-3.5 w-3.5" />
          Leave Requests ({leaves.filter((l) => l.status === 'Pending').length} pending)
        </button>
        {canViewAudit && (
          <button
            type="button"
            onClick={() => setActiveTab('activity')}
            className={`px-3.5 py-2 text-xs font-semibold rounded-md inline-flex items-center gap-1.5 ${
              activeTab === 'activity' ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-600'
            }`}
          >
            <History className="h-3.5 w-3.5" />
            Activity Logs ({auditLogs.length})
          </button>
        )}
      </div>

      {/* 1. Role-Based Tasks */}
      {activeTab === 'tasks' && (
        <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
          <div className="px-4 py-3 border-b border-gray-200 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-gray-900">Actionable Project Tasks</h3>
              <p className="text-xs text-gray-500">Update your site engineering and operational tasks directly.</p>
            </div>
            {isLeadership && (
              <div className="inline-flex rounded-lg bg-gray-100 p-0.5 text-xs">
                <button
                  type="button"
                  onClick={() => setOnlyMyTasks(true)}
                  className={`px-3 py-1 rounded font-semibold ${onlyMyTasks ? 'bg-white text-gray-900 shadow-xs' : 'text-gray-600'}`}
                >
                  My Tasks
                </button>
                <button
                  type="button"
                  onClick={() => setOnlyMyTasks(false)}
                  className={`px-3 py-1 rounded font-semibold ${!onlyMyTasks ? 'bg-white text-gray-900 shadow-xs' : 'text-gray-600'}`}
                >
                  All Staff Tasks
                </button>
              </div>
            )}
          </div>

          {tasks.length === 0 && !loading ? (
            <div className="p-8 text-center text-xs text-gray-500">
              No tasks assigned yet. Open any project&apos;s Task Board to assign deliverables.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-gray-50 text-[11px] uppercase text-gray-500 border-b">
                  <tr>
                    <th className="py-2.5 px-3">Project</th>
                    <th className="py-2.5 px-3">Task</th>
                    <th className="py-2.5 px-3">Assignee</th>
                    <th className="py-2.5 px-3">Priority</th>
                    <th className="py-2.5 px-3">Due Date</th>
                    <th className="py-2.5 px-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {tasks.map((t) => (
                    <tr key={t.id} className="hover:bg-gray-50/50">
                      <td className="py-2.5 px-3 font-mono font-semibold text-primary-900">
                        {t.project?.project_code || 'Project'}
                      </td>
                      <td className="py-2.5 px-3 font-medium text-gray-900">{t.title}</td>
                      <td className="py-2.5 px-3 text-gray-600">
                        {t.assigned_to ? staffNameMap.get(t.assigned_to) || 'Staff' : 'Unassigned'}
                      </td>
                      <td className="py-2.5 px-3">{t.priority}</td>
                      <td className="py-2.5 px-3 text-gray-500">
                        {t.due_date ? new Date(t.due_date).toLocaleDateString('en-IN') : '—'}
                      </td>
                      <td className="py-2.5 px-3">
                        <select
                          value={t.status}
                          onChange={async (e) => {
                            await updateWorkspaceTaskStatus(t.id, e.target.value as TaskStatus)
                            await reloadAll()
                          }}
                          className="text-xs rounded border border-gray-300 bg-white px-2 py-1"
                        >
                          {TASK_STATUSES.map((st) => (
                            <option key={st} value={st}>
                              {st}
                            </option>
                          ))}
                        </select>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* 2. Attendance Check-In / Out & Register */}
      {activeTab === 'attendance' && (
        <div className="space-y-5">
          <div className="bg-white rounded-xl border border-gray-200 p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-bold text-gray-900">
                  Today&apos;s Attendance ({new Date(todayIso).toLocaleDateString('en-IN')})
                </h3>
                <p className="text-xs text-gray-500">
                  {myTodayAttendance?.check_in_time
                    ? `Checked in at ${new Date(myTodayAttendance.check_in_time).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}${
                        myTodayAttendance.check_out_time
                          ? ` · Checked out at ${new Date(myTodayAttendance.check_out_time).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}`
                          : ' (Active Shift)'
                      }`
                    : 'Record your daily check-in from office or site.'}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => handleCheckInOut('check_in')}
                  className="px-3.5 py-2 text-xs font-semibold text-white bg-emerald-700 rounded-lg hover:bg-emerald-800 inline-flex items-center gap-1.5 disabled:opacity-50"
                >
                  <LogIn className="h-3.5 w-3.5" />
                  {myTodayAttendance?.check_in_time ? 'Update Check-In' : 'Check In Now'}
                </button>
                <button
                  type="button"
                  disabled={busy || !myTodayAttendance?.check_in_time}
                  onClick={() => handleCheckInOut('check_out')}
                  className="px-3.5 py-2 text-xs font-semibold text-gray-800 bg-gray-100 border border-gray-300 rounded-lg hover:bg-gray-200 inline-flex items-center gap-1.5 disabled:opacity-40"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  Check Out
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
              <div>
                <label className="block font-medium text-gray-600 mb-1">Work Location / Status</label>
                <select
                  value={attStatus}
                  onChange={(e) => setAttStatus(e.target.value as AttendanceStatus)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg"
                >
                  {ATTENDANCE_STATUSES.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-medium text-gray-600 mb-1">Assigned Site (Optional)</label>
                <select
                  value={attProjectId}
                  onChange={(e) => setAttProjectId(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg"
                >
                  <option value="">Head Office — Guwahati</option>
                  {projects.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.project_code} — {p.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-medium text-gray-600 mb-1">Shift Note</label>
                <input
                  type="text"
                  value={attNotes}
                  onChange={(e) => setAttNotes(e.target.value)}
                  placeholder="Optional site visit or task note"
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg"
                />
              </div>
            </div>
          </div>

          <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
            <div className="px-4 py-3 border-b border-gray-200">
              <h4 className="text-sm font-bold text-gray-900">Attendance Register</h4>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-gray-50 text-[11px] uppercase text-gray-500 border-b">
                  <tr>
                    <th className="py-2.5 px-3">Date</th>
                    <th className="py-2.5 px-3">Staff Member</th>
                    <th className="py-2.5 px-3">Status</th>
                    <th className="py-2.5 px-3">Location / Site</th>
                    <th className="py-2.5 px-3">Hours Logged</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {attendance.map((rec) => (
                    <tr key={rec.id} className="hover:bg-gray-50/50">
                      <td className="py-2.5 px-3 text-gray-500">
                        {new Date(rec.attendance_date).toLocaleDateString('en-IN')}
                      </td>
                      <td className="py-2.5 px-3 font-semibold text-gray-900">
                        {staffNameMap.get(rec.user_id) || 'Team Member'}
                      </td>
                      <td className="py-2.5 px-3">
                        <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-800">
                          {rec.status}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-gray-600">
                        {rec.project ? `${rec.project.project_code} — ${rec.project.name}` : 'Office / General'}
                      </td>
                      <td className="py-2.5 px-3 font-mono text-gray-700">
                        {computeWorkHoursLabel(rec.check_in_time, rec.check_out_time)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* 3. Leave Applications */}
      {activeTab === 'leave' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          <form
            onSubmit={handleLeaveSubmit}
            className="bg-white rounded-xl border border-gray-200 p-5 space-y-3 text-xs h-fit"
          >
            <h3 className="text-sm font-bold text-gray-900">Apply for Leave</h3>
            <div>
              <label className="block font-medium text-gray-700 mb-1">Leave Type</label>
              <select
                value={leaveType}
                onChange={(e) => setLeaveType(e.target.value as LeaveType)}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg"
              >
                {LEAVE_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t} Leave
                  </option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block font-medium text-gray-700 mb-1">From *</label>
                <input
                  type="date"
                  required
                  value={leaveStart}
                  onChange={(e) => setLeaveStart(e.target.value)}
                  className="w-full px-2.5 py-2 border border-gray-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block font-medium text-gray-700 mb-1">To *</label>
                <input
                  type="date"
                  required
                  value={leaveEnd}
                  onChange={(e) => setLeaveEnd(e.target.value)}
                  className="w-full px-2.5 py-2 border border-gray-300 rounded-lg"
                />
              </div>
            </div>
            <p className="text-[11px] text-gray-500">
              Total Duration: <strong>{computeLeaveDays(leaveStart, leaveEnd)} day(s)</strong>
            </p>
            <div>
              <label className="block font-medium text-gray-700 mb-1">Reason *</label>
              <textarea
                rows={3}
                required
                value={leaveReason}
                onChange={(e) => setLeaveReason(e.target.value)}
                placeholder="Medical, family commitment, or personal leave details..."
                className="w-full px-3 py-2 border border-gray-300 rounded-lg"
              />
            </div>
            <button
              type="submit"
              disabled={busy}
              className="w-full py-2 bg-primary-950 text-white rounded-lg font-semibold hover:bg-primary-900 disabled:opacity-50"
            >
              {busy ? 'Submitting...' : 'Submit Leave Application'}
            </button>
          </form>

          <div className="lg:col-span-2 bg-white rounded-xl border border-gray-200 overflow-hidden">
            <div className="px-4 py-3 border-b border-gray-200">
              <h3 className="text-sm font-bold text-gray-900">Leave Requests & Approvals</h3>
            </div>
            {leaves.length === 0 ? (
              <div className="p-8 text-center text-xs text-gray-400">No leave requests found.</div>
            ) : (
              <div className="divide-y divide-gray-100">
                {leaves.map((lv) => (
                  <div key={lv.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-bold text-gray-900">
                          {staffNameMap.get(lv.user_id) || 'Staff Member'}
                        </span>
                        <span className="px-2 py-0.5 rounded-full bg-gray-100 text-gray-700 font-medium">
                          {lv.leave_type}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded-full font-semibold ${
                            lv.status === 'Approved'
                              ? 'bg-emerald-100 text-emerald-800'
                              : lv.status === 'Rejected'
                              ? 'bg-red-100 text-red-800'
                              : lv.status === 'Cancelled'
                              ? 'bg-gray-100 text-gray-600'
                              : 'bg-amber-100 text-amber-800'
                          }`}
                        >
                          {lv.status}
                        </span>
                      </div>
                      <p className="text-gray-600 mt-1">
                        {new Date(lv.start_date).toLocaleDateString('en-IN')} →{' '}
                        {new Date(lv.end_date).toLocaleDateString('en-IN')} (
                        {computeLeaveDays(lv.start_date, lv.end_date)} days) · {lv.reason}
                      </p>
                    </div>

                    {lv.status === 'Pending' && (
                      <div className="flex items-center gap-1.5 shrink-0">
                        {canApproveLeave && (
                          <>
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => handleLeaveDecision(lv.id, 'Approved')}
                              className="px-2.5 py-1.5 rounded bg-emerald-600 text-white font-semibold hover:bg-emerald-700 inline-flex items-center gap-1"
                            >
                              <Check className="h-3.5 w-3.5" />
                              Approve
                            </button>
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => handleLeaveDecision(lv.id, 'Rejected')}
                              className="px-2.5 py-1.5 rounded bg-rose-600 text-white font-semibold hover:bg-rose-700 inline-flex items-center gap-1"
                            >
                              <X className="h-3.5 w-3.5" />
                              Reject
                            </button>
                          </>
                        )}
                        {lv.user_id === user?.id && (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => handleLeaveDecision(lv.id, 'Cancelled')}
                            className="px-2.5 py-1.5 rounded border border-gray-300 text-gray-700 hover:bg-gray-50"
                          >
                            Cancel
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* 4. Immutable Activity Logs */}
      {activeTab === 'activity' && canViewAudit && (
        <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
          <div className="px-4 py-3 border-b border-gray-200">
            <h3 className="text-sm font-bold text-gray-900">Immutable Audit & Activity Logs</h3>
            <p className="text-xs text-gray-500">
              System-recorded sensitive actions (RBAC approvals, financial vouchers, lead conversions, advance adjustments, wastage logs).
            </p>
          </div>
          {auditLogs.length === 0 ? (
            <div className="p-8 text-center text-xs text-gray-400">No audit log events recorded yet.</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-gray-50 text-[11px] uppercase text-gray-500 border-b">
                  <tr>
                    <th className="py-2.5 px-3">Timestamp</th>
                    <th className="py-2.5 px-3">Actor</th>
                    <th className="py-2.5 px-3">Action</th>
                    <th className="py-2.5 px-3">Domain</th>
                    <th className="py-2.5 px-3">Summary</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {auditLogs.map((log) => (
                    <tr key={log.id} className="hover:bg-gray-50/50">
                      <td className="py-2.5 px-3 text-gray-500 whitespace-nowrap">
                        {new Date(log.created_at).toLocaleString('en-IN', {
                          day: '2-digit',
                          month: 'short',
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </td>
                      <td className="py-2.5 px-3 font-medium text-gray-800">
                        {log.actor_id ? staffNameMap.get(log.actor_id) || 'Staff' : 'System'}
                      </td>
                      <td className="py-2.5 px-3 font-mono text-[11px] font-semibold text-primary-900">
                        {log.action}
                      </td>
                      <td className="py-2.5 px-3 capitalize text-gray-600">{log.entity_type}</td>
                      <td className="py-2.5 px-3 text-gray-700">{log.summary || '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </>
  )
}
