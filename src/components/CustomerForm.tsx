import { useState } from 'react'
import { Save, X, AlertCircle, AlertTriangle } from 'lucide-react'
import type { Customer, CustomerInsert, CustomerUpdate } from '../types/customer'
import { checkCustomerPhoneExists } from '../services/customerService'

interface CustomerFormProps {
  customer?: Customer | null
  onSave: (data: CustomerInsert | CustomerUpdate) => Promise<boolean>
  onCancel: () => void
  saving: boolean
  error: string | null
}

interface FormErrors {
  name?: string
  phone?: string
}

export function CustomerForm({ customer, onSave, onCancel, saving, error }: CustomerFormProps) {
  const isEdit = Boolean(customer)

  const [form, setForm] = useState<CustomerInsert>(() => customer ? {
    name: customer.name,
    phone: customer.phone,
    email: customer.email,
    address: customer.address,
    notes: customer.notes,
    source_lead_id: customer.source_lead_id,
  } : {
    name: '',
    phone: '',
    email: null,
    address: null,
    notes: null,
    source_lead_id: null,
  })

  const [errors, setErrors] = useState<FormErrors>({})
  const [duplicateWarning, setDuplicateWarning] = useState<string | null>(null)
  const [submitAttempted, setSubmitAttempted] = useState(false)

  function validate(): FormErrors {
    const errs: FormErrors = {}
    if (!form.name || form.name.trim().length < 2) {
      errs.name = 'Name must be at least 2 characters.'
    }
    if (!form.phone || form.phone.replace(/\D/g, '').length < 10) {
      errs.phone = 'Enter a valid phone number (at least 10 digits).'
    }
    return errs
  }

  async function handlePhoneBlur() {
    if (form.phone && form.phone.replace(/\D/g, '').length >= 10) {
      const existing = await checkCustomerPhoneExists(form.phone, customer?.id)
      if (existing) {
        setDuplicateWarning(`A customer already exists with this phone number: ${existing.name}.`)
      } else {
        setDuplicateWarning(null)
      }
    } else {
      setDuplicateWarning(null)
    }
  }

  function updateField<K extends keyof CustomerInsert>(key: K, value: CustomerInsert[K]) {
    setForm((prev) => ({ ...prev, [key]: value }))
    if (submitAttempted) {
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

    await onSave(form)
  }

  const inputClass =
    'w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-primary-500 transition-colors'
  const labelClass = 'block text-sm font-medium text-gray-700 mb-1'
  const errorClass = 'text-xs text-red-600 mt-1'

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {error && (
        <div className="flex items-start gap-2 p-3 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700">
          <AlertCircle className="h-4 w-4 mt-0.5 shrink-0" />
          {error}
        </div>
      )}

      {duplicateWarning && (
        <div className="flex items-start gap-2 p-3 bg-amber-50 border border-amber-200 rounded-lg text-sm text-amber-800">
          <AlertTriangle className="h-4 w-4 mt-0.5 shrink-0 text-amber-600" />
          <span>{duplicateWarning}</span>
        </div>
      )}

      <fieldset>
        <legend className="text-base font-semibold text-gray-900 mb-3">Customer Information</legend>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className={labelClass}>Customer Name *</label>
            <input
              type="text"
              required
              value={form.name}
              onChange={(e) => updateField('name', e.target.value)}
              className={`${inputClass} ${errors.name ? 'border-red-400' : ''}`}
              placeholder="e.g. Ramesh Chandra"
            />
            {errors.name && <p className={errorClass}>{errors.name}</p>}
          </div>

          <div>
            <label className={labelClass}>Phone Number *</label>
            <input
              type="tel"
              required
              value={form.phone}
              onBlur={handlePhoneBlur}
              onChange={(e) => updateField('phone', e.target.value)}
              className={`${inputClass} ${errors.phone ? 'border-red-400' : ''}`}
              placeholder="e.g. 9876543210"
            />
            {errors.phone && <p className={errorClass}>{errors.phone}</p>}
          </div>

          <div>
            <label className={labelClass}>Email Address</label>
            <input
              type="email"
              value={form.email ?? ''}
              onChange={(e) => updateField('email', e.target.value || null)}
              className={inputClass}
              placeholder="e.g. ramesh@gmail.com"
            />
          </div>

          <div>
            <label className={labelClass}>Site / Residential Address</label>
            <input
              type="text"
              value={form.address ?? ''}
              onChange={(e) => updateField('address', e.target.value || null)}
              className={inputClass}
              placeholder="e.g. Zoo Road, Guwahati, Assam"
            />
          </div>

          <div className="sm:col-span-2">
            <label className={labelClass}>Customer Notes & Requirements</label>
            <textarea
              rows={4}
              value={form.notes ?? ''}
              onChange={(e) => updateField('notes', e.target.value || null)}
              className={inputClass}
              placeholder="Record any preferences, plot specifics, or communication notes..."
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
          {saving ? 'Saving...' : isEdit ? 'Update Customer' : 'Add Customer'}
        </button>
      </div>
    </form>
  )
}
