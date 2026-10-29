import { useState } from 'react'
import {
  Wrench, Phone, Mail, MapPin, IndianRupee, ArrowLeft, Edit, Trash2, FolderKanban, Plus, X, AlertCircle,
} from 'lucide-react'
import type { Contractor, ProjectContractor, ProjectContractorInsert, RateUnit, AssignmentStatus } from '../types/contractor'
import { ASSIGNMENT_STATUSES, RATE_UNITS } from '../types/contractor'
import { Link } from 'react-router-dom'
import { useContractorAssignments, useAssignmentMutations } from '../hooks/useContractors'
import { useProjects } from '../hooks/useProjects'
import { ConfirmDialog } from './ConfirmDialog'

interface ContractorDetailProps {
  contractor: Contractor
  onEdit: () => void
  onDelete: () => void
  onBack: () => void
  deleting: boolean
}

function formatCurrency(n: number | null, unit: string | null) {
  if (n === null) return 'Not specified'
  const u = unit ? ` / ${unit.replace('_', ' ')}` : ''
  return `₹${n.toLocaleString('en-IN')}${u}`
}

function formatDate(d: string | null) {
  if (!d) return '—'
  return new Date(d).toLocaleDateString('en-IN', {
    day: 'numeric', month: 'short', year: 'numeric',
  })
}

