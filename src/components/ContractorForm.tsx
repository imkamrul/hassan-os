import { useState } from 'react'
import { Save, X, AlertCircle } from 'lucide-react'
import type { Contractor, ContractorInsert, ContractorUpdate, ContractorEntityType, RateUnit } from '../types/contractor'
import { COMMON_TRADES, RATE_UNITS, ASSAM_DISTRICTS } from '../types/contractor'

interface ContractorFormProps {
  contractor?: Contractor | null
  onSave: (data: ContractorInsert | ContractorUpdate) => Promise<boolean>
  onCancel: () => void
  saving: boolean
  error: string | null
}

export function ContractorForm({ contractor, onSave, onCancel, saving, error }: ContractorFormProps) {
  const isEdit = Boolean(contractor)

  const [form, setForm] = useState<ContractorInsert>(() => contractor ? {
    name: contractor.name,
    entity_type: contractor.entity_type,
    trade: contractor.trade,
    phone: contractor.phone,
    email: contractor.email,
    address: contractor.address,
    service_area: contractor.service_area,
    rate_amount: contractor.rate_amount,
    rate_unit: contractor.rate_unit,
    is_active: contractor.is_active,
    notes: contractor.notes,
  } : {
    name: '',
    entity_type: 'individual',
    trade: 'Masonry/Brickwork',
    phone: '',
    email: null,
    address: null,
    service_area: 'Kamrup Metropolitan',
    rate_amount: null,
    rate_unit: 'per_day',
    is_active: true,
    notes: null,
  })

  const [errors, setErrors] = useState<{ name?: string; phone?: string; trade?: string }>({})
  const [submitAttempted, setSubmitAttempted] = useState(false)

  function validate() {
    const errs: { name?: string; phone?: string; trade?: string } = {}
    if (!form.name || form.name.trim().length < 2) {
      errs.name = 'Name must be at least 2 characters.'
    }
    if (!form.phone || form.phone.replace(/\D/g, '').length < 10) {
      errs.phone = 'Enter a valid phone number (at least 10 digits).'
    }
    if (!form.trade || form.trade.trim().length < 2) {
      errs.trade = 'Trade or specialization is required.'
    }
    return errs
  }

  function updateField<K extends keyof ContractorInsert>(key: K, value: ContractorInsert[K]) {
    setForm((prev) => ({ ...prev, [key]: value }))
    if (submitAttempted) {
      setErrors((prev) => {
        const next = { ...prev }
        delete next[key as keyof typeof errors]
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

    await onSave(form)
  }

  const inputClass =
    'w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-primary-500 transition-colors'
  const labelClass = 'block text-sm font-medium text-gray-700 mb-1'

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {error && (
        <div className="flex items-start gap-2 p-3 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700">
          <AlertCircle className="h-4 w-4 mt-0.5 shrink-0" />
          {error}
        </div>
      )}

      <fieldset>
        <legend className="text-base font-semibold text-gray-900 mb-3">Contractor / Mason Profile</legend>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className={labelClass}>Contractor / Mason Name *</label>
            <input
              type="text"
              required
              value={form.name}
              onChange={(e) => updateField('name', e.target.value)}
              className={`${inputClass} ${errors.name ? 'border-red-400' : ''}`}
              placeholder="e.g. Biren Das or Assam Brickwork Contractors"
            />
            {errors.name && <p className="text-xs text-red-600 mt-1">{errors.name}</p>}
          </div>

          <div>
            <label className={labelClass}>Entity Type *</label>
            <select
              value={form.entity_type}
              onChange={(e) => updateField('entity_type', e.target.value as ContractorEntityType)}
              className={inputClass}
            >
              <option value="individual">Individual Skilled Worker / Mason</option>
              <option value="business">Subcontractor Firm / Labor Gang</option>
            </select>
          </div>

          <div>
            <label className={labelClass}>Primary Trade / Specialization *</label>
            <input
              list="trade-options"
              type="text"
              required
              value={form.trade}
              onChange={(e) => updateField('trade', e.target.value)}
              className={`${inputClass} ${errors.trade ? 'border-red-400' : ''}`}
              placeholder="Select or enter specialization..."
            />
            <datalist id="trade-options">
              {COMMON_TRADES.map((t) => (
                <option key={t} value={t} />
              ))}
            </datalist>
            {errors.trade && <p className="text-xs text-red-600 mt-1">{errors.trade}</p>}
          </div>

          <div>
            <label className={labelClass}>Phone Number *</label>
            <input
              type="tel"
              required
              value={form.phone}
              onChange={(e) => updateField('phone', e.target.value)}
              className={`${inputClass} ${errors.phone ? 'border-red-400' : ''}`}
              placeholder="e.g. 9864012345"
            />
            {errors.phone && <p className="text-xs text-red-600 mt-1">{errors.phone}</p>}
          </div>

          <div>
            <label className={labelClass}>Email Address (Optional)</label>
            <input
              type="email"
              value={form.email ?? ''}
              onChange={(e) => updateField('email', e.target.value || null)}
              className={inputClass}
              placeholder="e.g. birendas@gmail.com"
            />
          </div>

          <div>
            <label className={labelClass}>Service Area / District</label>
            <input
              list="district-options"
              type="text"
              value={form.service_area ?? ''}
              onChange={(e) => updateField('service_area', e.target.value || null)}
              className={inputClass}
              placeholder="Select or enter district (e.g. Kamrup Metropolitan, Nalbari)..."
            />
            <datalist id="district-options">
              {ASSAM_DISTRICTS.map((d) => (
                <option key={d} value={d} />
              ))}
            </datalist>
          </div>

          <div className="sm:col-span-2">
            <label className={labelClass}>Address / Base of Operations</label>
            <input
              type="text"
              value={form.address ?? ''}
              onChange={(e) => updateField('address', e.target.value || null)}
              className={inputClass}
              placeholder="e.g. Jalukbari, Guwahati, Assam"
            />
          </div>
        </div>
      </fieldset>

      <fieldset>
        <legend className="text-base font-semibold text-gray-900 mb-3">Labor Rates & Availability</legend>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label className={labelClass}>Standard Rate (₹)</label>
            <input
              type="number"
              min="0"
              step="1"
              value={form.rate_amount ?? ''}
              onChange={(e) => updateField('rate_amount', e.target.value ? Number(e.target.value) : null)}
              className={inputClass}
              placeholder="e.g. 950"
            />
          </div>

          <div>
            <label className={labelClass}>Rate Unit</label>
            <select
              value={form.rate_unit ?? 'per_day'}
              onChange={(e) => updateField('rate_unit', e.target.value as RateUnit)}
              className={inputClass}
            >
              {RATE_UNITS.map((u) => (
                <option key={u} value={u}>
                  {u.replace('_', ' ').toUpperCase()}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className={labelClass}>Status</label>
            <select
              value={form.is_active ? 'active' : 'inactive'}
              onChange={(e) => updateField('is_active', e.target.value === 'active')}
              className={inputClass}
            >
              <option value="active">Active & Available</option>
              <option value="inactive">Inactive / On Another Site</option>
            </select>
          </div>

          <div className="sm:col-span-3">
            <label className={labelClass}>Notes & Skill Evaluation</label>
            <textarea
              rows={3}
              value={form.notes ?? ''}
              onChange={(e) => updateField('notes', e.target.value || null)}
              className={inputClass}
              placeholder="Team size, past performance on RCC slab, tool ownership, reliability notes..."
            />
          </div>
        </div>
      </fieldset>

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
          {saving ? 'Saving...' : isEdit ? 'Update Contractor' : 'Add Contractor'}
        </button>
      </div>
    </form>
  )
}
