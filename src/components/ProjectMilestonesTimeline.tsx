import { useState } from 'react'
import {
  CheckCircle2,
  Clock,
  AlertTriangle,
  Plus,
  Trash2,
  Sparkles,
  Calendar,
  AlertCircle,
} from 'lucide-react'
import {
  MILESTONE_STATUSES,
  formatWorkflowLabel,
  type MilestoneStatus,
  type ProjectMilestone,
} from '../types/project'
import {
  createMilestone,
  updateMilestone,
  deleteMilestone,
  seedWorkflowMilestones,
} from '../services/projectWorkService'

interface ProjectMilestonesTimelineProps {
  projectId: string
  serviceWorkflow?: string | null
  milestones: ProjectMilestone[]
  onReload: () => Promise<void> | void
}

function milestoneCircleStyle(status: MilestoneStatus): string {
  switch (status) {
    case 'Completed':
      return 'bg-emerald-600 text-white border-emerald-600'
    case 'In Progress':
      return 'bg-blue-600 text-white border-blue-600'
    case 'Delayed':
      return 'bg-red-600 text-white border-red-600'
    default:
      return 'bg-white text-gray-600 border-gray-300'
  }
}

function milestoneBadgeStyle(status: MilestoneStatus): string {
  switch (status) {
    case 'Completed':
      return 'bg-emerald-100 text-emerald-800'
    case 'In Progress':
      return 'bg-blue-100 text-blue-800'
    case 'Delayed':
      return 'bg-red-100 text-red-800'
    default:
      return 'bg-gray-100 text-gray-700'
  }
}

function formatDate(d: string | null): string {
  if (!d) return '—'
  return new Date(d).toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  })
}

function getTodayIsoDate(): string {
  return new Date().toISOString().split('T')[0]
}