export function ContractorDetail({ contractor, onEdit, onDelete, onBack, deleting }: ContractorDetailProps) {
  const { assignments, loading: assignmentsLoading, reload } = useContractorAssignments(contractor.id)
  const { projects } = useProjects()
  const { assign, remove, saving: assignmentSaving } = useAssignmentMutations()

  const [showAssignModal, setShowAssignModal] = useState(false)
  const [deleteAssignTarget, setDeleteAssignTarget] = useState<ProjectContractor | null>(null)
  const [assignError, setAssignError] = useState<string | null>(null)

  const [formProjectId, setFormProjectId] = useState('')
  const [formRole, setFormRole] = useState(contractor.trade || 'Masonry Lead')
  const [formRate, setFormRate] = useState<number | null>(contractor.rate_amount)
  const [formRateUnit, setFormRateUnit] = useState<RateUnit>(contractor.rate_unit || 'per_day')
  const [formStartDate, setFormStartDate] = useState(() => new Date().toISOString().split('T')[0])
  const [formStatus, setFormStatus] = useState<AssignmentStatus>('active')

  // Resolve districts array from either contractor.service_districts or contractor.service_area
  const districts: string[] = contractor.service_districts && contractor.service_districts.length > 0
    ? contractor.service_districts
    : contractor.service_area
      ? contractor.service_area.split(',').map((s) => s.trim()).filter(Boolean)
      : []

  async function handleAssignSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!formProjectId) {
      setAssignError('Please select a project')
      return
    }
    setAssignError(null)

    const payload: ProjectContractorInsert = {
      project_id: formProjectId,
      contractor_id: contractor.id,
      role_on_project: formRole,
      agreed_rate: formRate,
      rate_unit: formRateUnit,
      start_date: formStartDate || null,
      end_date: null,
      status: formStatus,
      notes: null,
    }

    const res = await assign(payload)
    if (res) {
      setShowAssignModal(false)
      reload()
    } else {
      setAssignError('Failed to assign. Ensure the contractor is not already actively assigned to this project.')
    }
  }

  async function handleRemoveAssignment() {
    if (!deleteAssignTarget) return
    const success = await remove(deleteAssignTarget.id)
    if (success) {
      setDeleteAssignTarget(null)
      reload()
    }
  }

  const specializationDisplay = contractor.trade === 'Other — Specify' && contractor.trade_other
    ? `${contractor.trade_other} (Other)`
    : contractor.trade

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
              <h1 className="text-xl font-bold text-gray-900">{contractor.name}</h1>
              <span className={`text-xs font-semibold px-2.5 py-0.5 rounded-full ${
                contractor.is_active ? 'bg-emerald-100 text-emerald-800' : 'bg-gray-100 text-gray-700'
              }`}>
                {contractor.is_active ? 'Active & Available' : 'Inactive'}
              </span>
              <span className="text-xs text-gray-400 capitalize bg-gray-50 border border-gray-200 px-2 py-0.5 rounded-full">
                {contractor.entity_type}
              </span>
            </div>
            <div className="flex items-center gap-2 mt-1 text-xs text-gray-500">
              <span className="font-medium text-primary-900">{specializationDisplay}</span>
              <span>•</span>
              <span>Registered on {formatDate(contractor.created_at)}</span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => setShowAssignModal(true)}
            className="px-3.5 py-2 text-sm font-medium text-white bg-primary-950 rounded-lg hover:bg-primary-900 transition-colors inline-flex items-center gap-1.5 shadow-sm"
          >
            <FolderKanban className="h-4 w-4" />
            Assign to Project
          </button>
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
            Delete
          </button>
        </div>
      </div>

      {/* Info Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {/* Contact & Base */}
        <div className="bg-white rounded-xl border border-gray-200 p-5">
          <h2 className="text-sm font-semibold text-gray-500 uppercase tracking-wider mb-4">Contact & Location</h2>
          <dl className="space-y-3">
            <div className="flex items-start gap-3">
              <Phone className="h-4 w-4 text-gray-400 mt-0.5 shrink-0" />
              <div>
                <dt className="text-xs text-gray-400">Phone</dt>
                <dd className="text-sm font-medium text-gray-900">{contractor.phone}</dd>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <Mail className="h-4 w-4 text-gray-400 mt-0.5 shrink-0" />
              <div>
                <dt className="text-xs text-gray-400">Email</dt>
                <dd className="text-sm text-gray-900">{contractor.email || '—'}</dd>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <MapPin className="h-4 w-4 text-gray-400 mt-0.5 shrink-0" />
              <div>
                <dt className="text-xs text-gray-400">Base / Address</dt>
                <dd className="text-sm text-gray-900">{contractor.address || '—'}</dd>
              </div>
            </div>
          </dl>
        </div>

        {/* Trade & Standard Rates */}
        <div className="bg-white rounded-xl border border-gray-200 p-5">
          <h2 className="text-sm font-semibold text-gray-500 uppercase tracking-wider mb-4">Trade & Standard Rates</h2>
          <dl className="space-y-3">
            <div className="flex items-start gap-3">
              <Wrench className="h-4 w-4 text-primary-600 mt-0.5 shrink-0" />
              <div>
                <dt className="text-xs text-gray-400">Primary Specialization</dt>
                <dd className="text-sm font-semibold text-gray-900">{contractor.trade}</dd>
                {contractor.trade === 'Other — Specify' && contractor.trade_other && (
                  <p className="text-xs text-primary-800 font-medium mt-0.5">
                    Specified: {contractor.trade_other}
                  </p>
                )}
              </div>
            </div>

            <div className="flex items-start gap-3">
              <IndianRupee className="h-4 w-4 text-emerald-600 mt-0.5 shrink-0" />
              <div>
                <dt className="text-xs text-gray-400">Standard Rate (1x Scale)</dt>
                <dd className="text-lg font-bold text-gray-900">
                  {formatCurrency(contractor.rate_amount, contractor.rate_unit)}
                </dd>
              </div>
            </div>
          </dl>
        </div>

        {/* Service Coverage / Districts */}
        <div className="bg-white rounded-xl border border-gray-200 p-5">
          <h2 className="text-sm font-semibold text-gray-500 uppercase tracking-wider mb-4">Service Area Districts</h2>
          {districts.length > 0 ? (
            <div className="flex flex-wrap gap-1.5">
              {districts.map((d) => (
                <span
                  key={d}
                  className="inline-flex items-center px-2.5 py-1 text-xs font-medium rounded-full bg-primary-50 text-primary-900 border border-primary-200"
                >
                  <MapPin className="h-3 w-3 mr-1 text-primary-700" />
                  {d}
                </span>
              ))}
            </div>
          ) : (
            <p className="text-sm text-gray-500 italic">No specific districts logged (all areas).</p>
          )}

          {contractor.notes && (
            <div className="mt-4 pt-3 border-t border-gray-100">
              <div className="text-xs text-gray-400 mb-1">Evaluation & Performance Notes</div>
              <p className="text-xs text-gray-700 whitespace-pre-wrap">{contractor.notes}</p>
            </div>
          )}
        </div>
      </div>

      {/* Project Assignments Section */}
      <div className="bg-white rounded-xl border border-gray-200 p-5 sm:p-6">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h2 className="text-base font-semibold text-gray-900">Assigned Construction Projects</h2>
            <p className="text-xs text-gray-500">History of construction sites where this mason or contractor was assigned.</p>
          </div>
          <button
            onClick={() => setShowAssignModal(true)}
            className="text-xs font-semibold text-primary-800 hover:text-primary-950 inline-flex items-center gap-1"
          >
            <Plus className="h-3.5 w-3.5" /> Assign to another site
          </button>
        </div>

        {assignmentsLoading ? (
          <p className="text-sm text-gray-500 py-4">Loading assigned sites...</p>
        ) : assignments.length === 0 ? (
          <div className="text-center py-8 bg-gray-50 rounded-lg border border-dashed border-gray-200">
            <FolderKanban className="h-8 w-8 text-gray-400 mx-auto mb-2" />
            <p className="text-sm font-medium text-gray-700">No active or past project assignments</p>
            <p className="text-xs text-gray-500 mt-0.5">Click "Assign to Project" above to allocate this contractor to a project site.</p>
          </div>
        ) : (
          <div className="divide-y divide-gray-100">
            {assignments.map((item) => (
              <div key={item.id} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <Link to="/projects" className="text-sm font-semibold text-primary-950 hover:underline">
                      {item.project?.name || 'Project Site'}
                    </Link>
                    <span className="text-[10px] font-mono text-gray-500 bg-gray-100 px-1.5 py-0.5 rounded">
                      {item.project?.project_code || 'CODE'}
                    </span>
                    <span className="text-xs px-2 py-0.5 rounded-full font-medium capitalize bg-blue-50 text-blue-700 border border-blue-200">
                      {item.status}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-gray-500 mt-1">
                    <span>Role: <strong>{item.role_on_project}</strong></span>
                    {item.agreed_rate && (
                      <span>Agreed: <strong>{formatCurrency(item.agreed_rate, item.rate_unit)}</strong></span>
                    )}
                    {item.start_date && (
                      <span>Start: {formatDate(item.start_date)}</span>
                    )}
                    {item.project?.site_address && (
                      <span>Site: {item.project.site_address}</span>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-2 self-end sm:self-center">
                  <button
                    onClick={() => setDeleteAssignTarget(item)}
                    className="p-1.5 rounded-lg text-gray-400 hover:text-red-600 hover:bg-red-50 transition-colors"
                    title="Remove assignment"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Assignment Modal */}
      {showAssignModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50">
          <div className="bg-white rounded-xl shadow-xl max-w-md w-full p-6 space-y-4">
            <div className="flex items-center justify-between border-b pb-3">
              <h3 className="text-base font-semibold text-gray-900">Assign to Construction Site</h3>
              <button
                onClick={() => setShowAssignModal(false)}
                className="text-gray-400 hover:text-gray-600"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {assignError && (
              <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-xs text-red-700 flex items-start gap-2">
                <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                <span>{assignError}</span>
              </div>
            )}

            <form onSubmit={handleAssignSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-gray-700 mb-1">Target Project Site *</label>
                <select
                  required
                  value={formProjectId}
                  onChange={(e) => setFormProjectId(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-primary-500"
                >
                  <option value="">Select a project site...</option>
                  {projects.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} ({p.project_code}) — {p.status}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-gray-700 mb-1">Role / Responsibility on Site</label>
                <input
                  type="text"
                  required
                  value={formRole}
                  onChange={(e) => setFormRole(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm"
                  placeholder="e.g. Lead Mason, Tile Fitting Incharge"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-1">Agreed Rate (₹) [1x Scale]</label>
                  <input
                    type="number"
                    min="0"
                    step="1"
                    value={formRate ?? ''}
                    onChange={(e) => setFormRate(e.target.value ? Number(e.target.value) : null)}
                    placeholder="e.g. 500"
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-1">Rate Unit</label>
                  <select
                    value={formRateUnit}
                    onChange={(e) => setFormRateUnit(e.target.value as RateUnit)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm"
                  >
                    {RATE_UNITS.map((u) => (
                      <option key={u} value={u}>{u.replace('_', ' ').toUpperCase()}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-1">Mobilization / Start Date</label>
                  <input
                    type="date"
                    value={formStartDate}
                    onChange={(e) => setFormStartDate(e.target.value)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-1">Assignment Status</label>
                  <select
                    value={formStatus}
                    onChange={(e) => setFormStatus(e.target.value as AssignmentStatus)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm capitalize"
                  >
                    {ASSIGNMENT_STATUSES.map((st) => (
                      <option key={st} value={st}>{st}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t">
                <button
                  type="button"
                  onClick={() => setShowAssignModal(false)}
                  className="px-3.5 py-2 text-xs font-medium text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={assignmentSaving}
                  className="px-4 py-2 text-xs font-medium text-white bg-primary-950 rounded-lg hover:bg-primary-900 disabled:opacity-50"
                >
                  {assignmentSaving ? 'Assigning...' : 'Confirm Assignment'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Remove Assignment Confirm */}
      <ConfirmDialog
        open={Boolean(deleteAssignTarget)}
        title="Remove Project Assignment"
        message={`Remove assignment for project "${deleteAssignTarget?.project?.name}"? Past rate and timeline logs will be detached.`}
        confirmLabel="Remove Assignment"
        destructive
        loading={assignmentSaving}
        onConfirm={handleRemoveAssignment}
        onCancel={() => setDeleteAssignTarget(null)}
      />
    </div>
  )
}
