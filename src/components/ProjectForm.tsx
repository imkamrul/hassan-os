import { useState } from 'react'
import { Save, X, AlertCircle } from 'lucide-react'
import type { Project, ProjectInsert, ProjectUpdate, ProjectType, ProjectStatus, ServiceWorkflow } from '../types/project'
import { PROJECT_STATUSES, PROJECT_TYPES, SERVICE_WORKFLOWS, generateProjectCodeHint } from '../types/project'
import type { Customer } from '../types/customer'

interface ProjectFormProps {
  project?: Project | null
  customers: Customer[]
  existingProjectCount?: number
  onSave: (data: ProjectInsert | ProjectUpdate) => Promise<boolean>
  onCancel: () => void
  saving: boolean
  error: string | null
}

interface FormErrors {
  name?: string
  project_code?: string
  customer_id?: string
  site_address?: string
  contract_value?: string
  dates?: string
}

export function ProjectForm({
  project,
  customers,
  existingProjectCount = 0,
  onSave,
  onCancel,
  saving,
  error,
}: ProjectFormProps) {
  const isEdit = Boolean(project)

  const [form, setForm] = useState<ProjectInsert>(() => project ? {
    name: project.name,
    project_code: project.project_code,
    customer_id: project.customer_id,
    project_type: project.project_type,
    service_workflow: project.service_workflow ?? 'turnkey',
    progress_pct: project.progress_pct ?? 0,
    site_address: project.site_address,
    description: project.description,
    contract_value: project.contract_value,
    start_date: project.start_date,
    planned_completion_date: project.planned_completion_date,
    actual_completion_date: project.actual_completion_date,
    status: project.status,
    notes: project.notes,
  } : {
    name: '',
    project_code: generateProjectCodeHint(existingProjectCount),
    customer_id: customers.length > 0 ? customers[0].id : '',
    project_type: 'residential',
    service_workflow: 'turnkey',
    progress_pct: 0,
    site_address: '',
    description: null,
    contract_value: 0,
    start_date: null,
    planned_completion_date: null,
    actual_completion_date: null,
    status: 'Planning',
    notes: null,
  })

  const [errors, setErrors] = useState<FormErrors>({})
  const [submitAttempted, setSubmitAttempted] = useState(false)

  function validate(): FormErrors {
    const errs: FormErrors = {}
    if (!form.name || form.name.trim().length < 2) {
      errs.name = 'Project name must be at least 2 characters.'
    }
    if (!form.project_code || form.project_code.trim().length < 2) {
      errs.project_code = 'Project code is required.'
    }
    if (!form.customer_id) {
      errs.customer_id = 'Please select a customer.'
    }
    if (!form.site_address || form.site_address.trim().length < 3) {
      errs.site_address = 'Site address is required.'
    }
    if (form.contract_value < 0) {
      errs.contract_value = 'Contract value cannot be negative.'
    }
    if (form.start_date && form.planned_completion_date && form.planned_completion_date < form.start_date) {
      errs.dates = 'Planned completion date cannot be earlier than start date.'
    }
    return errs
  }

  function updateField<K extends keyof ProjectInsert>(key: K, value: ProjectInsert[K]) {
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

      {errors.dates && (
        <div className="flex items-start gap-2 p-3 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700">
          <AlertCircle className="h-4 w-4 mt-0.5 shrink-0" />
          {errors.dates}
        </div>
      )}

      <fieldset>
        <legend className="text-base font-semibold text-gray-900 mb-3">Project General Information</legend>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className={labelClass}>Project Name *</label>
            <input
              type="text"
              required
              value={form.name}
              onChange={(e) => updateField('name', e.target.value)}
              className={`${inputClass} ${errors.name ? 'border-red-400' : ''}`}
              placeholder="e.g. Duplex Villa Construction - Dispur"
            />
            {errors.name && <p className={errorClass}>{errors.name}</p>}
          </div>

          <div>
            <label className={labelClass}>Project Code *</label>
            <input
              type="text"
              required
              value={form.project_code}
              onChange={(e) => updateField('project_code', e.target.value)}
              className={`${inputClass} ${errors.project_code ? 'border-red-400' : ''}`}
              placeholder="e.g. HC-2026-001"
            />
            {errors.project_code && <p className={errorClass}>{errors.project_code}</p>}
          </div>

          <div>
            <label className={labelClass}>Client / Customer *</label>
            <select
              value={form.customer_id}
              onChange={(e) => updateField('customer_id', e.target.value)}
              className={`${inputClass} ${errors.customer_id ? 'border-red-400' : ''}`}
            >
              {customers.length === 0 ? (
                <option value="">No customers found - Add a customer first</option>
              ) : (
                customers.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} ({c.phone})
                  </option>
                ))
              )}
            </select>
            {errors.customer_id && <p className={errorClass}>{errors.customer_id}</p>}
          </div>

          <div>
            <label className={labelClass}>Project Type *</label>
            <select
              value={form.project_type}
              onChange={(e) => updateField('project_type', e.target.value as ProjectType)}
              className={inputClass}
            >
              {PROJECT_TYPES.map((t) => (
                <option key={t} value={t}>
                  {t.charAt(0).toUpperCase() + t.slice(1)}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className={labelClass}>Service Workflow *</label>
            <select
              value={form.service_workflow ?? 'turnkey'}
              onChange={(e) => updateField('service_workflow', e.target.value as ServiceWorkflow)}
              className={inputClass}
            >
              {SERVICE_WORKFLOWS.map((wf) => (
                <option key={wf.value} value={wf.value}>
                  {wf.label}
                </option>
              ))}
            </select>
          </div>

          <div className="sm:col-span-2">
            <label className={labelClass}>Site Location / Address *</label>
            <input
              type="text"
              required
              value={form.site_address}
              onChange={(e) => updateField('site_address', e.target.value)}
              className={`${inputClass} ${errors.site_address ? 'border-red-400' : ''}`}
              placeholder="e.g. Plot 42, Beltola, Guwahati, Assam"
            />
            {errors.site_address && <p className={errorClass}>{errors.site_address}</p>}
          </div>

          <div className="sm:col-span-2">
            <label className={labelClass}>Scope of Work / Description</label>
            <textarea
              rows={3}
              value={form.description ?? ''}
              onChange={(e) => updateField('description', e.target.value || null)}
              className={inputClass}
              placeholder="G+1 residential structure, RCC framing, brick masonry, finishings..."
            />
          </div>
        </div>
      </fieldset>

      <fieldset>
        <legend className="text-base font-semibold text-gray-900 mb-3">Timeline, Value & Status</legend>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className={labelClass}>Contract Value (₹) *</label>
            <input
              type="number"
              min="0"
              step="1000"
              required
              value={form.contract_value}
              onChange={(e) => updateField('contract_value', Number(e.target.value))}
              className={`${inputClass} ${errors.contract_value ? 'border-red-400' : ''}`}
              placeholder="e.g. 4500000"
            />
            {errors.contract_value && <p className={errorClass}>{errors.contract_value}</p>}
          </div>

          <div>
            <label className={labelClass}>Status</label>
            <select
              value={form.status}
              onChange={(e) => updateField('status', e.target.value as ProjectStatus)}
              className={inputClass}
            >
              {PROJECT_STATUSES.map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
          </div>

          <div>
            <label className={labelClass}>Start Date</label>
            <input
              type="date"
              value={form.start_date ?? ''}
              onChange={(e) => updateField('start_date', e.target.value || null)}
              className={inputClass}
            />
          </div>

          <div>
            <label className={labelClass}>Planned Completion Date</label>
            <input
              type="date"
              value={form.planned_completion_date ?? ''}
              onChange={(e) => updateField('planned_completion_date', e.target.value || null)}
              className={inputClass}
            />
          </div>

          {isEdit && (
            <div>
              <label className={labelClass}>Actual Completion Date</label>
              <input
                type="date"
                value={form.actual_completion_date ?? ''}
                onChange={(e) => updateField('actual_completion_date', e.target.value || null)}
                className={inputClass}
              />
            </div>
          )}

          <div className="sm:col-span-2">
            <label className={labelClass}>Internal Project Notes</label>
            <textarea
              rows={3}
              value={form.notes ?? ''}
              onChange={(e) => updateField('notes', e.target.value || null)}
              className={inputClass}
              placeholder="Material logistics, engineer assignments, sub-contractor notes..."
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
          disabled={saving || customers.length === 0}
          className="px-4 py-2 text-sm font-medium text-white bg-primary-950 rounded-lg hover:bg-primary-900 transition-colors inline-flex items-center gap-1.5 disabled:opacity-50"
        >
          <Save className="h-4 w-4" />
          {saving ? 'Saving...' : isEdit ? 'Update Project' : 'Create Project'}
        </button>
      </div>
    </form>
  )
}
