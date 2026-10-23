import { useState } from 'react'
import { Save, X, AlertCircle } from 'lucide-react'
import type { FollowUp, FollowUpInsert, FollowUpUpdate, FollowUpPriority, FollowUpStatus } from '../types/followUp'
import { FOLLOW_UP_PRIORITIES, FOLLOW_UP_STATUSES } from '../types/followUp'
import type { Lead } from '../types/lead'
import type { Customer } from '../types/customer'
import type { Project } from '../types/project'

interface FollowUpFormProps {
  followUp?: FollowUp | null
  leads: Lead[]
  customers: Customer[]
  projects: Project[]
  onSave: (data: FollowUpInsert | FollowUpUpdate) => Promise<boolean>
  onCancel: () => void
  saving: boolean
  error: string | null
}

export function FollowUpForm({
  followUp, leads, customers, projects, onSave, onCancel, saving, error,
}: FollowUpFormProps) {
  const isEdit = Boolean(followUp)

  const [form, setForm] = useState<FollowUpInsert>(() => followUp ? {
    title: followUp.title,
    notes: followUp.notes,
    due_date: followUp.due_date,
    due_time: followUp.due_time,
    status: followUp.status,
    priority: followUp.priority,
    lead_id: followUp.lead_id,
    customer_id: followUp.customer_id,
    project_id: followUp.project_id,
  } : {
    title: '',
    notes: null,
    due_date: new Date().toISOString().split('T')[0],
    due_time: '10:00',
    status: 'Pending',
    priority: 'Medium',
    lead_id: null,
    customer_id: null,
    project_id: null,
  })

  const [titleError, setTitleError] = useState<string | null>(null)

  function updateField<K extends keyof FollowUpInsert>(key: K, value: FollowUpInsert[K]) {
    setForm((prev) => ({ ...prev, [key]: value }))
    if (key === 'title') setTitleError(null)
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!form.title || form.title.trim().length < 2) {
      setTitleError('Title must be at least 2 characters.')
      return
    }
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
        <legend className="text-base font-semibold text-gray-900 mb-3">Follow-up Task Details</legend>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="sm:col-span-2">
            <label className={labelClass}>Task Title / Purpose *</label>
            <input
              type="text"
              required
              value={form.title}
              onChange={(e) => updateField('title', e.target.value)}
              className={`${inputClass} ${titleError ? 'border-red-400' : ''}`}
              placeholder="e.g. Call client regarding quotation review, site visit discussion"
            />
            {titleError && <p className="text-xs text-red-600 mt-1">{titleError}</p>}
          </div>

          <div>
            <label className={labelClass}>Due Date *</label>
            <input
              type="date"
              required
              value={form.due_date}
              onChange={(e) => updateField('due_date', e.target.value)}
              className={inputClass}
            />
          </div>

          <div>
            <label className={labelClass}>Due Time</label>
            <input
              type="time"
              value={form.due_time ?? ''}
              onChange={(e) => updateField('due_time', e.target.value || null)}
              className={inputClass}
            />
          </div>

          <div>
            <label className={labelClass}>Priority</label>
            <select
              value={form.priority}
              onChange={(e) => updateField('priority', e.target.value as FollowUpPriority)}
              className={inputClass}
            >
              {FOLLOW_UP_PRIORITIES.map((p) => (
                <option key={p} value={p}>{p}</option>
              ))}
            </select>
          </div>

          <div>
            <label className={labelClass}>Status</label>
            <select
              value={form.status}
              onChange={(e) => updateField('status', e.target.value as FollowUpStatus)}
              className={inputClass}
            >
              {FOLLOW_UP_STATUSES.map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
          </div>

          <div className="sm:col-span-2">
            <label className={labelClass}>Details & Action Items</label>
            <textarea
              rows={3}
              value={form.notes ?? ''}
              onChange={(e) => updateField('notes', e.target.value || null)}
              className={inputClass}
              placeholder="Specific points to discuss or instructions for follow-up..."
            />
          </div>
        </div>
      </fieldset>

      <fieldset>
        <legend className="text-base font-semibold text-gray-900 mb-3">Link Association (Optional)</legend>
        <p className="text-xs text-gray-500 mb-3">Associate this reminder with an active lead, customer or construction project.</p>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label className={labelClass}>Linked Lead</label>
            <select
              value={form.lead_id ?? ''}
              onChange={(e) => updateField('lead_id', e.target.value || null)}
              className={inputClass}
            >
              <option value="">None</option>
              {leads.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.name} ({l.phone})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className={labelClass}>Linked Customer</label>
            <select
              value={form.customer_id ?? ''}
              onChange={(e) => updateField('customer_id', e.target.value || null)}
              className={inputClass}
            >
              <option value="">None</option>
              {customers.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} ({c.phone})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className={labelClass}>Linked Project</label>
            <select
              value={form.project_id ?? ''}
              onChange={(e) => updateField('project_id', e.target.value || null)}
              className={inputClass}
            >
              <option value="">None</option>
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} ({p.project_code})
                </option>
              ))}
            </select>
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
          {saving ? 'Saving...' : isEdit ? 'Update Follow-up' : 'Create Follow-up'}
        </button>
      </div>
    </form>
  )
}
