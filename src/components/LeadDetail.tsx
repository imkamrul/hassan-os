import {
  Phone, Mail, MapPin, Calendar, IndianRupee,
  FileText, Tag, ArrowLeft, Edit, Trash2, Clock,
  CheckCircle2, XCircle, AlertTriangle, UserCheck, Check,
} from 'lucide-react'
import type { Lead } from '../types/lead'

interface LeadDetailProps {
  lead: Lead
  onEdit: () => void
  onDelete: () => void
  onBack: () => void
  onConvert?: () => void
  isConverted?: boolean
  converting?: boolean
  deleting: boolean
}

function statusColor(status: string): string {
  switch (status) {
    case 'Won': return 'bg-emerald-100 text-emerald-800'
    case 'Lost': return 'bg-red-100 text-red-800'
    case 'New Enquiry': return 'bg-blue-100 text-blue-800'
    case 'Contacted': return 'bg-sky-100 text-sky-800'
    case 'Qualified': return 'bg-indigo-100 text-indigo-800'
    case 'Consultation/Site Visit': return 'bg-violet-100 text-violet-800'
    case 'Estimation': return 'bg-purple-100 text-purple-800'
    case 'Quotation Sent': return 'bg-amber-100 text-amber-800'
    case 'Negotiation': return 'bg-orange-100 text-orange-800'
    default: return 'bg-gray-100 text-gray-800'
  }
}

function formatCurrency(n: number | null): string {
  if (n == null) return '—'
  return `₹${n.toLocaleString('en-IN')}`
}

function formatDate(d: string | null): string {
  if (!d) return '—'
  return new Date(d).toLocaleDateString('en-IN', {
    year: 'numeric', month: 'short', day: 'numeric',
  })
}

function isOverdue(d: string | null): boolean {
  if (!d) return false
  return new Date(d) < new Date(new Date().toDateString())
}

