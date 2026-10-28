import { useState } from 'react'
import { Plus, Trash2, IndianRupee, AlertCircle } from 'lucide-react'
import type { Quotation, QuotationInsert, QuotationItemInsert, QuotationStatus } from '../types/quotation'
import { QUOTATION_STATUSES, QUOTATION_ITEM_UNITS } from '../types/quotation'
import { useCustomers } from '../hooks/useCustomers'
import { useProjects } from '../hooks/useProjects'
import { generateQuotationNumber } from '../services/quotationService'

interface QuotationFormProps {
  initialQuotation?: Quotation
  onSubmit: (quotation: QuotationInsert, items: QuotationItemInsert[]) => Promise<void>
  onCancel: () => void
  submitting: boolean
  error: string | null
}

export function QuotationForm({
  initialQuotation,
  onSubmit,
  onCancel,
  submitting,
  error: formError,
}: QuotationFormProps) {
  const { customers } = useCustomers()
  const { projects } = useProjects()

  const [quotationNumber, setQuotationNumber] = useState(initialQuotation?.quotation_number || '')
  const [title, setTitle] = useState(initialQuotation?.title || '')
  const [customerId, setCustomerId] = useState(initialQuotation?.customer_id || '')
  const [projectId, setProjectId] = useState(initialQuotation?.project_id || '')
  const [issueDate, setIssueDate] = useState(
    () => initialQuotation?.issue_date || new Date().toISOString().split('T')[0],
  )
  const [validUntil, setValidUntil] = useState(initialQuotation?.valid_until || '')
  const [status, setStatus] = useState<QuotationStatus>(initialQuotation?.status || 'Draft')
  const [discountAmount, setDiscountAmount] = useState<string>(
    initialQuotation?.discount_amount ? String(initialQuotation.discount_amount) : '0',
  )
  const [taxRate, setTaxRate] = useState<string>(
    initialQuotation?.tax_rate ? String(initialQuotation.tax_rate) : '18',
  )
  const [terms, setTerms] = useState(
    initialQuotation?.terms_conditions ||
      '1. 50% advance upon confirmation.\n2. 40% upon completion of RCC/Framing.\n3. 10% upon handover.',
  )
  const [notes, setNotes] = useState(initialQuotation?.notes || '')

  // Items
  const [items, setItems] = useState<QuotationItemInsert[]>(
    initialQuotation?.items && initialQuotation.items.length > 0
      ? initialQuotation.items.map((i) => ({
          item_order: i.item_order,
          category: i.category,
          description: i.description,
          quantity: i.quantity,
          unit: i.unit,
          unit_price: i.unit_price,
          amount: i.amount,
        }))
      : [
          {
            item_order: 1,
            category: 'Civil & Structure',
            description: 'Foundation & RCC Column construction',
            quantity: 1,
            unit: 'lumpsum',
            unit_price: 150000,
            amount: 150000,
          },
        ],
  )

  const [validationError, setValidationError] = useState<string | null>(null)

  const handleGenerateCode = async () => {
    const code = await generateQuotationNumber()
    setQuotationNumber(code)
  }

  const handleAddItem = () => {
    setItems((prev) => [
      ...prev,
      {
        item_order: prev.length + 1,
        category: 'Material & Labor',
        description: '',
        quantity: 1,
        unit: 'sqft',
        unit_price: 0,
        amount: 0,
      },
    ])
  }

  const handleRemoveItem = (index: number) => {
    if (items.length === 1) return
    setItems((prev) => prev.filter((_, i) => i !== index))
  }

  const handleItemChange = (
    index: number,
    field: keyof QuotationItemInsert,
    val: string | number,
  ) => {
    setItems((prev) => {
      const copy = [...prev]
      const current = { ...copy[index] }

      if (field === 'quantity' || field === 'unit_price') {
        const numVal = typeof val === 'string' ? parseFloat(val) || 0 : val
        ;(current as any)[field] = numVal
        current.amount = (field === 'quantity' ? numVal : current.quantity) * (field === 'unit_price' ? numVal : current.unit_price)
      } else {
        ;(current as any)[field] = val
      }

      copy[index] = current
      return copy
    })
  }

  // Calculate live totals
  const subtotal = items.reduce((sum, item) => sum + item.amount, 0)
  const discount = parseFloat(discountAmount) || 0
  const taxable = Math.max(0, subtotal - discount)
  const tax = parseFloat(taxRate) || 0
  const taxAmount = (taxable * tax) / 100
  const grandTotal = taxable + taxAmount

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()

    if (!quotationNumber.trim()) {
      setValidationError('Quotation number is required.')
      return
    }
    if (!title.trim()) {
      setValidationError('Quotation title is required.')
      return
    }
    if (!customerId) {
      setValidationError('Please select a customer.')
      return
    }
    if (items.some((i) => !i.description.trim() || i.quantity <= 0)) {
      setValidationError('All line items must have a description and quantity > 0.')
      return
    }

    setValidationError(null)

    const payload: QuotationInsert = {
      quotation_number: quotationNumber.trim(),
      title: title.trim(),
      customer_id: customerId,
      project_id: projectId || null,
      issue_date: issueDate,
      valid_until: validUntil || null,
      status,
      subtotal,
      discount_amount: discount,
      tax_rate: tax,
      tax_amount: taxAmount,
      grand_total: grandTotal,
      terms_conditions: terms.trim() || null,
      notes: notes.trim() || null,
    }

    await onSubmit(payload, items)
  }

  return (
    <form onSubmit={handleSubmit} className="bg-white rounded-xl border border-gray-200 p-6 space-y-6">
      <div className="flex items-center justify-between border-b border-gray-200 pb-4">
        <div>
          <h2 className="text-lg font-bold text-gray-900">
            {initialQuotation ? 'Edit Quotation' : 'Create New Quotation / Estimate'}
          </h2>
          <p className="text-xs text-gray-500">Provide estimate line items, customer details, and tax calculations.</p>
        </div>
      </div>

      {(validationError || formError) && (
        <div className="p-3 bg-red-50 border border-red-200 text-red-700 text-sm rounded-lg flex items-start gap-2">
          <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
          <span>{validationError || formError}</span>
        </div>
      )}

      {/* Header Info */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div>
          <label className="block text-xs font-semibold text-gray-700 uppercase tracking-wider mb-1">
            Quotation # <span className="text-red-500">*</span>
          </label>
          <div className="flex gap-2">
            <input
              type="text"
              required
              value={quotationNumber}
              onChange={(e) => setQuotationNumber(e.target.value)}
              placeholder="e.g. QT-2026-101"
              className="w-full text-sm rounded-lg border border-gray-300 p-2.5 focus:ring-2 focus:ring-primary-950"
            />
            {!initialQuotation && (
              <button
                type="button"
                onClick={handleGenerateCode}
                className="px-2.5 py-1 text-xs font-medium text-gray-600 bg-gray-100 rounded-lg hover:bg-gray-200"
              >
                Auto
              </button>
            )}
          </div>
        </div>

        <div className="md:col-span-2">
          <label className="block text-xs font-semibold text-gray-700 uppercase tracking-wider mb-1">
            Quotation Title / Work Scope <span className="text-red-500">*</span>
          </label>
          <input
            type="text"
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g. Ground Floor Construction & Brickwork Estimate"
            className="w-full text-sm rounded-lg border border-gray-300 p-2.5 focus:ring-2 focus:ring-primary-950"
          />
        </div>
      </div>

      {/* Client & Linked Project */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div>
          <label className="block text-xs font-semibold text-gray-700 uppercase tracking-wider mb-1">
            Client / Customer <span className="text-red-500">*</span>
          </label>
          <select
            required
            value={customerId}
            onChange={(e) => setCustomerId(e.target.value)}
            className="w-full text-sm rounded-lg border border-gray-300 p-2.5 focus:ring-2 focus:ring-primary-950"
          >
            <option value="">Select a Customer...</option>
            {customers.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name} ({c.phone})
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-xs font-semibold text-gray-700 uppercase tracking-wider mb-1">
            Linked Project (Optional)
          </label>
          <select
            value={projectId}
            onChange={(e) => setProjectId(e.target.value)}
            className="w-full text-sm rounded-lg border border-gray-300 p-2.5 focus:ring-2 focus:ring-primary-950"
          >
            <option value="">No project linked (Standalone Estimate)</option>
            {projects
              .filter((p) => !customerId || p.customer_id === customerId)
              .map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} ({p.project_code})
                </option>
              ))}
          </select>
        </div>
      </div>

      {/* Dates & Status */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div>
          <label className="block text-xs font-semibold text-gray-700 uppercase tracking-wider mb-1">
            Issue Date
          </label>
          <input
            type="date"
            required
            value={issueDate}
            onChange={(e) => setIssueDate(e.target.value)}
            className="w-full text-sm rounded-lg border border-gray-300 p-2.5 focus:ring-2 focus:ring-primary-950"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-gray-700 uppercase tracking-wider mb-1">
            Valid Until
          </label>
          <input
            type="date"
            value={validUntil}
            onChange={(e) => setValidUntil(e.target.value)}
            className="w-full text-sm rounded-lg border border-gray-300 p-2.5 focus:ring-2 focus:ring-primary-950"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-gray-700 uppercase tracking-wider mb-1">
            Status
          </label>
          <select
            value={status}
            onChange={(e) => setStatus(e.target.value as QuotationStatus)}
            className="w-full text-sm rounded-lg border border-gray-300 p-2.5 focus:ring-2 focus:ring-primary-950"
          >
            {QUOTATION_STATUSES.map((st) => (
              <option key={st} value={st}>
                {st}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Line Items Section */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold text-gray-900 uppercase tracking-wider">Estimate Line Items</h3>
          <button
            type="button"
            onClick={handleAddItem}
            className="px-3 py-1.5 text-xs font-medium text-white bg-primary-950 rounded-lg hover:bg-primary-900 transition-colors inline-flex items-center gap-1.5"
          >
            <Plus className="h-3.5 w-3.5" />
            Add Line Item
          </button>
        </div>

        <div className="border border-gray-200 rounded-lg overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-gray-50 text-xs uppercase text-gray-500 border-b border-gray-200">
              <tr>
                <th className="py-2.5 px-3 font-semibold">Category</th>
                <th className="py-2.5 px-3 font-semibold">Description</th>
                <th className="py-2.5 px-3 font-semibold w-24">Qty</th>
                <th className="py-2.5 px-3 font-semibold w-28">Unit</th>
                <th className="py-2.5 px-3 font-semibold w-32">Rate (₹)</th>
                <th className="py-2.5 px-3 font-semibold w-32 text-right">Amount (₹)</th>
                <th className="py-2.5 px-2 w-10"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {items.map((item, idx) => (
                <tr key={idx} className="hover:bg-gray-50/50">
                  <td className="p-2">
                    <input
                      type="text"
                      value={item.category}
                      onChange={(e) => handleItemChange(idx, 'category', e.target.value)}
                      placeholder="e.g. Masonry"
                      className="w-full text-xs rounded border border-gray-200 p-1.5 focus:ring-1 focus:ring-primary-950"
                    />
                  </td>
                  <td className="p-2">
                    <input
                      type="text"
                      required
                      value={item.description}
                      onChange={(e) => handleItemChange(idx, 'description', e.target.value)}
                      placeholder="Item scope or material description..."
                      className="w-full text-xs rounded border border-gray-200 p-1.5 focus:ring-1 focus:ring-primary-950"
                    />
                  </td>
                  <td className="p-2">
                    <input
                      type="number"
                      min="0.01"
                      step="any"
                      required
                      value={item.quantity}
                      onChange={(e) => handleItemChange(idx, 'quantity', e.target.value)}
                      className="w-full text-xs rounded border border-gray-200 p-1.5 focus:ring-1 focus:ring-primary-950 font-mono"
                    />
                  </td>
                  <td className="p-2">
                    <select
                      value={item.unit}
                      onChange={(e) => handleItemChange(idx, 'unit', e.target.value)}
                      className="w-full text-xs rounded border border-gray-200 p-1.5 focus:ring-1 focus:ring-primary-950"
                    >
                      {QUOTATION_ITEM_UNITS.map((u) => (
                        <option key={u} value={u}>
                          {u}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td className="p-2">
                    <input
                      type="number"
                      min="0"
                      step="any"
                      required
                      value={item.unit_price}
                      onChange={(e) => handleItemChange(idx, 'unit_price', e.target.value)}
                      className="w-full text-xs rounded border border-gray-200 p-1.5 focus:ring-1 focus:ring-primary-950 font-mono"
                    />
                  </td>
                  <td className="p-2 text-right font-mono font-medium text-gray-900">
                    ₹{item.amount.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                  </td>
                  <td className="p-2 text-center">
                    <button
                      type="button"
                      disabled={items.length === 1}
                      onClick={() => handleRemoveItem(idx)}
                      className="text-gray-400 hover:text-red-600 disabled:opacity-30 p-1 rounded"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Calculations & Commercial Terms */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-4 border-t border-gray-200">
        <div className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-gray-700 uppercase tracking-wider mb-1">
              Payment Terms & Milestones
            </label>
            <textarea
              rows={3}
              value={terms}
              onChange={(e) => setTerms(e.target.value)}
              className="w-full text-xs rounded-lg border border-gray-300 p-2.5 focus:ring-2 focus:ring-primary-950"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-gray-700 uppercase tracking-wider mb-1">
              Internal Notes / Assumptions
            </label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Exclusions, validity specifics, or site constraints..."
              className="w-full text-xs rounded-lg border border-gray-300 p-2.5 focus:ring-2 focus:ring-primary-950"
            />
          </div>
        </div>

        <div className="bg-gray-50 rounded-xl p-4 border border-gray-200 space-y-3">
          <div className="flex justify-between text-sm text-gray-700">
            <span>Subtotal:</span>
            <span className="font-mono font-semibold">
              ₹{subtotal.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
            </span>
          </div>

          <div className="flex items-center justify-between gap-3 text-sm text-gray-700">
            <span>Discount (₹):</span>
            <input
              type="number"
              min="0"
              step="any"
              value={discountAmount}
              onChange={(e) => setDiscountAmount(e.target.value)}
              className="w-28 text-right text-xs rounded border border-gray-300 p-1.5 font-mono focus:ring-1 focus:ring-primary-950"
            />
          </div>

          <div className="flex items-center justify-between gap-3 text-sm text-gray-700">
            <span>GST / Tax (%):</span>
            <input
              type="number"
              min="0"
              max="100"
              step="any"
              value={taxRate}
              onChange={(e) => setTaxRate(e.target.value)}
              className="w-28 text-right text-xs rounded border border-gray-300 p-1.5 font-mono focus:ring-1 focus:ring-primary-950"
            />
          </div>

          <div className="flex justify-between text-sm text-gray-700">
            <span>Tax Amount:</span>
            <span className="font-mono">
              ₹{taxAmount.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
            </span>
          </div>

          <div className="pt-3 border-t border-gray-300 flex justify-between items-center">
            <span className="text-base font-bold text-gray-900 flex items-center gap-1">
              <IndianRupee className="h-4 w-4" /> Grand Total:
            </span>
            <span className="text-xl font-bold font-mono text-primary-950">
              ₹{grandTotal.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
            </span>
          </div>
        </div>
      </div>

      {/* Action Buttons */}
      <div className="flex items-center justify-end gap-3 pt-4 border-t border-gray-200">
        <button
          type="button"
          onClick={onCancel}
          className="px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors"
        >
          Cancel
        </button>
        <button
          type="submit"
          disabled={submitting}
          className="px-5 py-2 text-sm font-medium text-white bg-primary-950 rounded-lg hover:bg-primary-900 transition-colors disabled:opacity-50"
        >
          {submitting ? 'Saving Quotation...' : initialQuotation ? 'Update Quotation' : 'Save Quotation'}
        </button>
      </div>
    </form>
  )
}
