import { useState } from 'react'
import { Save, X, AlertCircle } from 'lucide-react'
import type { Lead, LeadInsert, LeadUpdate, LeadStatus } from '../types/lead'
import { LEAD_STATUSES, LEAD_SOURCES, SERVICE_TYPES } from '../types/lead'

interface LeadFormProps {
  lead?: Lead | null
  onSave: (data: LeadInsert | LeadUpdate) => Promise<boolean>
  onCancel: () => void
  saving: boolean
  error: string | null
}

interface FormErrors {
  name?: string
  phone?: string
  budget?: string
  loss_reason?: string
}

const ACTIVE_STATUSES: LeadStatus[] = [
  'New Enquiry', 'Contacted', 'Qualified', 'Consultation/Site Visit',
  'Estimation', 'Quotation Sent', 'Negotiation',
]

export function LeadForm({ lead, onSave, onCancel, saving, error }: LeadFormProps) {
  const isEdit = Boolean(lead)

  const [form, setForm] = useState<LeadInsert>(() => lead ? {
    name: lead.name,
    phone: lead.phone,
    email: lead.email,
    address: lead.address,
    service_required: lead.service_required,
    lead_source: lead.lead_source,
    budget_min: lead.budget_min,
    budget_max: lead.budget_max,
    expected_start_date: lead.expected_start_date,
    status: lead.status,
    notes: lead.notes,
    follow_up_date: lead.follow_up_date,
    loss_reason: lead.loss_reason,
  } : {
    name: '',
    phone: '',
    email: null,
    address: null,
    service_required: 'New House Construction',
    lead_source: 'Referral',
    budget_min: null,
    budget_max: null,
    expected_start_date: null,
    status: 'New Enquiry',
    notes: null,
    follow_up_date: null,
    loss_reason: null,
  })

  const [errors, setErrors] = useState<FormErrors>({})
  const [submitAttempted, setSubmitAttempted] = useState(false)

  function validate(): FormErrors {
    const errs: FormErrors = {}
    if (!form.name || form.name.trim().length < 2) {
      errs.name = 'Name must be at least 2 characters.'
    }
    if (!form.phone || form.phone.replace(/\D/g, '').length < 10) {
      errs.phone = 'Enter a valid phone number (at least 10 digits).'
    }
    if (form.budget_min != null && form.budget_max != null && form.budget_min > form.budget_max) {
      errs.budget = 'Minimum budget cannot exceed maximum budget.'
    }
    if (form.status === 'Lost' && (!form.loss_reason || form.loss_reason.trim().length === 0)) {
      errs.loss_reason = 'Please provide a reason for losing this lead.'
    }
    return errs
  }

  function updateField<K extends keyof LeadInsert>(key: K, value: LeadInsert[K]) {
    setForm((prev) => ({ ...prev, [key]: value }))
    if (submitAttempted) {
      // Re-validate on change after first submit attempt
      setErrors((prev) => {
        const next = { ...prev }
        delete next[key as keyof FormErrors]
        return next
      })
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setSubmitAttempted(true)

    const errs = validate()
    setErrors(errs)
    if (Object.keys(errs).length > 0) return

    // Clear loss_reason if status is not Lost
    const data = { ...form }
    if (data.status !== 'Lost') {
      data.loss_reason = null
    }

    await onSave(data)
  }

  const inputClass =
    'w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-primary-500 transition-colors'
  const labelClass = 'block text-sm font-medium text-gray-700 mb-1'
  const errorClass = 'text-xs text-red-600 mt-1'

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {/* Server error */}
      {error && (
        <div className="flex items-start gap-2 p-3 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700">
          <AlertCircle className="h-4 w-4 mt-0.5 shrink-0" />
          {error}
        </div>
      )}

      {/* Contact Information */}
      <fieldset>
        <legend className="text-base font-semibold text-gray-900 mb-3">Contact Information</legend>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className={labelClass}>Name *</label>
            <input
              type="text"
              value={form.name}
              onChange={(e) => updateField('name', e.target.value)}
              className={`${inputClass} ${errors.name ? 'border-red-400' : ''}`}
              placeholder="e.g. Rajesh Kumar"
            />
            {errors.name && <p className={errorClass}>{errors.name}</p>}
          </div>
          <div>
            <label className={labelClass}>Phone *</label>
            <input
              type="tel"
              value={form.phone}
              onChange={(e) => updateField('phone', e.target.value)}
              className={`${inputClass} ${errors.phone ? 'border-red-400' : ''}`}
              placeholder="e.g. 9876543210"
            />
            {errors.phone && <p className={errorClass}>{errors.phone}</p>}
          </div>
          <div>
            <label className={labelClass}>Email</label>
            <input
              type="email"
              value={form.email ?? ''}
              onChange={(e) => updateField('email', e.target.value || null)}
              className={inputClass}
              placeholder="e.g. rajesh@email.com"
            />
          </div>
          <div>
            <label className={labelClass}>Address</label>
            <input
              type="text"
              value={form.address ?? ''}
              onChange={(e) => updateField('address', e.target.value || null)}
              className={inputClass}
              placeholder="e.g. Guwahati, Assam"
            />
          </div>
        </div>
      </fieldset>

      {/* Project Details */}
      <fieldset>
        <legend className="text-base font-semibold text-gray-900 mb-3">Project Details</legend>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className={labelClass}>Service Required *</label>
            <select
              value={form.service_required}
              onChange={(e) => updateField('service_required', e.target.value as LeadInsert['service_required'])}
              className={inputClass}
            >
              {SERVICE_TYPES.map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
          </div>
          <div>
            <label className={labelClass}>Lead Source *</label>
            <select
              value={form.lead_source}
              onChange={(e) => updateField('lead_source', e.target.value as LeadInsert['lead_source'])}
              className={inputClass}
            >
              {LEAD_SOURCES.map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
          </div>
          <div>
            <label className={labelClass}>Budget Min (₹)</label>
            <input
              type="number"
              min="0"
              step="1000"
              value={form.budget_min ?? ''}
              onChange={(e) => updateField('budget_min', e.target.value ? Number(e.target.value) : null)}
              className={inputClass}
              placeholder="e.g. 500000"
            />
          </div>
          <div>
            <label className={labelClass}>Budget Max (₹)</label>
            <input
              type="number"
              min="0"
              step="1000"
              value={form.budget_max ?? ''}
              onChange={(e) => updateField('budget_max', e.target.value ? Number(e.target.value) : null)}
              className={inputClass}
              placeholder="e.g. 2000000"
            />
            {errors.budget && <p className={errorClass}>{errors.budget}</p>}
          </div>
          <div>
            <label className={labelClass}>Expected Start Date</label>
            <input
              type="date"
              value={form.expected_start_date ?? ''}
              onChange={(e) => updateField('expected_start_date', e.target.value || null)}
              className={inputClass}
            />
          </div>
        </div>
      </fieldset>

      {/* Pipeline & Follow-up */}
      <fieldset>
        <legend className="text-base font-semibold text-gray-900 mb-3">Pipeline & Follow-up</legend>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className={labelClass}>Status</label>
            <select
              value={form.status}
              onChange={(e) => updateField('status', e.target.value as LeadStatus)}
              className={inputClass}
            >
              {(isEdit ? LEAD_STATUSES : ACTIVE_STATUSES).map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
              {!isEdit && (
                <>
                  <option value="Won">Won</option>
                  <option value="Lost">Lost</option>
                </>
              )}
            </select>
          </div>
          <div>
            <label className={labelClass}>Follow-up Date</label>
            <input
              type="date"
              value={form.follow_up_date ?? ''}
              onChange={(e) => updateField('follow_up_date', e.target.value || null)}
              className={inputClass}
            />
          </div>
          <div className="sm:col-span-2">
            <label className={labelClass}>Notes</label>
            <textarea
              rows={3}
              value={form.notes ?? ''}
              onChange={(e) => updateField('notes', e.target.value || null)}
              className={inputClass}
              placeholder="Add any notes about this lead..."
            />
          </div>

          {/* Loss reason — only visible when status is Lost */}
          {form.status === 'Lost' && (
            <div className="sm:col-span-2">
              <label className={labelClass}>Loss Reason *</label>
              <textarea
                rows={2}
                value={form.loss_reason ?? ''}
                onChange={(e) => updateField('loss_reason', e.target.value || null)}
                className={`${inputClass} ${errors.loss_reason ? 'border-red-400' : ''}`}
                placeholder="Why was this lead lost? (e.g. chose competitor, budget too low)"
              />
              {errors.loss_reason && <p className={errorClass}>{errors.loss_reason}</p>}
            </div>
          )}
        </div>
      </fieldset>

      {/* Actions */}
      <div className="flex items-center justify-end gap-3 pt-2 border-t border-gray-200">
        <button
          type="button"
          onClick={onCancel}
          disabled={saving}
          className="px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors inline-flex items-center gap-1.5"
        >
          <X className="h-4 w-4" />
          Cancel
        </button>
        <button
          type="submit"
          disabled={saving}
          className="px-4 py-2 text-sm font-medium text-white bg-primary-950 rounded-lg hover:bg-primary-900 transition-colors inline-flex items-center gap-1.5 disabled:opacity-50"
        >
          <Save className="h-4 w-4" />
          {saving ? 'Saving...' : isEdit ? 'Update Lead' : 'Add Lead'}
        </button>
      </div>
    </form>
  )
}