export function LeadDetail({
  lead, onEdit, onDelete, onBack, onConvert, isConverted, converting, deleting,
}: LeadDetailProps) {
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
            <h1 className="text-2xl font-bold text-gray-900">{lead.name}</h1>
            <div className="flex items-center gap-2 mt-1">
              <span className={`inline-block px-2.5 py-0.5 rounded-full text-xs font-semibold ${statusColor(lead.status)}`}>
                {lead.status}
              </span>
              {isConverted && (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-primary-100 text-primary-800">
                  <Check className="h-3 w-3" /> Converted Customer
                </span>
              )}
            </div>
          </div>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          {onConvert && !isConverted && lead.status !== 'Lost' && (
            <button
              onClick={onConvert}
              disabled={converting}
              className="px-3.5 py-2 text-sm font-medium text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg transition-colors inline-flex items-center gap-1.5 shadow-sm disabled:opacity-50"
              title="Convert this lead into an official Hassan Construction customer"
            >
              <UserCheck className="h-4 w-4" />
              {converting ? 'Converting...' : 'Convert to Customer'}
            </button>
          )}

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
        {/* Contact Info */}
        <div className="bg-white rounded-xl border border-gray-200 p-5">
          <h2 className="text-sm font-semibold text-gray-500 uppercase tracking-wider mb-4">Contact</h2>
          <dl className="space-y-3">
            <div className="flex items-start gap-3">
              <Phone className="h-4 w-4 text-gray-400 mt-0.5 shrink-0" />
              <div>
                <dt className="text-xs text-gray-400">Phone</dt>
                <dd className="text-sm font-medium text-gray-900">{lead.phone}</dd>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <Mail className="h-4 w-4 text-gray-400 mt-0.5 shrink-0" />
              <div>
                <dt className="text-xs text-gray-400">Email</dt>
                <dd className="text-sm text-gray-900">{lead.email || '—'}</dd>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <MapPin className="h-4 w-4 text-gray-400 mt-0.5 shrink-0" />
              <div>
                <dt className="text-xs text-gray-400">Address</dt>
                <dd className="text-sm text-gray-900">{lead.address || '—'}</dd>
              </div>
            </div>
          </dl>
        </div>

        {/* Project Details */}
        <div className="bg-white rounded-xl border border-gray-200 p-5">
          <h2 className="text-sm font-semibold text-gray-500 uppercase tracking-wider mb-4">Project</h2>
          <dl className="space-y-3">
            <div className="flex items-start gap-3">
              <Tag className="h-4 w-4 text-gray-400 mt-0.5 shrink-0" />
              <div>
                <dt className="text-xs text-gray-400">Service Required</dt>
                <dd className="text-sm font-medium text-gray-900">{lead.service_required}</dd>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <FileText className="h-4 w-4 text-gray-400 mt-0.5 shrink-0" />
              <div>
                <dt className="text-xs text-gray-400">Lead Source</dt>
                <dd className="text-sm text-gray-900">{lead.lead_source}</dd>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <IndianRupee className="h-4 w-4 text-gray-400 mt-0.5 shrink-0" />
              <div>
                <dt className="text-xs text-gray-400">Budget Range</dt>
                <dd className="text-sm text-gray-900">
                  {formatCurrency(lead.budget_min)} – {formatCurrency(lead.budget_max)}
                </dd>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <Calendar className="h-4 w-4 text-gray-400 mt-0.5 shrink-0" />
              <div>
                <dt className="text-xs text-gray-400">Expected Start</dt>
                <dd className="text-sm text-gray-900">{formatDate(lead.expected_start_date)}</dd>
              </div>
            </div>
          </dl>
        </div>

        {/* Pipeline & Follow-up */}
        <div className="bg-white rounded-xl border border-gray-200 p-5">
          <h2 className="text-sm font-semibold text-gray-500 uppercase tracking-wider mb-4">Pipeline</h2>
          <dl className="space-y-3">
            <div className="flex items-start gap-3">
              {lead.status === 'Won' ? (
                <CheckCircle2 className="h-4 w-4 text-emerald-500 mt-0.5 shrink-0" />
              ) : lead.status === 'Lost' ? (
                <XCircle className="h-4 w-4 text-red-500 mt-0.5 shrink-0" />
              ) : (
                <Clock className="h-4 w-4 text-gray-400 mt-0.5 shrink-0" />
              )}
              <div>
                <dt className="text-xs text-gray-400">Status</dt>
                <dd className={`text-sm font-medium ${
                  lead.status === 'Won' ? 'text-emerald-700' :
                  lead.status === 'Lost' ? 'text-red-700' : 'text-gray-900'
                }`}>
                  {lead.status}
                </dd>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <Calendar className="h-4 w-4 text-gray-400 mt-0.5 shrink-0" />
              <div>
                <dt className="text-xs text-gray-400">Follow-up Date</dt>
                <dd className={`text-sm font-medium ${
                  isOverdue(lead.follow_up_date) ? 'text-red-600' : 'text-gray-900'
                }`}>
                  {formatDate(lead.follow_up_date)}
                  {isOverdue(lead.follow_up_date) && (
                    <span className="ml-1.5 inline-flex items-center gap-0.5 text-xs text-red-600">
                      <AlertTriangle className="h-3 w-3" /> Overdue
                    </span>
                  )}
                </dd>
              </div>
            </div>
            {lead.status === 'Lost' && lead.loss_reason && (
              <div className="flex items-start gap-3">
                <XCircle className="h-4 w-4 text-red-400 mt-0.5 shrink-0" />
                <div>
                  <dt className="text-xs text-gray-400">Loss Reason</dt>
                  <dd className="text-sm text-red-700">{lead.loss_reason}</dd>
                </div>
              </div>
            )}
          </dl>
        </div>
      </div>

      {/* Notes */}
      {lead.notes && (
        <div className="bg-white rounded-xl border border-gray-200 p-5">
          <h2 className="text-sm font-semibold text-gray-500 uppercase tracking-wider mb-3">Notes</h2>
          <p className="text-sm text-gray-700 whitespace-pre-wrap">{lead.notes}</p>
        </div>
      )}

      {/* Metadata */}
      <div className="text-xs text-gray-400 flex flex-wrap gap-4">
        <span>Created: {formatDate(lead.created_at)}</span>
        <span>Updated: {formatDate(lead.updated_at)}</span>
        <span className="font-mono">ID: {lead.id.slice(0, 8)}</span>
      </div>
    </div>
  )
}
