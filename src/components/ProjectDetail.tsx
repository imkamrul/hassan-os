import { useState } from 'react'
import {
  Building2, MapPin, Calendar, IndianRupee, ArrowLeft, Edit, Trash2, Clock, CheckCircle2, User,
  HardHat, Plus, AlertCircle, Phone, X, Users, ListChecks, Kanban, Wallet, CloudSun
} from 'lucide-react'
import { formatWorkflowLabel, type Project } from '../types/project'
import { ROLE_LABELS } from '../types/profile'
import type { Contractor, ProjectContractorInsert, RateUnit, AssignmentStatus } from '../types/contractor'
import type { Invoice, Payment } from '../types/payment'
import { Link } from 'react-router-dom'
import { useAuth } from '../context/useAuth'
import { useProjectAssignments, useAssignmentMutations, useContractors } from '../hooks/useContractors'
import { useProjectWork } from '../hooks/useProjectWork'
import { useFinanceData } from '../hooks/useFinanceData'
import { useSiteReports } from '../hooks/useSiteReports'
import { allocateProjectStaff, removeProjectStaff } from '../services/projectWorkService'
import { ProjectMilestonesTimeline } from './ProjectMilestonesTimeline'
import { ProjectTaskBoard } from './ProjectTaskBoard'
import { ProjectFinanceLedger } from './ProjectFinanceLedger'
import { FinanceDocumentModal } from './FinanceDocumentModal'
import { SiteReportsList } from './SiteReportsList'
import { SiteReportComposerModal } from './SiteReportComposerModal'

interface ProjectDetailProps {
  project: Project
  onEdit: () => void
  onDelete: () => void
  onBack: () => void
  deleting: boolean
}

function statusBadge(status: string) {
  switch (status) {
    case 'In Progress': return 'bg-blue-100 text-blue-800'
    case 'Approved': return 'bg-emerald-100 text-emerald-800'
    case 'Completed': return 'bg-green-100 text-green-800'
    case 'Planning': return 'bg-amber-100 text-amber-800'
    case 'Quotation': return 'bg-violet-100 text-violet-800'
    case 'On Hold': return 'bg-orange-100 text-orange-800'
    case 'Cancelled': return 'bg-red-100 text-red-800'
    default: return 'bg-gray-100 text-gray-800'
  }
}

function formatCurrency(n: number): string {
  return `₹${n.toLocaleString('en-IN')}`
}

function formatDate(d: string | null): string {
  if (!d) return '—'
  return new Date(d).toLocaleDateString('en-IN', {
    year: 'numeric', month: 'short', day: 'numeric',
  })
}