export function ProjectMilestonesTimeline({
  projectId,
  serviceWorkflow,
  milestones,
  onReload,
}: ProjectMilestonesTimelineProps) {
  const [showAddForm, setShowAddForm] = useState(false)
  const [title, setTitle] = useState('')
  const [dueDate, setDueDate] = useState('')
  const [paymentPct, setPaymentPct] = useState('0')
  const [description, setDescription] = useState('')
  const [busy, setBusy] = useState(false)
  const [actionError, setActionError] = useState<string | null>(null)

  const totalCount = milestones.length
  const completedCount = milestones.filter((m) => m.status === 'Completed').length
  const computedPct = totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0

  async function handleSeedWorkflow() {
    setBusy(true)
    setActionError(null)
    const { error } = await seedWorkflowMilestones(projectId, serviceWorkflow)
    setBusy(false)
    if (error) {
      setActionError(error)
      return
    }
    await onReload()
  }

  async function handleCreateMilestone(e: React.FormEvent) {
    e.preventDefault()
    if (!title.trim()) {
      setActionError('Milestone title is required.')
      return
    }
    const parsedPayment = Number(paymentPct) || 0
    setBusy(true)
    setActionError(null)
    const nextOrder =
      milestones.length > 0
        ? Math.max(...milestones.map((m) => m.sequence_order)) + 1
        : 1
    const { error } = await createMilestone({
      project_id: projectId,
      title: title.trim(),
      description: description.trim() || null,
      sequence_order: nextOrder,
      due_date: dueDate || null,
      completed_date: null,
      status: 'Pending',
      payment_percentage: Math.min(100, Math.max(0, parsedPayment)),
    })
    setBusy(false)
    if (error) {
      setActionError(error)
      return
    }
    setTitle('')
    setDueDate('')
    setPaymentPct('0')
    setDescription('')
    setShowAddForm(false)
    await onReload()
  }

  async function handleStatusChange(milestone: ProjectMilestone, nextStatus: MilestoneStatus) {
    setBusy(true)
    setActionError(null)
    const { error } = await updateMilestone(milestone.id, {
      status: nextStatus,
      completed_date: nextStatus === 'Completed' ? getTodayIsoDate() : null,
    })
    setBusy(false)
    if (error) {
      setActionError(error)
      return
    }
    await onReload()
  }

  async function handleDelete(id: string) {
    setBusy(true)
    setActionError(null)
    const { error } = await deleteMilestone(id)
    setBusy(false)
    if (error) {
      setActionError(error)
      return
    }
    await onReload()
  }

  return (
    <div className="space-y-5">
      {/* Progress & Actions Card */}
      <div className="bg-white rounded-xl border border-gray-200 p-5">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-4">
          <div>
            <h2 className="text-base font-bold text-gray-900">Milestones & Visual Timeline</h2>
            <p className="text-xs text-gray-500 mt-0.5">
              Workflow: <span className="font-medium text-gray-700">{formatWorkflowLabel(serviceWorkflow)}</span> ·{' '}
              {completedCount} of {totalCount} phases completed
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {totalCount === 0 && (
              <button
                type="button"
                onClick={handleSeedWorkflow}
                disabled={busy}
                className="px-3 py-2 text-xs font-semibold text-indigo-700 bg-indigo-50 border border-indigo-200 rounded-lg hover:bg-indigo-100 transition-colors inline-flex items-center gap-1.5 disabled:opacity-50"
              >
                <Sparkles className="h-3.5 w-3.5" />
                Load Standard Workflow Milestones
              </button>
            )}
            <button
              type="button"
              onClick={() => setShowAddForm((prev) => !prev)}
              disabled={busy}
              className="px-3 py-2 text-xs font-semibold text-white bg-primary-950 rounded-lg hover:bg-primary-900 transition-colors inline-flex items-center gap-1.5 disabled:opacity-50"
            >
              <Plus className="h-3.5 w-3.5" />
              {showAddForm ? 'Close Form' : 'Add Milestone'}
            </button>
          </div>
        </div>

        {/* Visual Progress Bar */}
        <div className="flex items-center gap-3">
          <div className="flex-1 h-2.5 bg-gray-100 rounded-full overflow-hidden">
            <div
              className="h-full bg-emerald-600 rounded-full transition-all duration-300"
              style={{ width: `${computedPct}%` }}
            />
          </div>
          <span className="text-xs font-bold text-gray-700 w-12 text-right">{computedPct}%</span>
        </div>

        {actionError && (
          <div className="mt-4 p-3 rounded-lg bg-red-50 border border-red-200 text-red-700 text-xs flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{actionError}</span>
          </div>
        )}

        {/* Inline Add Milestone Form */}
        {showAddForm && (
          <form onSubmit={handleCreateMilestone} className="mt-4 pt-4 border-t border-gray-200 grid grid-cols-1 sm:grid-cols-4 gap-3">
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-gray-700 mb-1">Milestone Title *</label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Plinth Beam RCC Casting"
                className="w-full px-3 py-2 text-sm rounded-lg border border-gray-300 focus:outline-none focus:ring-2 focus:ring-primary-950"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1">Due Date</label>
              <input
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-lg border border-gray-300 focus:outline-none focus:ring-2 focus:ring-primary-950"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1">Billing Weight (%)</label>
              <input
                type="number"
                min="0"
                max="100"
                value={paymentPct}
                onChange={(e) => setPaymentPct(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-lg border border-gray-300 focus:outline-none focus:ring-2 focus:ring-primary-950"
              />
            </div>
            <div className="sm:col-span-3">
              <input
                type="text"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Deliverables or inspection notes (optional)"
                className="w-full px-3 py-2 text-sm rounded-lg border border-gray-300 focus:outline-none focus:ring-2 focus:ring-primary-950"
              />
            </div>
            <div className="flex justify-end">
              <button
                type="submit"
                disabled={busy}
                className="w-full sm:w-auto px-4 py-2 text-xs font-semibold text-white bg-primary-950 rounded-lg hover:bg-primary-900 disabled:opacity-50"
              >
                {busy ? 'Saving...' : 'Save Milestone'}
              </button>
            </div>
          </form>
        )}
      </div>

      {/* Visual Timeline List */}
      {milestones.length === 0 ? (
        <div className="bg-white rounded-xl border border-dashed border-gray-300 p-8 text-center">
          <Clock className="h-8 w-8 text-gray-400 mx-auto mb-2" />
          <p className="text-sm font-semibold text-gray-800">No milestones scheduled yet</p>
          <p className="text-xs text-gray-500 mt-1 mb-4">
            Seed your project with standard stages for {formatWorkflowLabel(serviceWorkflow)} or add custom phases.
          </p>
          <button
            type="button"
            onClick={handleSeedWorkflow}
            disabled={busy}
            className="px-4 py-2 text-xs font-semibold text-white bg-primary-950 rounded-lg hover:bg-primary-900 inline-flex items-center gap-1.5 disabled:opacity-50"
          >
            <Sparkles className="h-3.5 w-3.5" />
            Load Standard Workflow Milestones
          </button>
        </div>
      ) : (
        <div className="bg-white rounded-xl border border-gray-200 p-5">
          <div className="relative space-y-4">
            {milestones.map((m, idx) => (
              <div key={m.id} className="relative flex gap-4">
                {/* Vertical connector line */}
                {idx < milestones.length - 1 && (
                  <div className="absolute left-4 top-8 -bottom-4 w-0.5 bg-gray-200" aria-hidden="true" />
                )}

                {/* Sequence indicator */}
                <div
                  className={`relative z-10 h-8 w-8 shrink-0 rounded-full border-2 flex items-center justify-center text-xs font-bold ${milestoneCircleStyle(m.status)}`}
                >
                  {m.status === 'Completed' ? (
                    <CheckCircle2 className="h-4 w-4" />
                  ) : m.status === 'Delayed' ? (
                    <AlertTriangle className="h-4 w-4" />
                  ) : (
                    m.sequence_order
                  )}
                </div>

                {/* Milestone Card */}
                <div className="flex-1 rounded-xl border border-gray-200 p-4 hover:border-gray-300 transition-colors">
                  <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-sm font-bold text-gray-900">{m.title}</h3>
                        <span className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${milestoneBadgeStyle(m.status)}`}>
                          {m.status}
                        </span>
                        {m.payment_percentage > 0 && (
                          <span className="px-2 py-0.5 rounded-full text-[11px] font-medium bg-amber-50 text-amber-800">
                            {m.payment_percentage}% billing stage
                          </span>
                        )}
                      </div>
                      {m.description && (
                        <p className="text-xs text-gray-600 mt-1">{m.description}</p>
                      )}
                      <div className="flex flex-wrap items-center gap-4 mt-2 text-xs text-gray-500">
                        <span className="inline-flex items-center gap-1">
                          <Calendar className="h-3.5 w-3.5" />
                          Target: {formatDate(m.due_date)}
                        </span>
                        {m.completed_date && (
                          <span className="inline-flex items-center gap-1 text-emerald-700 font-medium">
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            Done: {formatDate(m.completed_date)}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <select
                        value={m.status}
                        disabled={busy}
                        onChange={(e) => handleStatusChange(m, e.target.value as MilestoneStatus)}
                        aria-label={`Status for ${m.title}`}
                        className="text-xs font-medium rounded-lg border border-gray-300 bg-white px-2.5 py-1.5 focus:outline-none focus:ring-2 focus:ring-primary-950"
                      >
                        {MILESTONE_STATUSES.map((st) => (
                          <option key={st} value={st}>
                            {st}
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        onClick={() => handleDelete(m.id)}
                        disabled={busy}
                        title="Delete milestone"
                        className="p-1.5 rounded-lg text-gray-400 hover:text-red-600 hover:bg-red-50 transition-colors disabled:opacity-50"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
