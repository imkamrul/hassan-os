import { useState, useMemo } from 'react'
import { Save, X, AlertCircle, Plus, Check } from 'lucide-react'
import type { Contractor, ContractorInsert, ContractorUpdate, ContractorEntityType, RateUnit } from '../types/contractor'
import { CONTRACTOR_SPECIALIZATIONS, RATE_UNITS, ASSAM_DISTRICTS } from '../types/contractor'

interface ContractorFormProps {
  contractor?: Contractor | null
  onSave: (data: ContractorInsert | ContractorUpdate) => Promise<boolean>
  onCancel: () => void
  saving: boolean
  error: string | null
}

export function ContractorForm({ contractor, onSave, onCancel, saving, error }: ContractorFormProps) {
  const isEdit = Boolean(contractor)

  const [form, setForm] = useState<ContractorInsert>(() => {
    if (contractor) {
      // Parse districts from contractor.service_districts or parse from service_area string
      let initialDistricts: string[] = []
      if (contractor.service_districts && Array.isArray(contractor.service_districts)) {
        initialDistricts = contractor.service_districts
      } else if (contractor.service_area) {
        initialDistricts = contractor.service_area
          .split(',')
          .map((s) => s.trim())
          .filter((s) => ASSAM_DISTRICTS.includes(s as (typeof ASSAM_DISTRICTS)[number]))
      }

      return {
        name: contractor.name,
        entity_type: contractor.entity_type,
        trade: contractor.trade,
        trade_other: contractor.trade_other || null,
        phone: contractor.phone,
        email: contractor.email,
        address: contractor.address,
        service_area: contractor.service_area,
        service_districts: initialDistricts,
        rate_amount: contractor.rate_amount,
        rate_unit: contractor.rate_unit,
        is_active: contractor.is_active,
        notes: contractor.notes,
        party_type: contractor.party_type || 'contractor',
        gstin: contractor.gstin || null,
      }
    }

    return {
      name: '',
      entity_type: 'individual',
      trade: 'Masonry / Brickwork',
      trade_other: null,
      phone: '',
      email: null,
      address: null,
      service_area: 'Kamrup Metropolitan',
      service_districts: ['Kamrup Metropolitan'],
      rate_amount: null,
      rate_unit: 'per_day',
      is_active: true,
      notes: null,
      party_type: 'contractor',
      gstin: null,
    }
  })

  const [errors, setErrors] = useState<{ name?: string; phone?: string; trade?: string; trade_other?: string }>({})
  const [submitAttempted, setSubmitAttempted] = useState(false)
  const [districtSearch, setDistrictSearch] = useState('')
  const [showDistrictDropdown, setShowDistrictDropdown] = useState(false)

  const selectedDistricts = form.service_districts || []

  const filteredDistricts = useMemo(() => {
    const q = districtSearch.trim().toLowerCase()
    return ASSAM_DISTRICTS.filter((d) => d.toLowerCase().includes(q))
  }, [districtSearch])

  function toggleDistrict(d: string) {
    let next: string[]
    if (selectedDistricts.includes(d)) {
      next = selectedDistricts.filter((item) => item !== d)
    } else {
      next = [...selectedDistricts, d]
    }
    updateField('service_districts', next)
    updateField('service_area', next.length > 0 ? next.join(', ') : null)
  }

  function removeDistrict(d: string) {
    const next = selectedDistricts.filter((item) => item !== d)
    updateField('service_districts', next)
    updateField('service_area', next.length > 0 ? next.join(', ') : null)
  }

  function clearAllDistricts() {
    updateField('service_districts', [])
    updateField('service_area', null)
  }

  function validate() {
    const errs: { name?: string; phone?: string; trade?: string; trade_other?: string } = {}
    if (!form.name || form.name.trim().length < 2) {
      errs.name = 'Name must be at least 2 characters.'
    }
    if (!form.phone || form.phone.replace(/\D/g, '').length < 10) {
      errs.phone = 'Enter a valid phone number (at least 10 digits).'
    }
    if (!form.trade || form.trade.trim().length < 2) {
      errs.trade = 'Trade or specialization is required.'
    }
    if (form.trade === 'Other — Specify' && (!form.trade_other || form.trade_other.trim().length < 2)) {
      errs.trade_other = 'Please specify the custom specialization.'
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
            <label className={labelClass}>Directory Role *</label>
            <select
              value={form.party_type ?? 'contractor'}
              onChange={(e) =>
                updateField('party_type', e.target.value as 'contractor' | 'supplier' | 'both')
              }
              className={inputClass}
            >
              <option value="contractor">Labor Contractor / Subcontractor</option>
              <option value="supplier">Material Supplier / Dealer</option>
              <option value="both">Both Contractor & Material Supplier</option>
            </select>
          </div>

          <div>
            <label className={labelClass}>GSTIN (Optional)</label>
            <input
              type="text"
              value={form.gstin ?? ''}
              onChange={(e) => updateField('gstin', e.target.value.toUpperCase() || null)}
              placeholder="e.g. 18AABCU9603R1ZM"
              className={`${inputClass} font-mono`}
            />
          </div>

          <div>
            <label className={labelClass}>Primary Trade / Specialization *</label>
            <select
              value={form.trade}
              onChange={(e) => {
                const val = e.target.value
                updateField('trade', val)
                if (val !== 'Other — Specify') {
                  updateField('trade_other', null)
                }
              }}
              className={`${inputClass} ${errors.trade ? 'border-red-400' : ''}`}
            >
              {CONTRACTOR_SPECIALIZATIONS.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
            {errors.trade && <p className="text-xs text-red-600 mt-1">{errors.trade}</p>}
          </div>

          {form.trade === 'Other — Specify' ? (
            <div>
              <label className={labelClass}>Specify Specialization *</label>
              <input
                type="text"
                required
                value={form.trade_other ?? ''}
                onChange={(e) => updateField('trade_other', e.target.value || null)}
                className={`${inputClass} ${errors.trade_other ? 'border-red-400' : ''}`}
                placeholder="e.g. Glass glazing, Tensile roofing..."
              />
              {errors.trade_other && <p className="text-xs text-red-600 mt-1">{errors.trade_other}</p>}
            </div>
          ) : (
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
          )}

          {form.trade === 'Other — Specify' && (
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
          )}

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

          {/* District-Based Service Areas */}
          <div className="sm:col-span-2">
            <div className="flex items-center justify-between mb-1">
              <label className="text-sm font-medium text-gray-700">
                Service Districts ({selectedDistricts.length} selected)
              </label>
              {selectedDistricts.length > 0 && (
                <button
                  type="button"
                  onClick={clearAllDistricts}
                  className="text-xs text-red-600 hover:text-red-800 transition-colors"
                >
                  Clear all districts
                </button>
              )}
            </div>

            {/* Selected District Chips */}
            {selectedDistricts.length > 0 ? (
              <div className="flex flex-wrap gap-1.5 p-2 mb-2 bg-gray-50 border border-gray-200 rounded-lg min-h-[42px] items-center">
                {selectedDistricts.map((d) => (
                  <span
                    key={d}
                    className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded-full bg-primary-100 text-primary-900 border border-primary-200"
                  >
                    {d}
                    <button
                      type="button"
                      onClick={() => removeDistrict(d)}
                      className="p-0.5 rounded-full hover:bg-primary-200 text-primary-700"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </span>
                ))}
              </div>
            ) : (
              <p className="text-xs text-gray-500 mb-2 italic">No specific districts selected (available anywhere).</p>
            )}

            {/* Searchable Multi-Select Dropdown Container */}
            <div className="relative">
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={districtSearch}
                  onFocus={() => setShowDistrictDropdown(true)}
                  onChange={(e) => {
                    setDistrictSearch(e.target.value)
                    setShowDistrictDropdown(true)
                  }}
                  placeholder="Search and select from 35 Assam districts..."
                  className={inputClass}
                />
                <button
                  type="button"
                  onClick={() => setShowDistrictDropdown((prev) => !prev)}
                  className="px-3 py-2 text-xs font-medium bg-gray-100 hover:bg-gray-200 border border-gray-300 rounded-lg shrink-0"
                >
                  {showDistrictDropdown ? 'Close' : 'Browse Districts'}
                </button>
              </div>

              {showDistrictDropdown && (
                <div className="absolute z-20 left-0 right-0 mt-1 max-h-56 overflow-y-auto bg-white border border-gray-300 rounded-lg shadow-lg p-2 divide-y divide-gray-100">
                  <div className="flex items-center justify-between pb-1.5 px-2 text-xs font-semibold text-gray-500">
                    <span>Select Districts ({filteredDistricts.length} found)</span>
                    <button
                      type="button"
                      onClick={() => setShowDistrictDropdown(false)}
                      className="text-primary-800 hover:underline"
                    >
                      Done
                    </button>
                  </div>
                  <div className="pt-1.5 grid grid-cols-1 sm:grid-cols-2 gap-1">
                    {filteredDistricts.map((d) => {
                      const isSelected = selectedDistricts.includes(d)
                      return (
                        <button
                          key={d}
                          type="button"
                          onClick={() => toggleDistrict(d)}
                          className={`flex items-center justify-between px-2.5 py-1.5 text-xs text-left rounded transition-colors ${
                            isSelected
                              ? 'bg-primary-950 text-white font-medium'
                              : 'hover:bg-gray-100 text-gray-800'
                          }`}
                        >
                          <span className="truncate">{d}</span>
                          {isSelected ? (
                            <Check className="h-3.5 w-3.5 shrink-0" />
                          ) : (
                            <Plus className="h-3 w-3 text-gray-400 shrink-0" />
                          )}
                        </button>
                      )
                    })}
                    {filteredDistricts.length === 0 && (
                      <p className="p-3 text-xs text-gray-500 text-center col-span-2">
                        No districts match "{districtSearch}".
                      </p>
                    )}
                  </div>
                </div>
              )}
            </div>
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
            <label className={labelClass}>Standard Rate (₹) [1x Scale]</label>
            <input
              type="number"
              min="0"
              step="1"
              value={form.rate_amount ?? ''}
              onChange={(e) => updateField('rate_amount', e.target.value ? Number(e.target.value) : null)}
              className={inputClass}
              placeholder="e.g. 500"
            />
            <p className="text-[11px] text-gray-500 mt-1">Exact unit rate (e.g. ₹500/day or ₹45/sqft).</p>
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