export function ProjectDetail({ project, onEdit, onDelete, onBack, deleting }: ProjectDetailProps) {
  const { role, canViewFinancials, canManageFinancials } = useAuth()
  const { assignments, loading: assignmentsLoading, reload: reloadAssignments } = useProjectAssignments(project.id)
  const { contractors } = useContractors({ isActive: true })
  const { assign, update: updateAssignment, remove: removeAssignment, saving: assignmentActionLoading, error: assignmentMutationError } = useAssignmentMutations()
  const {
    milestones,
    tasks,
    staffAllocations,
    teamDirectory,
    reload: reloadProjectWork,
  } = useProjectWork(project.id)
  const {
    payments: finPayments,
    expenses: finExpenses,
    invoices: finInvoices,
    allocations: finAllocations,
    reload: reloadFinance,
  } = useFinanceData(project.id, canViewFinancials)
  const { reports: siteReports, reload: reloadSiteReports } = useSiteReports(project.id)

  const [activeTab, setActiveTab] = useState<'overview' | 'milestones' | 'tasks' | 'reports' | 'finance'>('overview')
  const [showSiteReportComposer, setShowSiteReportComposer] = useState(false)
  const canSubmitSiteReport = Boolean(
    role && ['super_admin', 'operations_manager', 'project_manager', 'civil_engineer', 'site_supervisor'].includes(role)
  )
  const canDeleteSiteReport = Boolean(role && ['super_admin', 'operations_manager'].includes(role))
  const [previewInvoice, setPreviewInvoice] = useState<Invoice | null>(null)
  const [previewPayment, setPreviewPayment] = useState<Payment | null>(null)

  const [showStaffModal, setShowStaffModal] = useState(false)
  const [selectedStaffUserId, setSelectedStaffUserId] = useState('')
  const [allocatedRole, setAllocatedRole] = useState('Site Engineer')
  const [staffBusy, setStaffBusy] = useState(false)
  const [staffError, setStaffError] = useState<string | null>(null)

  const completedMilestones = milestones.filter((m) => m.status === 'Completed').length
  const overallProgress = milestones.length > 0
    ? Math.round((completedMilestones / milestones.length) * 100)
    : (project.progress_pct ?? 0)

  const [showAssignModal, setShowAssignModal] = useState(false)
  const [selectedContractorId, setSelectedContractorId] = useState('')
  const [assignedRole, setAssignedRole] = useState('')
  const [agreedRate, setAgreedRate] = useState<string>('')
  const [rateUnit, setRateUnit] = useState<RateUnit>('per_day')
  const [assignStartDate, setAssignStartDate] = useState(() => new Date().toISOString().split('T')[0])
  const [assignNotes, setAssignNotes] = useState('')
  const [assignError, setAssignError] = useState<string | null>(null)

  const handleOpenAssignModal = () => {
    setSelectedContractorId('')
    setAssignedRole('')
    setAgreedRate('')
    setRateUnit('per_day')
    setAssignStartDate(new Date().toISOString().split('T')[0])
    setAssignNotes('')
    setAssignError(null)
    setShowAssignModal(true)
  }

  const handleAssignContractor = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!selectedContractorId) {
      setAssignError('Please select a contractor / mason.')
      return
    }

    setAssignError(null)
    const payload: ProjectContractorInsert = {
      project_id: project.id,
      contractor_id: selectedContractorId,
      role_on_project: assignedRole.trim() || 'Contractor / Mason',
      agreed_rate: agreedRate ? parseFloat(agreedRate) : null,
      rate_unit: agreedRate ? rateUnit : null,
      start_date: assignStartDate || null,
      end_date: null,
      status: 'active',
      notes: assignNotes.trim() || null,
    }

    const res = await assign(payload)
    if (!res) {
      setAssignError(assignmentMutationError || 'Failed to assign contractor. Please check if contractor is already actively assigned.')
    } else {
      setShowAssignModal(false)
      reloadAssignments()
    }
  }

  const handleStatusChange = async (assignmentId: string, newStatus: AssignmentStatus) => {
    await updateAssignment(assignmentId, { status: newStatus })
    reloadAssignments()
  }

  const handleRemoveAssignment = async (assignmentId: string) => {
    if (window.confirm('Remove this contractor assignment from the project?')) {
      await removeAssignment(assignmentId)
      reloadAssignments()
    }
  }

  const handleAllocateStaff = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!selectedStaffUserId) {
      setStaffError('Please select a staff member.')
      return
    }
    setStaffBusy(true)
    setStaffError(null)
    const { error } = await allocateProjectStaff({
      project_id: project.id,
      user_id: selectedStaffUserId,
      allocated_role: allocatedRole.trim() || 'Site Engineer',
    })
    setStaffBusy(false)
    if (error) {
      setStaffError(error)
      return
    }
    setSelectedStaffUserId('')
    setAllocatedRole('Site Engineer')
    setShowStaffModal(false)
    reloadProjectWork()
  }

  const handleRemoveStaff = async (allocationId: string) => {
    if (!window.confirm('Remove this team member from the project site?')) return
    setStaffBusy(true)
    await removeProjectStaff(allocationId)
    setStaffBusy(false)
    reloadProjectWork()
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <button
            onClick={onBack}
            className="p-1.5 rounded-lg hover:bg-gray-100 transition-colors"
            aria-label="Go back"
          >
            <ArrowLeft className="h-5 w-5 text-gray-600" />
          </button>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-2xl font-bold text-gray-900">{project.name}</h1>
              <span className="text-xs font-mono font-bold bg-gray-100 text-gray-700 px-2 py-0.5 rounded">
                {project.project_code}
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-2 mt-1">
              <span className={`inline-block px-2.5 py-0.5 rounded-full text-xs font-semibold ${statusBadge(project.status)}`}>
                {project.status}
              </span>
              <span className="text-xs text-gray-500 capitalize">
                Type: {project.project_type}
              </span>
              <span className="text-xs font-medium bg-indigo-50 text-indigo-700 px-2 py-0.5 rounded-full">
                {formatWorkflowLabel(project.service_workflow)}
              </span>
              <span className="text-xs font-semibold bg-emerald-50 text-emerald-700 px-2 py-0.5 rounded-full">
                {overallProgress}% Complete
              </span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={onEdit}
            className="px-3 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors inline-flex items-center gap-1.5"
          >
            <Edit className="h-4 w-4" />
            Edit
          </button>
          <button
            onClick={onDelete}
            disabled={deleting}
            className="px-3 py-2 text-sm font-medium text-red-700 bg-white border border-red-300 rounded-lg hover:bg-red-50 transition-colors inline-flex items-center gap-1.5 disabled:opacity-50"
          >
            <Trash2 className="h-4 w-4" />
            {deleting ? 'Deleting...' : 'Delete'}
          </button>
        </div>
      </div>

      {/* Phase 2 Navigation Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-gray-200 pb-2">
        <button
          type="button"
          onClick={() => setActiveTab('overview')}
          className={`px-3.5 py-2 rounded-lg text-sm font-semibold inline-flex items-center gap-2 transition-colors ${
            activeTab === 'overview'
              ? 'bg-primary-950 text-white'
              : 'text-gray-600 hover:bg-gray-100'
          }`}
        >
          <Building2 className="h-4 w-4" />
          Overview & Crew
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('milestones')}
          className={`px-3.5 py-2 rounded-lg text-sm font-semibold inline-flex items-center gap-2 transition-colors ${
            activeTab === 'milestones'
              ? 'bg-primary-950 text-white'
              : 'text-gray-600 hover:bg-gray-100'
          }`}
        >
          <ListChecks className="h-4 w-4" />
          Milestones & Timeline
          <span className={`text-xs px-1.5 py-0.5 rounded-full ${activeTab === 'milestones' ? 'bg-white/20 text-white' : 'bg-gray-200 text-gray-700'}`}>
            {milestones.length}
          </span>
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('tasks')}
          className={`px-3.5 py-2 rounded-lg text-sm font-semibold inline-flex items-center gap-2 transition-colors ${
            activeTab === 'tasks'
              ? 'bg-primary-950 text-white'
              : 'text-gray-600 hover:bg-gray-100'
          }`}
        >
          <Kanban className="h-4 w-4" />
          Task Board
          <span className={`text-xs px-1.5 py-0.5 rounded-full ${activeTab === 'tasks' ? 'bg-white/20 text-white' : 'bg-gray-200 text-gray-700'}`}>
            {tasks.length}
          </span>
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('reports')}
          className={`px-3.5 py-2 rounded-lg text-sm font-semibold inline-flex items-center gap-2 transition-colors ${
            activeTab === 'reports'
              ? 'bg-primary-950 text-white'
              : 'text-gray-600 hover:bg-gray-100'
          }`}
        >
          <CloudSun className="h-4 w-4" />
          Site Reports
          <span className={`text-xs px-1.5 py-0.5 rounded-full ${activeTab === 'reports' ? 'bg-white/20 text-white' : 'bg-gray-200 text-gray-700'}`}>
            {siteReports.length}
          </span>
        </button>
        {canViewFinancials && (
          <button
            type="button"
            onClick={() => setActiveTab('finance')}
            className={`px-3.5 py-2 rounded-lg text-sm font-semibold inline-flex items-center gap-2 transition-colors ${
              activeTab === 'finance'
                ? 'bg-primary-950 text-white'
                : 'text-gray-600 hover:bg-gray-100'
            }`}
          >
            <Wallet className="h-4 w-4" />
            Finance & Ledger
          </button>
        )}
      </div>

      {activeTab === 'milestones' && (
        <ProjectMilestonesTimeline
          projectId={project.id}
          serviceWorkflow={project.service_workflow}
          milestones={milestones}
          onReload={reloadProjectWork}
        />
      )}

      {activeTab === 'tasks' && (
        <ProjectTaskBoard
          projectId={project.id}
          tasks={tasks}
          milestones={milestones}
          teamDirectory={teamDirectory}
          onReload={reloadProjectWork}
        />
      )}

      {activeTab === 'reports' && (
        <div className="space-y-4">
          <div className="bg-white rounded-xl border border-gray-200 p-4 flex items-center justify-between">
            <div>
              <h2 className="text-base font-bold text-gray-900">Daily Site Reports · {project.project_code}</h2>
              <p className="text-xs text-gray-500">Weather, crew counts, materials used, blockers, and timestamped site photos.</p>
            </div>
            {canSubmitSiteReport && (
              <button
                type="button"
                onClick={() => setShowSiteReportComposer(true)}
                className="px-3.5 py-2 text-xs font-semibold text-white bg-primary-950 rounded-lg hover:bg-primary-900 inline-flex items-center gap-1.5"
              >
                <Plus className="h-4 w-4" />
                Submit Report
              </button>
            )}
          </div>
          <SiteReportsList
            reports={siteReports}
            canDelete={canDeleteSiteReport}
            onReload={reloadSiteReports}
          />
          <SiteReportComposerModal
            open={showSiteReportComposer}
            projects={[project]}
            fixedProjectId={project.id}
            onClose={() => setShowSiteReportComposer(false)}
            onCreated={reloadSiteReports}
          />
        </div>
      )}

      {activeTab === 'finance' && canViewFinancials && (
        <>
          <ProjectFinanceLedger
            project={project}
            payments={finPayments}
            invoices={finInvoices}
            expenses={finExpenses}
            allocations={finAllocations}
            canManageFinancials={canManageFinancials}
            onReload={reloadFinance}
            onPrintInvoice={(inv) => setPreviewInvoice(inv)}
            onPrintPayment={(pay) => setPreviewPayment(pay)}
          />
          <FinanceDocumentModal
            invoice={previewInvoice}
            payment={previewPayment}
            onClose={() => {
              setPreviewInvoice(null)
              setPreviewPayment(null)
            }}
          />
        </>
      )}

      {activeTab === 'overview' && (
        <>
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Customer & Location */}
        <div className="bg-white rounded-xl border border-gray-200 p-5">
          <h2 className="text-sm font-semibold text-gray-500 uppercase tracking-wider mb-4">Client & Site</h2>
          <dl className="space-y-3">
            <div className="flex items-start gap-3">
              <User className="h-4 w-4 text-gray-400 mt-0.5 shrink-0" />
              <div>
                <dt className="text-xs text-gray-400">Customer</dt>
                <dd className="text-sm font-medium text-primary-700">
                  {project.customer ? (
                    <Link to="/customers" className="hover:underline">
                      {project.customer.name} ({project.customer.phone})
                    </Link>
                  ) : (
                    '—'
                  )}
                </dd>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <MapPin className="h-4 w-4 text-gray-400 mt-0.5 shrink-0" />
              <div>
                <dt className="text-xs text-gray-400">Site Location</dt>
                <dd className="text-sm text-gray-900">{project.site_address}</dd>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <Building2 className="h-4 w-4 text-gray-400 mt-0.5 shrink-0" />
              <div>
                <dt className="text-xs text-gray-400">Scope Description</dt>
                <dd className="text-sm text-gray-700">{project.description || 'No scope details recorded.'}</dd>
              </div>
            </div>
          </dl>
        </div>

        {/* Financial & Execution Progress */}
        <div className="bg-white rounded-xl border border-gray-200 p-5">
          <h2 className="text-sm font-semibold text-gray-500 uppercase tracking-wider mb-4">Execution & Contract</h2>
          <dl className="space-y-3">
            {canViewFinancials && (
              <div className="flex items-start gap-3">
                <IndianRupee className="h-4 w-4 text-emerald-600 mt-0.5 shrink-0" />
                <div>
                  <dt className="text-xs text-gray-400">Contract Value</dt>
                  <dd className="text-xl font-bold text-gray-900">{formatCurrency(project.contract_value)}</dd>
                </div>
              </div>
            )}

            <div className="flex items-start gap-3">
              <Clock className="h-4 w-4 text-gray-400 mt-0.5 shrink-0" />
              <div>
                <dt className="text-xs text-gray-400">Current Phase</dt>
                <dd className="text-sm font-medium text-gray-900">{project.status}</dd>
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between text-xs text-gray-500 mb-1">
                <span>Milestone Progress</span>
                <span className="font-semibold text-gray-900">{overallProgress}%</span>
              </div>
              <div className="h-2 bg-gray-100 rounded-full overflow-hidden">
                <div
                  className="h-full bg-emerald-600 rounded-full transition-all"
                  style={{ width: `${overallProgress}%` }}
                />
              </div>
            </div>
          </dl>
        </div>

        {/* Timeline */}
        <div className="bg-white rounded-xl border border-gray-200 p-5">
          <h2 className="text-sm font-semibold text-gray-500 uppercase tracking-wider mb-4">Timeline</h2>
          <dl className="space-y-3">
            <div className="flex items-start gap-3">
              <Calendar className="h-4 w-4 text-gray-400 mt-0.5 shrink-0" />
              <div>
                <dt className="text-xs text-gray-400">Start Date</dt>
                <dd className="text-sm font-medium text-gray-900">{formatDate(project.start_date)}</dd>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <Calendar className="h-4 w-4 text-gray-400 mt-0.5 shrink-0" />
              <div>
                <dt className="text-xs text-gray-400">Planned Completion</dt>
                <dd className="text-sm font-medium text-gray-900">{formatDate(project.planned_completion_date)}</dd>
              </div>
            </div>

            {project.actual_completion_date && (
              <div className="flex items-start gap-3">
                <CheckCircle2 className="h-4 w-4 text-emerald-600 mt-0.5 shrink-0" />
                <div>
                  <dt className="text-xs text-gray-400">Actual Completion</dt>
                  <dd className="text-sm font-medium text-emerald-700">{formatDate(project.actual_completion_date)}</dd>
                </div>
              </div>
            )}
          </dl>
        </div>
      </div>

      {/* Notes */}
      {project.notes && (
        <div className="bg-white rounded-xl border border-gray-200 p-5">
          <h2 className="text-sm font-semibold text-gray-500 uppercase tracking-wider mb-3">Project Notes</h2>
          <p className="text-sm text-gray-700 whitespace-pre-wrap">{project.notes}</p>
        </div>
      )}

      {/* Site Team Allocations (Internal Engineers & Supervisors) */}
      <div className="bg-white rounded-xl border border-gray-200 p-5">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <Users className="h-5 w-5 text-primary-700" />
            <h2 className="text-base font-bold text-gray-900">Site Team Allocations</h2>
            <span className="text-xs bg-primary-50 text-primary-700 font-semibold px-2 py-0.5 rounded-full">
              {staffAllocations.length}
            </span>
          </div>
          <button
            type="button"
            onClick={() => {
              setStaffError(null)
              setShowStaffModal(true)
            }}
            className="px-3 py-1.5 text-xs font-medium text-white bg-primary-950 rounded-lg hover:bg-primary-900 transition-colors inline-flex items-center gap-1.5"
          >
            <Plus className="h-3.5 w-3.5" />
            Allocate Staff
          </button>
        </div>

        {staffAllocations.length === 0 ? (
          <div className="py-6 text-center bg-gray-50 rounded-lg border border-dashed border-gray-200">
            <p className="text-sm font-medium text-gray-700">No internal site staff allocated yet</p>
            <p className="text-xs text-gray-500 mt-1">
              Allocate project managers, civil engineers, or site supervisors to grant project access under RLS.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {staffAllocations.map((allocation) => {
              const member = teamDirectory.find((u) => u.id === allocation.user_id)
              return (
                <div
                  key={allocation.id}
                  className="flex items-center justify-between gap-2 p-3 rounded-lg border border-gray-200 bg-gray-50/60"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-gray-900 truncate">
                      {member?.full_name || 'Assigned Team Member'}
                    </p>
                    <p className="text-xs text-gray-500 truncate">
                      {allocation.allocated_role}
                      {member ? ` · ${ROLE_LABELS[member.role] || member.role}` : ''}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleRemoveStaff(allocation.id)}
                    disabled={staffBusy}
                    className="text-xs text-red-600 hover:text-red-800 px-2 py-1 rounded hover:bg-red-50 transition-colors shrink-0 disabled:opacity-50"
                  >
                    Remove
                  </button>
                </div>
              )
            })}
          </div>
        )}
      </div>

      {/* Assigned Contractors / Masons Section */}
      <div className="bg-white rounded-xl border border-gray-200 p-5">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <HardHat className="h-5 w-5 text-amber-600" />
            <h2 className="text-base font-bold text-gray-900">Assigned Contractors & Masons</h2>
            <span className="text-xs bg-amber-100 text-amber-800 font-semibold px-2 py-0.5 rounded-full">
              {assignments.length}
            </span>
          </div>
          <button
            onClick={handleOpenAssignModal}
            className="px-3 py-1.5 text-xs font-medium text-white bg-primary-950 rounded-lg hover:bg-primary-900 transition-colors inline-flex items-center gap-1.5"
          >
            <Plus className="h-3.5 w-3.5" />
            Assign Contractor
          </button>
        </div>

        {assignmentsLoading ? (
          <div className="py-8 text-center text-sm text-gray-500">Loading assigned contractors...</div>
        ) : assignments.length === 0 ? (
          <div className="py-8 text-center bg-gray-50 rounded-lg border border-dashed border-gray-200">
            <HardHat className="h-8 w-8 text-gray-400 mx-auto mb-2" />
            <p className="text-sm font-medium text-gray-700">No contractors or masons assigned yet</p>
            <p className="text-xs text-gray-500 mt-1">Assign trade specialists or labor gangs to track work on this site.</p>
            <button
              onClick={handleOpenAssignModal}
              className="mt-3 px-3 py-1.5 text-xs font-medium text-primary-700 bg-primary-50 rounded-lg hover:bg-primary-100 transition-colors"
            >
              Assign First Contractor
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-gray-50 text-xs uppercase text-gray-500 border-b border-gray-200">
                <tr>
                  <th className="py-2.5 px-3 font-semibold">Contractor / Mason</th>
                  <th className="py-2.5 px-3 font-semibold">Trade / Entity</th>
                  <th className="py-2.5 px-3 font-semibold">Role on Site</th>
                  <th className="py-2.5 px-3 font-semibold">Agreed Rate</th>
                  <th className="py-2.5 px-3 font-semibold">Status</th>
                  <th className="py-2.5 px-3 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {assignments.map((assignment) => {
                  const c = assignment.contractor
                  return (
                    <tr key={assignment.id} className="hover:bg-gray-50/50">
                      <td className="py-3 px-3">
                        <div className="font-semibold text-gray-900">
                          {c ? (
                            <Link to="/contractors" className="hover:underline text-primary-700">
                              {c.name}
                            </Link>
                          ) : (
                            'Unknown Contractor'
                          )}
                        </div>
                        {c?.phone && (
                          <div className="text-xs text-gray-500 flex items-center gap-1 mt-0.5">
                            <Phone className="h-3 w-3" />
                            {c.phone}
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-3">
                        <span className="text-xs font-medium capitalize bg-gray-100 text-gray-700 px-2 py-0.5 rounded">
                          {c?.trade || 'General'}
                        </span>
                        <span className="text-[11px] text-gray-400 block capitalize mt-0.5">
                          {c?.entity_type}
                        </span>
                      </td>
                      <td className="py-3 px-3 text-sm text-gray-700">
                        {assignment.role_on_project || '—'}
                      </td>
                      <td className="py-3 px-3 text-sm text-gray-900 font-mono">
                        {assignment.agreed_rate
                          ? `₹${assignment.agreed_rate.toLocaleString('en-IN')}${assignment.rate_unit ? ` / ${assignment.rate_unit.replace('_', ' ')}` : ''}`
                          : '—'}
                      </td>
                      <td className="py-3 px-3">
                        <select
                          value={assignment.status}
                          disabled={assignmentActionLoading}
                          onChange={(e) => handleStatusChange(assignment.id, e.target.value as AssignmentStatus)}
                          className="text-xs font-medium rounded border border-gray-200 bg-white py-1 px-2 focus:ring-1 focus:ring-primary-950 focus:border-primary-950 capitalize"
                        >
                          <option value="assigned">Assigned</option>
                          <option value="active">Active</option>
                          <option value="completed">Completed</option>
                          <option value="terminated">Terminated</option>
                        </select>
                      </td>
                      <td className="py-3 px-3 text-right">
                        <button
                          onClick={() => handleRemoveAssignment(assignment.id)}
                          disabled={assignmentActionLoading}
                          className="text-xs text-red-600 hover:text-red-800 p-1 rounded hover:bg-red-50 transition-colors"
                          title="Remove assignment"
                        >
                          Remove
                        </button>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Assign Contractor Modal */}
      {showAssignModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs">
          <div className="bg-white rounded-xl shadow-xl border border-gray-200 w-full max-w-lg overflow-hidden animate-in fade-in zoom-in-95 duration-100">
            <div className="flex items-center justify-between px-5 py-4 border-b border-gray-200 bg-gray-50">
              <h3 className="text-base font-bold text-gray-900 flex items-center gap-2">
                <HardHat className="h-5 w-5 text-amber-600" />
                Assign Contractor to Project
              </h3>
              <button
                onClick={() => setShowAssignModal(false)}
                className="p-1 rounded-lg text-gray-400 hover:text-gray-600 hover:bg-gray-200 transition-colors"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleAssignContractor} className="p-5 space-y-4">
              {assignError && (
                <div className="p-3 bg-red-50 border border-red-200 text-red-700 text-xs rounded-lg flex items-start gap-2">
                  <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                  <span>{assignError}</span>
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-gray-700 uppercase tracking-wider mb-1">
                  Contractor / Mason <span className="text-red-500">*</span>
                </label>
                <select
                  value={selectedContractorId}
                  onChange={(e) => {
                    const cid = e.target.value
                    setSelectedContractorId(cid)
                    const found = contractors.find((c: Contractor) => c.id === cid)
                    if (found && !agreedRate && found.rate_amount) {
                      setAgreedRate(found.rate_amount.toString())
                      if (found.rate_unit) setRateUnit(found.rate_unit)
                    }
                  }}
                  required
                  className="w-full text-sm rounded-lg border border-gray-300 p-2.5 focus:ring-2 focus:ring-primary-950 focus:border-primary-950"
                >
                  <option value="">Select an active contractor or mason...</option>
                  {contractors.map((c: Contractor) => (
                    <option key={c.id} value={c.id}>
                      {c.name} — {c.trade} ({c.entity_type})
                    </option>
                  ))}
                </select>
                {contractors.length === 0 && (
                  <p className="text-xs text-amber-600 mt-1">
                    No active contractors found. Create contractors first in the Contractors directory.
                  </p>
                )}
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-700 uppercase tracking-wider mb-1">
                  Role / Scope on Site
                </label>
                <input
                  type="text"
                  value={assignedRole}
                  onChange={(e) => setAssignedRole(e.target.value)}
                  placeholder="e.g. Head Mason, Wiring supervisor, Tiling contractor"
                  className="w-full text-sm rounded-lg border border-gray-300 p-2.5 focus:ring-2 focus:ring-primary-950"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-gray-700 uppercase tracking-wider mb-1">
                    Agreed Rate (₹)
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={agreedRate}
                    onChange={(e) => setAgreedRate(e.target.value)}
                    placeholder="0.00"
                    className="w-full text-sm rounded-lg border border-gray-300 p-2.5 focus:ring-2 focus:ring-primary-950"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-700 uppercase tracking-wider mb-1">
                    Rate Unit
                  </label>
                  <select
                    value={rateUnit}
                    onChange={(e) => setRateUnit(e.target.value as RateUnit)}
                    className="w-full text-sm rounded-lg border border-gray-300 p-2.5 focus:ring-2 focus:ring-primary-950"
                  >
                    <option value="per_day">Per Day (Daily)</option>
                    <option value="per_sqft">Per Sq. Ft.</option>
                    <option value="per_hour">Per Hour</option>
                    <option value="lumpsum">Lump Sum (Fixed)</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-700 uppercase tracking-wider mb-1">
                  Start Date
                </label>
                <input
                  type="date"
                  value={assignStartDate}
                  onChange={(e) => setAssignStartDate(e.target.value)}
                  className="w-full text-sm rounded-lg border border-gray-300 p-2.5 focus:ring-2 focus:ring-primary-950"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-700 uppercase tracking-wider mb-1">
                  Assignment Notes
                </label>
                <textarea
                  rows={2}
                  value={assignNotes}
                  onChange={(e) => setAssignNotes(e.target.value)}
                  placeholder="Specific scope agreements, advance given, or supervision terms..."
                  className="w-full text-sm rounded-lg border border-gray-300 p-2.5 focus:ring-2 focus:ring-primary-950"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-gray-200">
                <button
                  type="button"
                  onClick={() => setShowAssignModal(false)}
                  className="px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={assignmentActionLoading}
                  className="px-4 py-2 text-sm font-medium text-white bg-primary-950 rounded-lg hover:bg-primary-900 transition-colors disabled:opacity-50"
                >
                  {assignmentActionLoading ? 'Saving...' : 'Assign to Site'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Allocate Internal Staff Modal */}
      {showStaffModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs">
          <div className="bg-white rounded-xl shadow-xl border border-gray-200 w-full max-w-md overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4 border-b border-gray-200 bg-gray-50">
              <h3 className="text-base font-bold text-gray-900 flex items-center gap-2">
                <Users className="h-5 w-5 text-primary-700" />
                Allocate Staff to Project
              </h3>
              <button
                type="button"
                onClick={() => setShowStaffModal(false)}
                className="p-1 rounded-lg text-gray-400 hover:text-gray-600 hover:bg-gray-200"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleAllocateStaff} className="p-5 space-y-4">
              {staffError && (
                <div className="p-3 bg-red-50 border border-red-200 text-red-700 text-xs rounded-lg flex items-center gap-2">
                  <AlertCircle className="h-4 w-4 shrink-0" />
                  <span>{staffError}</span>
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-gray-700 uppercase tracking-wider mb-1">
                  Team Member <span className="text-red-500">*</span>
                </label>
                <select
                  required
                  value={selectedStaffUserId}
                  onChange={(e) => setSelectedStaffUserId(e.target.value)}
                  className="w-full text-sm rounded-lg border border-gray-300 p-2.5 focus:ring-2 focus:ring-primary-950"
                >
                  <option value="">Select active staff member...</option>
                  {teamDirectory.map((member) => (
                    <option key={member.id} value={member.id}>
                      {member.full_name} — {member.designation || ROLE_LABELS[member.role] || member.role}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-700 uppercase tracking-wider mb-1">
                  Site Role
                </label>
                <input
                  type="text"
                  value={allocatedRole}
                  onChange={(e) => setAllocatedRole(e.target.value)}
                  placeholder="e.g. Site Engineer, Project Manager, Supervisor"
                  className="w-full text-sm rounded-lg border border-gray-300 p-2.5 focus:ring-2 focus:ring-primary-950"
                />
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-gray-200">
                <button
                  type="button"
                  onClick={() => setShowStaffModal(false)}
                  className="px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={staffBusy}
                  className="px-4 py-2 text-sm font-semibold text-white bg-primary-950 rounded-lg hover:bg-primary-900 disabled:opacity-50"
                >
                  {staffBusy ? 'Allocating...' : 'Allocate Staff'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
        </>
      )}

      {/* Metadata */}
      <div className="text-xs text-gray-400 flex flex-wrap gap-4">
        <span>Created: {formatDate(project.created_at)}</span>
        <span>Updated: {formatDate(project.updated_at)}</span>
        <span className="font-mono">ID: {project.id.slice(0, 8)}</span>
      </div>
    </div>
  )
}
