import {
  Building2, MapPin, Calendar, IndianRupee, ArrowLeft, Edit, Trash2, Clock, CheckCircle2, User,
} from 'lucide-react'
import type { Project } from '../types/project'
import { Link } from 'react-router-dom'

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
            <div className="flex items-center gap-2 mt-1">
              <span className={`inline-block px-2.5 py-0.5 rounded-full text-xs font-semibold ${statusBadge(project.status)}`}>
                {project.status}
              </span>
              <span className="text-xs text-gray-500 capitalize">
                Type: {project.project_type}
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

        {/* Financial & Contract */}
        <div className="bg-white rounded-xl border border-gray-200 p-5">
          <h2 className="text-sm font-semibold text-gray-500 uppercase tracking-wider mb-4">Contract & Financials</h2>
          <dl className="space-y-3">
            <div className="flex items-start gap-3">
              <IndianRupee className="h-4 w-4 text-emerald-600 mt-0.5 shrink-0" />
              <div>
                <dt className="text-xs text-gray-400">Contract Value</dt>
                <dd className="text-xl font-bold text-gray-900">{formatCurrency(project.contract_value)}</dd>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <Clock className="h-4 w-4 text-gray-400 mt-0.5 shrink-0" />
              <div>
                <dt className="text-xs text-gray-400">Current Phase</dt>
                <dd className="text-sm font-medium text-gray-900">{project.status}</dd>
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

      {/* Metadata */}
      <div className="text-xs text-gray-400 flex flex-wrap gap-4">
        <span>Created: {formatDate(project.created_at)}</span>
        <span>Updated: {formatDate(project.updated_at)}</span>
        <span className="font-mono">ID: {project.id.slice(0, 8)}</span>
      </div>
    </div>
  )
}
