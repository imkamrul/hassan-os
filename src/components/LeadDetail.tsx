import { useState } from 'react'
import {
  Phone, Mail, MapPin, Calendar, IndianRupee,
  FileText, Tag, ArrowLeft, Edit, Trash2, Clock,
  CheckCircle2, XCircle, AlertTriangle, UserCheck, Check,
  CreditCard, FileSignature, Building2, ExternalLink, CalendarPlus, X,
} from 'lucide-react'
import { classifyLeadService, type Lead } from '../types/lead'
import { Link } from 'react-router-dom'
import { createFollowUp } from '../services/followUpService'

interface LeadDetailProps {
  lead: Lead
  assignedStaffName?: string | null
  onEdit: () => void
  onDelete: () => void
  onBack: () => void
  onConvert?: () => void
  onMarkLost?: () => void
  onReopen?: () => void
  isConverted?: boolean
  converting?: boolean
  deleting: boolean
  convertedCustomerId?: string | null
  convertedProjectId?: string | null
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
  lead, assignedStaffName, onEdit, onDelete, onBack, onConvert, onMarkLost, onReopen, isConverted, converting, deleting,
}: LeadDetailProps) {
  const isPaymentTriggered = Boolean(lead.payment_received && lead.payment_amount && lead.payment_amount > 0)
  const isAgreementTriggered = Boolean(lead.agreement_status === 'signed' && lead.agreement_signed_date)
  const canConvert = isPaymentTriggered || isAgreementTriggered
  const category = lead.service_category || classifyLeadService(lead.services_required ?? [lead.service_required], lead.service_other)

  const [showFollowUpModal, setShowFollowUpModal] = useState(false)
  const [fuTitle, setFuTitle] = useState(`Follow up with ${lead.name}`)
  const [fuDate, setFuDate] = useState(() => new Date().toISOString().split('T')[0])
  const [fuPriority, setFuPriority] = useState<'Low' | 'Medium' | 'High' | 'Urgent'>('Medium')
  const [fuNotes, setFuNotes] = useState('')
  const [fuSaving, setFuSaving] = useState(false)
  const [fuFeedback, setFuFeedback] = useState<string | null>(null)

  const handleScheduleFollowUp = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!fuTitle.trim() || !fuDate) return
    setFuSaving(true)
    const res = await createFollowUp({
      title: fuTitle.trim(),
      due_date: fuDate,
      due_time: null,
      status: 'Pending',
      priority: fuPriority,
      notes: fuNotes.trim() || null,
      lead_id: lead.id,
      customer_id: lead.converted_customer_id ?? null,
      project_id: lead.converted_project_id ?? null,
    })
    setFuSaving(false)
    if (res.data) {
      setShowFollowUpModal(false)
      setFuNotes('')
      setFuFeedback('Follow-up scheduled in Follow-ups module.')
    }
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
            <h1 className="text-2xl font-bold text-gray-900">{lead.name}</h1>
            <div className="flex flex-wrap items-center gap-2 mt-1">
              <span className={`inline-block px-2.5 py-0.5 rounded-full text-xs font-semibold ${statusColor(lead.status)}`}>
                {lead.status}
              </span>
              <span className="inline-block px-2.5 py-0.5 rounded-full text-xs font-semibold bg-indigo-50 text-indigo-700 border border-indigo-200">
                {category}
              </span>
              {assignedStaffName && (
                <span className="inline-block px-2.5 py-0.5 rounded-full text-xs font-medium bg-gray-100 text-gray-700">
                  Owner: {assignedStaffName}
                </span>
              )}
              {isConverted && (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-primary-100 text-primary-800">
                  <Check className="h-3 w-3" /> Converted Customer
                </span>
              )}
            </div>
          </div>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          {/* Won / Convert action */}
          {onConvert && !isConverted && lead.status !== 'Lost' && (
            <button
              onClick={onConvert}
              disabled={converting || !canConvert}
              className={`px-3.5 py-2 text-sm font-medium text-white rounded-lg transition-colors inline-flex items-center gap-1.5 shadow-sm disabled:opacity-50 ${
                canConvert ? 'bg-emerald-700 hover:bg-emerald-800' : 'bg-gray-400 cursor-not-allowed'
              }`}
              title={
                canConvert
                  ? 'Convert this lead to an official Client & Construction Project'
                  : 'Conversion requires either a confirmed first payment (> ₹0) or a signed agreement.'
              }
            >
              <UserCheck className="h-4 w-4" />
              {converting ? 'Converting...' : 'Convert to Client & Project'}
            </button>
          )}

          {/* Mark as Lost action */}
          {onMarkLost && lead.status !== 'Lost' && (
            <button
              onClick={onMarkLost}
              className="px-3 py-2 text-sm font-medium text-red-700 bg-red-50 hover:bg-red-100 border border-red-200 rounded-lg transition-colors inline-flex items-center gap-1.5"
              title="Mark this lead as Lost with a confirmed loss reason"
            >
              <XCircle className="h-4 w-4" />
              Mark as Lost
            </button>
          )}

          {/* Reopen action if Lost */}
          {onReopen && lead.status === 'Lost' && (
            <button
              onClick={onReopen}
              className="px-3.5 py-2 text-sm font-medium text-blue-700 bg-blue-50 hover:bg-blue-100 border border-blue-200 rounded-lg transition-colors inline-flex items-center gap-1.5"
              title="Reopen this lead back into active enquiry status"
            >
              <Clock className="h-4 w-4" />
              Reopen Lead
            </button>
          )}

          <button
            onClick={() => setShowFollowUpModal(true)}
            className="px-3 py-2 text-sm font-medium text-amber-800 bg-amber-50 hover:bg-amber-100 border border-amber-200 rounded-lg transition-colors inline-flex items-center gap-1.5"
          >
            <CalendarPlus className="h-4 w-4" />
            Schedule Follow-up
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
            {deleting ? 'Deleting...' : 'Delete'}
          </button>
        </div>
      </div>

      {fuFeedback && (
        <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-lg text-xs font-medium text-emerald-800 flex items-center justify-between">
          <span>{fuFeedback}</span>
          <Link to="/follow-ups" className="underline font-semibold">View Follow-ups</Link>
        </div>
      )}

      {/* Conversion & Agreement Tracking Card */}
      <div className="bg-white rounded-xl border border-gray-200 p-5 space-y-4">
        <div className="flex items-center justify-between border-b border-gray-100 pb-3">
          <div className="flex items-center gap-2">
            <FileSignature className="h-5 w-5 text-primary-800" />
            <h2 className="text-base font-bold text-gray-900">Conversion, Payment & Agreement Status</h2>
          </div>
          {isConverted ? (
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-emerald-100 text-emerald-800 border border-emerald-200">
              <CheckCircle2 className="h-3.5 w-3.5" /> Converted to Client & Project
            </span>
          ) : canConvert ? (
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-amber-100 text-amber-800 border border-amber-200">
              <Clock className="h-3.5 w-3.5" /> Ready for Conversion
            </span>
          ) : (
            <span className="text-xs text-gray-500">
              Awaiting 1st Payment or Signed Agreement
            </span>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 text-sm">
          {/* Payment Section */}
          <div className="bg-gray-50 rounded-lg p-4 border border-gray-200/80 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 font-semibold text-gray-900">
                <CreditCard className="h-4 w-4 text-emerald-700" />
                <span>First Payment Trigger</span>
              </div>
              <span
                className={`text-xs font-bold px-2 py-0.5 rounded ${
                  isPaymentTriggered ? 'bg-emerald-100 text-emerald-800' : 'bg-gray-200 text-gray-600'
                }`}
              >
                {isPaymentTriggered ? 'Payment Received' : 'No Payment'}
              </span>
            </div>

            <dl className="grid grid-cols-2 gap-2 text-xs">
              <div>
                <dt className="text-gray-400">Amount</dt>
                <dd className="font-bold font-mono text-gray-900 text-sm mt-0.5">
                  {lead.payment_amount ? `₹${lead.payment_amount.toLocaleString('en-IN')}` : '—'}
                </dd>
              </div>
              <div>
                <dt className="text-gray-400">Date Received</dt>
                <dd className="font-medium text-gray-900 mt-0.5">{formatDate(lead.payment_date || null)}</dd>
              </div>
              <div>
                <dt className="text-gray-400">Payment Method</dt>
                <dd className="text-gray-800 mt-0.5">{lead.payment_method || '—'}</dd>
              </div>
              <div>
                <dt className="text-gray-400">Ref / Receipt #</dt>
                <dd className="font-mono text-gray-800 mt-0.5 truncate">{lead.payment_reference || '—'}</dd>
              </div>
            </dl>
          </div>

          {/* Agreement Section */}
          <div className="bg-gray-50 rounded-lg p-4 border border-gray-200/80 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 font-semibold text-gray-900">
                <FileSignature className="h-4 w-4 text-primary-800" />
                <span>Agreement Trigger</span>
              </div>
              <span
                className={`text-xs font-bold px-2 py-0.5 rounded capitalize ${
                  isAgreementTriggered
                    ? 'bg-emerald-100 text-emerald-800'
                    : lead.agreement_status === 'sent'
                    ? 'bg-blue-100 text-blue-800'
                    : lead.agreement_status === 'draft'
                    ? 'bg-amber-100 text-amber-800'
                    : 'bg-gray-200 text-gray-600'
                }`}
              >
                {lead.agreement_status || 'None'}
              </span>
            </div>

            <dl className="grid grid-cols-2 gap-2 text-xs">
              <div>
                <dt className="text-gray-400">Signed Date</dt>
                <dd className="font-medium text-gray-900 mt-0.5">{formatDate(lead.agreement_signed_date || null)}</dd>
              </div>
              <div>
                <dt className="text-gray-400">Agreement Ref / Doc #</dt>
                <dd className="font-mono text-gray-800 mt-0.5 truncate">{lead.agreement_reference || '—'}</dd>
              </div>
            </dl>
          </div>
        </div>

        {/* Links to resulting Client & Project if Converted */}
        {isConverted && (
          <div className="pt-3 border-t border-gray-100 flex flex-wrap items-center gap-3">
            <span className="text-xs font-semibold text-gray-500 uppercase tracking-wider">Converted Entities:</span>
            <Link
              to="/customers"
              className="inline-flex items-center gap-1.5 px-3 py-1 text-xs font-medium text-primary-900 bg-primary-50 rounded-lg hover:bg-primary-100 border border-primary-200 transition-colors"
            >
              <UserCheck className="h-3.5 w-3.5" />
              View Client Profile
              <ExternalLink className="h-3 w-3" />
            </Link>
            <Link
              to="/projects"
              className="inline-flex items-center gap-1.5 px-3 py-1 text-xs font-medium text-blue-900 bg-blue-50 rounded-lg hover:bg-blue-100 border border-blue-200 transition-colors"
            >
              <Building2 className="h-3.5 w-3.5" />
              View Linked Project
              <ExternalLink className="h-3 w-3" />
            </Link>
          </div>
        )}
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
          <h2 className="text-sm font-semibold text-gray-500 uppercase tracking-wider mb-4">Project & Services</h2>
          <dl className="space-y-3">
            <div className="flex items-start gap-3">
              <Tag className="h-4 w-4 text-gray-400 mt-0.5 shrink-0" />
              <div>
                <dt className="text-xs text-gray-400">Services Required</dt>
                <dd className="text-sm font-medium text-gray-900 mt-0.5">
                  {lead.services_required && lead.services_required.length > 0 ? (
                    <div className="flex flex-wrap gap-1.5 mt-1">
                      {lead.services_required.map((srv) => (
                        <span key={srv} className="px-2 py-0.5 rounded text-xs bg-gray-100 text-gray-800 border border-gray-200">
                          {srv === 'Other' && lead.service_other ? `Other (${lead.service_other})` : srv}
                        </span>
                      ))}
                    </div>
                  ) : (
                    <span>{lead.service_required}</span>
                  )}
                </dd>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <IndianRupee className="h-4 w-4 text-emerald-600 mt-0.5 shrink-0" />
              <div>
                <dt className="text-xs text-gray-400">Agreed Contract Value</dt>
                <dd className="text-base font-bold text-gray-900 font-mono mt-0.5">
                  {lead.agreed_contract_value != null ? (
                    <span className="text-emerald-700">₹{lead.agreed_contract_value.toLocaleString('en-IN')}</span>
                  ) : (
                    <span className="text-gray-400 font-normal text-sm">Not yet agreed</span>
                  )}
                </dd>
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
                <dt className="text-xs text-gray-400">Estimated Budget Range</dt>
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
            {lead.status === 'Won' && lead.won_date && (
              <div className="flex items-start gap-3">
                <CheckCircle2 className="h-4 w-4 text-emerald-500 mt-0.5 shrink-0" />
                <div>
                  <dt className="text-xs text-gray-400">Won / Converted Date</dt>
                  <dd className="text-sm font-medium text-emerald-800">{formatDate(lead.won_date)}</dd>
                </div>
              </div>
            )}
            {lead.status === 'Lost' && (
              <>
                {lead.lost_date && (
                  <div className="flex items-start gap-3">
                    <Calendar className="h-4 w-4 text-red-400 mt-0.5 shrink-0" />
                    <div>
                      <dt className="text-xs text-gray-400">Lost Date</dt>
                      <dd className="text-sm font-medium text-red-800">{formatDate(lead.lost_date)}</dd>
                    </div>
                  </div>
                )}
                {lead.loss_reason && (
                  <div className="flex items-start gap-3">
                    <XCircle className="h-4 w-4 text-red-400 mt-0.5 shrink-0" />
                    <div>
                      <dt className="text-xs text-gray-400">Loss Reason</dt>
                      <dd className="text-sm text-red-700">{lead.loss_reason}</dd>
                    </div>
                  </div>
                )}
              </>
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

      {/* Quick Schedule Follow-up Modal */}
      {showFollowUpModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="bg-white rounded-xl border border-gray-200 max-w-md w-full p-5 shadow-xl space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold text-gray-900">Schedule Follow-up</h3>
              <button onClick={() => setShowFollowUpModal(false)} className="p-1 text-gray-400 hover:text-gray-600">
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleScheduleFollowUp} className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-gray-700 mb-1">Task / Call Title *</label>
                <input
                  type="text"
                  required
                  value={fuTitle}
                  onChange={(e) => setFuTitle(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-1">Due Date *</label>
                  <input
                    type="date"
                    required
                    value={fuDate}
                    onChange={(e) => setFuDate(e.target.value)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-1">Priority</label>
                  <select
                    value={fuPriority}
                    onChange={(e) => setFuPriority(e.target.value as 'Low' | 'Medium' | 'High' | 'Urgent')}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm"
                  >
                    <option value="Low">Low</option>
                    <option value="Medium">Medium</option>
                    <option value="High">High</option>
                    <option value="Urgent">Urgent</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-700 mb-1">Notes</label>
                <textarea
                  rows={2}
                  value={fuNotes}
                  onChange={(e) => setFuNotes(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm"
                  placeholder="Optional agenda or reminder notes..."
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowFollowUpModal(false)}
                  className="px-3 py-1.5 text-xs font-medium text-gray-700 border border-gray-300 rounded-lg"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={fuSaving}
                  className="px-3 py-1.5 text-xs font-medium text-white bg-primary-950 rounded-lg hover:bg-primary-900 disabled:opacity-50"
                >
                  {fuSaving ? 'Saving...' : 'Save Follow-up'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
