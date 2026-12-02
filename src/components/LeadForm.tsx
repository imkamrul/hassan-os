import { useState } from 'react'
import { Save, X, AlertCircle } from 'lucide-react'
import type { Lead, LeadInsert, LeadUpdate, LeadStatus } from '../types/lead'
import { LEAD_STATUSES, LEAD_SOURCES, AVAILABLE_SERVICES, LOSS_REASONS, classifyLeadService } from '../types/lead'
import { useActiveTeamDirectory } from '../hooks/useProjectWork'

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
  contract_value?: string
  services?: string
  loss_reason?: string
  payment?: string
  agreement?: string
}

const ACTIVE_STATUSES: LeadStatus[] = [
  'New Enquiry', 'Contacted', 'Qualified', 'Consultation/Site Visit',
  'Estimation', 'Quotation Sent', 'Negotiation',
]

export function LeadForm({ lead, onSave, onCancel, saving, error }: LeadFormProps) {
  const isEdit = Boolean(lead)
  const { staff: activeStaff } = useActiveTeamDirectory()

  const [form, setForm] = useState<LeadInsert>(() => {
    const today = new Date().toISOString().split('T')[0]
    return lead ? {
      name: lead.name,
      phone: lead.phone,
      email: lead.email,
      address: lead.address,
      service_required: lead.service_required,
      services_required: lead.services_required && lead.services_required.length > 0
        ? lead.services_required
        : [lead.service_required],
      service_other: lead.service_other ?? null,
      service_category: lead.service_category ?? classifyLeadService(lead.services_required ?? [lead.service_required], lead.service_other),
      assigned_to: lead.assigned_to ?? null,
      agreed_contract_value: lead.agreed_contract_value ?? null,
      lead_source: lead.lead_source,
      budget_min: lead.budget_min,
      budget_max: lead.budget_max,
      expected_start_date: lead.expected_start_date,
      status: lead.status,
      notes: lead.notes,
      follow_up_date: lead.follow_up_date,
      loss_reason: lead.loss_reason,
      lost_date: lead.lost_date ?? (lead.status === 'Lost' ? today : null),
      won_date: lead.won_date ?? null,
      payment_received: lead.payment_received ?? false,
      payment_amount: lead.payment_amount ?? null,
      payment_date: lead.payment_date ?? null,
      payment_method: lead.payment_method ?? null,
      payment_reference: lead.payment_reference ?? null,
      agreement_status: lead.agreement_status ?? 'none',
      agreement_signed_date: lead.agreement_signed_date ?? null,
      agreement_reference: lead.agreement_reference ?? null,
    } : {
      name: '',
      phone: '',
      email: null,
      address: null,
      service_required: 'Turnkey Construction',
      services_required: ['Turnkey Construction'],
      service_other: null,
      service_category: 'Turnkey',
      assigned_to: null,
      agreed_contract_value: null,
      lead_source: 'Referral',
      budget_min: null,
      budget_max: null,
      expected_start_date: null,
      status: 'New Enquiry',
      notes: null,
      follow_up_date: null,
      loss_reason: null,
      lost_date: null,
      won_date: null,
      payment_received: false,
      payment_amount: null,
      payment_date: null,
      payment_method: null,
      payment_reference: null,
      agreement_status: 'none',
      agreement_signed_date: null,
      agreement_reference: null,
    }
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
    if (form.agreed_contract_value != null && form.agreed_contract_value < 0) {
      errs.contract_value = 'Agreed contract value cannot be negative.'
    }
    if (!form.services_required || form.services_required.length === 0) {
      errs.services = 'Please select at least one required service.'
    }
    if (form.services_required?.includes('Other') && (!form.service_other || form.service_other.trim().length === 0)) {
      errs.services = 'Please specify the other required service.'
    }
    if (form.status === 'Lost' && (!form.loss_reason || form.loss_reason.trim().length === 0)) {
      errs.loss_reason = 'Please provide a reason for losing this lead.'
    }
    if (form.payment_received) {
      if (!form.payment_amount || form.payment_amount <= 0) {
        errs.payment = 'Payment amount must be greater than ₹0 when confirmed.'
      }
      if (!form.payment_date) {
        errs.payment = errs.payment ? `${errs.payment} Date received is required.` : 'Date received is required.'
      }
    }
    if (form.agreement_status === 'signed' && !form.agreement_signed_date) {
      errs.agreement = 'Signing date is required when agreement is marked as signed.'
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

  function toggleService(service: string) {
    const current = form.services_required ?? []
    const updated = current.includes(service)
      ? current.filter((s) => s !== service)
      : [...current, service]

    const primary = updated.length > 0 ? updated[0] : 'Other'
    setForm((prev) => ({
      ...prev,
      services_required: updated,
      service_required: primary,
    }))

    if (submitAttempted) {
      setErrors((prev) => {
        const next = { ...prev }
        delete next.services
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

    // Clear loss_reason if status is not Lost and auto-classify service category
    const data: LeadInsert = {
      ...form,
      service_category: classifyLeadService(form.services_required, form.service_other),
    }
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
      <fieldset className="space-y-4">
        <legend className="text-base font-semibold text-gray-900 mb-1">Construction Requirements & Services</legend>
        
        {/* Multi-Select Services Required */}
        <div className="bg-gray-50/70 rounded-xl p-4 border border-gray-200 space-y-3">
          <div className="flex items-center justify-between">
            <label className="block text-sm font-semibold text-gray-900">
              Services Required (Select all that apply) *
            </label>
            <span className="text-xs text-gray-500">
              {form.services_required?.length || 0} selected
            </span>
          </div>

          {errors.services && <p className={errorClass}>{errors.services}</p>}

          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2.5 pt-1">
            {AVAILABLE_SERVICES.map((srv) => {
              const isChecked = form.services_required?.includes(srv)
              return (
                <label
                  key={srv}
                  className={`flex items-start gap-2.5 p-2.5 rounded-lg border text-xs font-medium cursor-pointer transition-colors ${
                    isChecked
                      ? 'bg-primary-50/80 border-primary-400 text-primary-950 font-semibold'
                      : 'bg-white border-gray-200 text-gray-700 hover:bg-gray-50'
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={isChecked}
                    onChange={() => toggleService(srv)}
                    className="mt-0.5 h-3.5 w-3.5 rounded border-gray-300 text-primary-950 focus:ring-primary-950"
                  />
                  <span>{srv}</span>
                </label>
              )
            })}
          </div>

          {/* Conditional Other service input */}
          {form.services_required?.includes('Other') && (
            <div className="pt-2">
              <label className={labelClass}>Specify Other Service *</label>
              <input
                type="text"
                value={form.service_other ?? ''}
                onChange={(e) => updateField('service_other', e.target.value || null)}
                placeholder="e.g. Soil testing, swimming pool construction, boundary fencing..."
                className={inputClass}
              />
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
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
            <label className={labelClass}>Assign To Staff</label>
            <select
              value={form.assigned_to ?? ''}
              onChange={(e) => updateField('assigned_to', e.target.value || null)}
              className={inputClass}
            >
              <option value="">Unassigned (Company Pool)</option>
              {activeStaff.map((member) => (
                <option key={member.id} value={member.id}>
                  {member.full_name} ({member.role.replace('_', ' ')})
                </option>
              ))}
            </select>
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

        {/* Financial Details: Estimated Budget vs Agreed Contract Value */}
        <div className="bg-gray-50/70 rounded-xl p-4 border border-gray-200 space-y-3">
          <h4 className="text-sm font-semibold text-gray-900">Commercial & Financials</h4>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className={labelClass}>Budget Min (Estimated ₹)</label>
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
              <label className={labelClass}>Budget Max (Estimated ₹)</label>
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
              <label className="block text-sm font-bold text-primary-950 mb-1">
                Agreed Contract Value (₹)
              </label>
              <input
                type="number"
                min="0"
                step="any"
                value={form.agreed_contract_value ?? ''}
                onChange={(e) => updateField('agreed_contract_value', e.target.value ? Number(e.target.value) : null)}
                className={`${inputClass} border-primary-300 font-mono font-semibold`}
                placeholder="Final Agreed Amount"
              />
              <p className="text-[11px] text-gray-400 mt-0.5">Used as project value upon conversion</p>
              {errors.contract_value && <p className={errorClass}>{errors.contract_value}</p>}
            </div>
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

          {/* Loss reason & Lost Date — only visible when status is Lost */}
          {form.status === 'Lost' && (
            <div className="sm:col-span-2 space-y-3 p-3 bg-red-50/50 rounded-lg border border-red-200">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className={labelClass}>Loss Reason Category *</label>
                  <select
                    value={LOSS_REASONS.find(r => form.loss_reason?.startsWith(r)) || 'Other'}
                    onChange={(e) => {
                      const val = e.target.value
                      if (val === 'Other') {
                        updateField('loss_reason', 'Other: ')
                      } else {
                        updateField('loss_reason', val)
                      }
                    }}
                    className={inputClass}
                  >
                    {LOSS_REASONS.map((r) => (
                      <option key={r} value={r}>{r}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className={labelClass}>Lost Date</label>
                  <input
                    type="date"
                    value={form.lost_date ?? ''}
                    onChange={(e) => updateField('lost_date', e.target.value || null)}
                    className={inputClass}
                  />
                </div>
              </div>
              <div>
                <label className={labelClass}>Specific Loss Explanation *</label>
                <textarea
                  rows={2}
                  value={form.loss_reason ?? ''}
                  onChange={(e) => updateField('loss_reason', e.target.value || null)}
                  className={`${inputClass} ${errors.loss_reason ? 'border-red-400' : ''}`}
                  placeholder="Details regarding why this lead was lost (e.g. client budget ₹20L vs estimate ₹35L)..."
                />
                {errors.loss_reason && <p className={errorClass}>{errors.loss_reason}</p>}
              </div>
            </div>
          )}
        </div>
      </fieldset>

      {/* Conversion Triggers: Payment & Agreement */}
      <fieldset className="bg-gray-50 rounded-xl p-4 border border-gray-200 space-y-4">
        <legend className="text-base font-semibold text-gray-900 px-1">Conversion & Agreement Details</legend>
        <p className="text-xs text-gray-500">
          Recording a received first payment (&gt; ₹0) OR marking an agreement as signed unlocks automatic client & project creation.
        </p>

        {(errors.payment || errors.agreement) && (
          <div className="p-3 bg-red-50 border border-red-200 text-red-700 text-xs rounded-lg space-y-1">
            {errors.payment && <p>• {errors.payment}</p>}
            {errors.agreement && <p>• {errors.agreement}</p>}
          </div>
        )}

        {/* Payment Confirmation */}
        <div className="bg-white rounded-lg p-3 border border-gray-200 space-y-3">
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={form.payment_received}
              onChange={(e) => updateField('payment_received', e.target.checked)}
              className="h-4 w-4 rounded border-gray-300 text-primary-950 focus:ring-primary-950"
            />
            <span className="text-sm font-semibold text-gray-800">
              First Payment Actually Received (Advance / Token)
            </span>
          </label>

          {form.payment_received && (
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 pt-2 border-t border-gray-100">
              <div>
                <label className={labelClass}>Amount (₹) *</label>
                <input
                  type="number"
                  min="1"
                  step="any"
                  value={form.payment_amount ?? ''}
                  onChange={(e) => updateField('payment_amount', e.target.value ? parseFloat(e.target.value) : null)}
                  className={`${inputClass} font-mono`}
                  placeholder="e.g. 50000"
                />
              </div>
              <div>
                <label className={labelClass}>Date Received *</label>
                <input
                  type="date"
                  value={form.payment_date ?? ''}
                  onChange={(e) => updateField('payment_date', e.target.value || null)}
                  className={inputClass}
                />
              </div>
              <div>
                <label className={labelClass}>Payment Method</label>
                <select
                  value={form.payment_method ?? ''}
                  onChange={(e) => updateField('payment_method', (e.target.value || null) as any)}
                  className={inputClass}
                >
                  <option value="">Select Method...</option>
                  <option value="Bank Transfer / NEFT">Bank Transfer / NEFT</option>
                  <option value="UPI">UPI (GPay / PhonePe / Paytm)</option>
                  <option value="Cash">Cash</option>
                  <option value="Cheque">Cheque</option>
                  <option value="Credit/Debit Card">Credit/Debit Card</option>
                  <option value="Other">Other</option>
                </select>
              </div>
              <div>
                <label className={labelClass}>Receipt / Ref #</label>
                <input
                  type="text"
                  value={form.payment_reference ?? ''}
                  onChange={(e) => updateField('payment_reference', e.target.value || null)}
                  className={inputClass}
                  placeholder="e.g. UPI-1294829"
                />
              </div>
            </div>
          )}
        </div>

        {/* Agreement Status */}
        <div className="bg-white rounded-lg p-3 border border-gray-200 space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className={labelClass}>Agreement Status</label>
              <select
                value={form.agreement_status ?? 'none'}
                onChange={(e) => updateField('agreement_status', e.target.value as any)}
                className={inputClass}
              >
                <option value="none">None / Not Initiated</option>
                <option value="draft">Draft Prepared</option>
                <option value="sent">Sent to Client</option>
                <option value="signed">Signed by Both Parties</option>
                <option value="cancelled">Cancelled</option>
              </select>
            </div>

            {form.agreement_status === 'signed' && (
              <>
                <div>
                  <label className={labelClass}>Signing Date *</label>
                  <input
                    type="date"
                    value={form.agreement_signed_date ?? ''}
                    onChange={(e) => updateField('agreement_signed_date', e.target.value || null)}
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className={labelClass}>Agreement Doc / Ref #</label>
                  <input
                    type="text"
                    value={form.agreement_reference ?? ''}
                    onChange={(e) => updateField('agreement_reference', e.target.value || null)}
                    className={inputClass}
                    placeholder="e.g. AGR-2026-HC01"
                  />
                </div>
              </>
            )}
          </div>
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
