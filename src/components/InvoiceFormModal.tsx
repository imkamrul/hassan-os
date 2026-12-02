import { useState, useEffect, useMemo } from 'react'
import { Plus, Trash2, X, AlertCircle, FileText } from 'lucide-react'
import { GST_STATES, type InvoiceItemInsert, type InvoiceStatus } from '../types/payment'
import type { Project, ProjectMilestone } from '../types/project'
import { computeInvoiceTotals } from '../lib/financeAccounting'
import { createInvoice, generateInvoiceNumber } from '../services/paymentService'
import { fetchProjectMilestones } from '../services/projectWorkService'

interface InvoiceFormModalProps {
  open: boolean
  projects: Project[]
  defaultProjectId?: string
  onClose: () => void
  onCreated: () => Promise<void> | void
}

interface DraftLine {
  description: string
  hsn_sac_code: string
  quantity: string
  unit: string
  unit_price: string
}

export function InvoiceFormModal({
  open,
  projects,
  defaultProjectId,
  onClose,
  onCreated,
}: InvoiceFormModalProps) {
  const [projectId, setProjectId] = useState(() =>
    defaultProjectId && defaultProjectId !== 'all' ? defaultProjectId : ''
  )
  const [milestoneId, setMilestoneId] = useState('')
  const [milestones, setMilestones] = useState<ProjectMilestone[]>([])
  const [issueDate, setIssueDate] = useState(() => new Date().toISOString().split('T')[0])
  const [dueDate, setDueDate] = useState('')
  const [status, setStatus] = useState<InvoiceStatus>('Issued')
  const [placeOfSupply, setPlaceOfSupply] = useState<string>('Assam (18)')
  const [clientGstin, setClientGstin] = useState('')
  const [discountAmount, setDiscountAmount] = useState('0')
  const [gstPreset, setGstPreset] = useState<'0' | '5' | '12' | '18'>('18')
  const [notes, setNotes] = useState('')
  const [terms, setTerms] = useState(
    '1. Payment due within 15 days of invoice date.\n2. All disputes subject to Guwahati jurisdiction.'
  )
  const [lines, setLines] = useState<DraftLine[]>([
    { description: '', hsn_sac_code: '9954', quantity: '1', unit: 'Lumpsum', unit_price: '' },
  ])
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!open || !projectId) return
    let cancelled = false
    fetchProjectMilestones(projectId).then((res) => {
      if (!cancelled && res.data) setMilestones(res.data)
    })
    return () => {
      cancelled = true
    }
  }, [open, projectId])

  const isIntraStateAssam = placeOfSupply === 'Assam (18)'
  const totalRate = Number(gstPreset)
  const cgstRate = isIntraStateAssam ? totalRate / 2 : 0
  const sgstRate = isIntraStateAssam ? totalRate / 2 : 0
  const igstRate = isIntraStateAssam ? 0 : totalRate

  const totals = useMemo(
    () =>
      computeInvoiceTotals({
        items: lines.map((l) => ({
          quantity: Number(l.quantity) || 0,
          unitPrice: Number(l.unit_price) || 0,
        })),
        discountAmount: Number(discountAmount) || 0,
        cgstRate,
        sgstRate,
        igstRate,
      }),
    [lines, discountAmount, cgstRate, sgstRate, igstRate]
  )

  if (!open) return null

  function updateLine(index: number, field: keyof DraftLine, value: string) {
    setLines((prev) =>
      prev.map((row, idx) => (idx === index ? { ...row, [field]: value } : row))
    )
  }

  function addLine() {
    setLines((prev) => [
      ...prev,
      { description: '', hsn_sac_code: '9954', quantity: '1', unit: 'Lumpsum', unit_price: '' },
    ])
  }

  function removeLine(index: number) {
    setLines((prev) => (prev.length > 1 ? prev.filter((_, idx) => idx !== index) : prev))
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    const selectedProj = projects.find((p) => p.id === projectId)
    if (!selectedProj) {
      setError('Please select a target project.')
      return
    }
    const validLines = lines.filter((l) => l.description.trim().length >= 2)
    if (validLines.length === 0) {
      setError('Enter at least one line item description.')
      return
    }
    if (totals.grandTotal <= 0) {
      setError('Invoice grand total must be greater than zero.')
      return
    }

    const itemInserts: InvoiceItemInsert[] = validLines.map((l, idx) => {
      const qty = Math.max(0.001, Number(l.quantity) || 1)
      const rate = Math.max(0, Number(l.unit_price) || 0)
      return {
        description: l.description.trim(),
        hsn_sac_code: l.hsn_sac_code.trim() || '9954',
        quantity: qty,
        unit: l.unit.trim() || 'Lumpsum',
        unit_price: rate,
        taxable_amount: Math.round((qty * rate + Number.EPSILON) * 100) / 100,
        sort_order: idx + 1,
      }
    })

    setSaving(true)
    setError(null)
    const res = await createInvoice(
      {
        invoice_number: generateInvoiceNumber(),
        project_id: selectedProj.id,
        customer_id: selectedProj.customer_id || null,
        milestone_id: milestoneId || null,
        issue_date: issueDate,
        due_date: dueDate || null,
        status,
        place_of_supply: placeOfSupply,
        client_gstin: clientGstin.trim() || null,
        subtotal: totals.subtotal,
        discount_amount: totals.discountAmount,
        cgst_rate: cgstRate,
        sgst_rate: sgstRate,
        igst_rate: igstRate,
        tax_amount: totals.taxAmount,
        grand_total: totals.grandTotal,
        advance_adjusted: 0,
        amount_paid: 0,
        notes: notes.trim() || null,
        terms_conditions: terms.trim() || null,
      },
      itemInserts
    )
    setSaving(false)

    if (res.error) {
      setError(res.error)
      return
    }

    setLines([{ description: '', hsn_sac_code: '9954', quantity: '1', unit: 'Lumpsum', unit_price: '' }])
    setDiscountAmount('0')
    setNotes('')
    onClose()
    await onCreated()
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 overflow-y-auto">
      <div className="bg-white rounded-xl shadow-xl border border-gray-200 w-full max-w-3xl my-6 overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b bg-gray-50">
          <h3 className="text-base font-bold text-gray-900 flex items-center gap-2">
            <FileText className="h-5 w-5 text-primary-700" />
            Issue GST Tax Invoice
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600 p-1 rounded-lg"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4 max-h-[82vh] overflow-y-auto">
          {error && (
            <div className="p-3 bg-red-50 border border-red-200 text-red-700 text-xs rounded-lg flex items-center gap-2">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1">Project Site *</label>
              <select
                required
                value={projectId}
                onChange={(e) => {
                  const val = e.target.value
                  setProjectId(val)
                  setMilestoneId('')
                  if (!val) setMilestones([])
                }}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-xs"
              >
                <option value="">Select a project...</option>
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.project_code} — {p.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1">Milestone Stage (Optional)</label>
              <select
                value={milestoneId}
                onChange={(e) => {
                  const mid = e.target.value
                  setMilestoneId(mid)
                  const ms = milestones.find((m) => m.id === mid)
                  if (ms && lines.length === 1 && !lines[0].description) {
                    updateLine(0, 'description', `Stage Billing: ${ms.title}`)
                  }
                }}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-xs"
              >
                <option value="">General billing / Custom items</option>
                {milestones.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.sequence_order}. {m.title} ({m.payment_percentage}%)
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1">Issue Date *</label>
              <input
                type="date"
                required
                value={issueDate}
                onChange={(e) => setIssueDate(e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1">Due Date</label>
              <input
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1">Place of Supply</label>
              <select
                value={placeOfSupply}
                onChange={(e) => setPlaceOfSupply(e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-xs"
              >
                {GST_STATES.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1">GST Rate</label>
              <select
                value={gstPreset}
                onChange={(e) => setGstPreset(e.target.value as '0' | '5' | '12' | '18')}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-xs"
              >
                <option value="18">18% ({isIntraStateAssam ? '9% CGST + 9% SGST' : '18% IGST'})</option>
                <option value="12">12% ({isIntraStateAssam ? '6% CGST + 6% SGST' : '12% IGST'})</option>
                <option value="5">5% ({isIntraStateAssam ? '2.5% CGST + 2.5% SGST' : '5% IGST'})</option>
                <option value="0">0% (Exempt / Unregistered)</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1">Client GSTIN (Optional)</label>
              <input
                type="text"
                value={clientGstin}
                onChange={(e) => setClientGstin(e.target.value.toUpperCase())}
                placeholder="e.g. 18AABCU9603R1ZM"
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-xs font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1">Discount (₹)</label>
              <input
                type="number"
                min="0"
                step="0.01"
                value={discountAmount}
                onChange={(e) => setDiscountAmount(e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-xs font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1">Status</label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as InvoiceStatus)}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-xs"
              >
                <option value="Issued">Issued (Recognize Earned Revenue)</option>
                <option value="Draft">Draft (Proforma Only)</option>
              </select>
            </div>
          </div>

          {/* Line Items */}
          <div className="border border-gray-200 rounded-xl p-3 space-y-2 bg-gray-50/50">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-gray-700 uppercase tracking-wider">Billing Items</span>
              <button
                type="button"
                onClick={addLine}
                className="text-xs font-semibold text-primary-700 hover:underline inline-flex items-center gap-1"
              >
                <Plus className="h-3.5 w-3.5" />
                Add Item
              </button>
            </div>

            {lines.map((line, idx) => (
              <div key={idx} className="grid grid-cols-12 gap-2 items-center bg-white p-2 rounded-lg border border-gray-200">
                <div className="col-span-12 sm:col-span-5">
                  <input
                    type="text"
                    required
                    value={line.description}
                    onChange={(e) => updateLine(idx, 'description', e.target.value)}
                    placeholder="Work / service description *"
                    className="w-full px-2.5 py-1.5 border border-gray-300 rounded text-xs"
                  />
                </div>
                <div className="col-span-4 sm:col-span-2">
                  <input
                    type="text"
                    value={line.hsn_sac_code}
                    onChange={(e) => updateLine(idx, 'hsn_sac_code', e.target.value)}
                    placeholder="SAC 9954"
                    className="w-full px-2 py-1.5 border border-gray-300 rounded text-xs font-mono"
                  />
                </div>
                <div className="col-span-3 sm:col-span-1">
                  <input
                    type="number"
                    min="0.01"
                    step="0.01"
                    value={line.quantity}
                    onChange={(e) => updateLine(idx, 'quantity', e.target.value)}
                    placeholder="Qty"
                    className="w-full px-2 py-1.5 border border-gray-300 rounded text-xs font-mono"
                  />
                </div>
                <div className="col-span-5 sm:col-span-1">
                  <input
                    type="text"
                    value={line.unit}
                    onChange={(e) => updateLine(idx, 'unit', e.target.value)}
                    placeholder="Unit"
                    className="w-full px-2 py-1.5 border border-gray-300 rounded text-xs"
                  />
                </div>
                <div className="col-span-9 sm:col-span-2">
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    required
                    value={line.unit_price}
                    onChange={(e) => updateLine(idx, 'unit_price', e.target.value)}
                    placeholder="Rate ₹ *"
                    className="w-full px-2.5 py-1.5 border border-gray-300 rounded text-xs font-mono"
                  />
                </div>
                <div className="col-span-3 sm:col-span-1 text-right">
                  <button
                    type="button"
                    onClick={() => removeLine(idx)}
                    disabled={lines.length === 1}
                    className="p-1 text-gray-400 hover:text-red-600 disabled:opacity-30"
                    title="Remove line"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>

          {/* Computed Totals Summary */}
          <div className="bg-gray-50 border border-gray-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
            <div className="space-y-1 text-gray-600">
              <p>Subtotal: <span className="font-mono font-semibold text-gray-900">₹{totals.subtotal.toLocaleString('en-IN')}</span></p>
              <p>Taxable Value: <span className="font-mono font-semibold text-gray-900">₹{totals.taxableValue.toLocaleString('en-IN')}</span></p>
              <p>
                GST ({totalRate}%):{' '}
                <span className="font-mono font-semibold text-gray-900">₹{totals.taxAmount.toLocaleString('en-IN')}</span>
                {isIntraStateAssam && totalRate > 0 && (
                  <span className="text-gray-400 ml-1">
                    (CGST ₹{totals.cgstAmount.toLocaleString('en-IN')} + SGST ₹{totals.sgstAmount.toLocaleString('en-IN')})
                  </span>
                )}
              </p>
            </div>
            <div className="text-left sm:text-right">
              <p className="text-[11px] uppercase font-semibold text-gray-500">Grand Total (INR)</p>
              <p className="text-2xl font-bold font-mono text-primary-950">
                ₹{totals.grandTotal.toLocaleString('en-IN')}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1">Notes</label>
              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Work progress or measurement reference..."
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1">Terms & Conditions</label>
              <input
                type="text"
                value={terms}
                onChange={(e) => setTerms(e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-xs"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-medium text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 text-xs font-semibold text-white bg-primary-950 rounded-lg hover:bg-primary-900 disabled:opacity-50"
            >
              {saving ? 'Issuing Invoice...' : 'Create & Save GST Invoice'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
