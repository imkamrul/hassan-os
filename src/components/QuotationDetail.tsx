import {
  ArrowLeft, Edit, Trash2, Printer, CheckCircle, XCircle, Send,
} from 'lucide-react'
import type { Quotation, QuotationStatus } from '../types/quotation'

interface QuotationDetailProps {
  quotation: Quotation
  onEdit: () => void
  onDelete: () => void
  onBack: () => void
  onStatusChange: (newStatus: QuotationStatus) => Promise<void>
  deleting: boolean
}

function statusBadge(status: QuotationStatus) {
  switch (status) {
    case 'Approved':
      return 'bg-emerald-100 text-emerald-800 border-emerald-200'
    case 'Sent':
      return 'bg-blue-100 text-blue-800 border-blue-200'
    case 'Draft':
      return 'bg-amber-100 text-amber-800 border-amber-200'
    case 'Rejected':
      return 'bg-red-100 text-red-800 border-red-200'
    case 'Expired':
      return 'bg-gray-100 text-gray-800 border-gray-200'
    default:
      return 'bg-gray-100 text-gray-800 border-gray-200'
  }
}

export function QuotationDetail({
  quotation,
  onEdit,
  onDelete,
  onBack,
  onStatusChange,
  deleting,
}: QuotationDetailProps) {
  const handlePrint = () => {
    window.print()
  }

  return (
    <div className="space-y-6">
      {/* Top action bar (hidden during print) */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 print:hidden">
        <div className="flex items-center gap-3">
          <button
            onClick={onBack}
            className="p-1.5 rounded-lg hover:bg-gray-100 transition-colors"
            aria-label="Go back"
          >
            <ArrowLeft className="h-5 w-5 text-gray-600" />
          </button>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-2xl font-bold text-gray-900">{quotation.title}</h1>
              <span className="font-mono text-xs font-bold px-2.5 py-0.5 rounded bg-gray-100 text-gray-700">
                {quotation.quotation_number}
              </span>
            </div>
            <div className="flex items-center gap-2 mt-1">
              <span
                className={`inline-block px-2.5 py-0.5 rounded-full text-xs font-semibold border ${statusBadge(
                  quotation.status,
                )}`}
              >
                {quotation.status}
              </span>
              <span className="text-xs text-gray-500">
                Issued: {new Date(quotation.issue_date).toLocaleDateString('en-IN', { year: 'numeric', month: 'short', day: 'numeric' })}
              </span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {/* Status Quick Actions */}
          {quotation.status === 'Draft' && (
            <button
              onClick={() => onStatusChange('Sent')}
              className="px-3 py-2 text-xs font-medium text-blue-700 bg-blue-50 border border-blue-200 rounded-lg hover:bg-blue-100 transition-colors inline-flex items-center gap-1.5"
            >
              <Send className="h-3.5 w-3.5" /> Mark as Sent
            </button>
          )}
          {quotation.status === 'Sent' && (
            <>
              <button
                onClick={() => onStatusChange('Approved')}
                className="px-3 py-2 text-xs font-medium text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-lg hover:bg-emerald-100 transition-colors inline-flex items-center gap-1.5"
              >
                <CheckCircle className="h-3.5 w-3.5" /> Approve Quote
              </button>
              <button
                onClick={() => onStatusChange('Rejected')}
                className="px-3 py-2 text-xs font-medium text-red-700 bg-red-50 border border-red-200 rounded-lg hover:bg-red-100 transition-colors inline-flex items-center gap-1.5"
              >
                <XCircle className="h-3.5 w-3.5" /> Reject
              </button>
            </>
          )}

          <button
            onClick={handlePrint}
            className="px-3 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors inline-flex items-center gap-1.5"
          >
            <Printer className="h-4 w-4" />
            Print / PDF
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

      {/* Printable Quotation Document */}
      <div className="bg-white rounded-xl border border-gray-200 p-8 shadow-xs print:border-none print:shadow-none print:p-0">
        {/* Document Header */}
        <div className="flex justify-between items-start border-b border-gray-200 pb-6">
          <div>
            <div className="flex items-center gap-2">
              <div className="h-8 w-8 rounded-lg bg-primary-950 flex items-center justify-center text-white font-bold">
                H
              </div>
              <div>
                <h2 className="text-xl font-bold text-gray-900 tracking-tight">Hassan Construction</h2>
                <p className="text-xs text-gray-500">Civil Engineering, Contracting & Interior Design</p>
              </div>
            </div>
            <p className="text-xs text-gray-500 mt-2">Guwahati & Lower Assam, India</p>
          </div>

          <div className="text-right">
            <h3 className="text-2xl font-black text-primary-950 uppercase tracking-wider">Estimate / Quotation</h3>
            <p className="text-sm font-mono font-bold text-gray-700 mt-1">{quotation.quotation_number}</p>
            <div className="text-xs text-gray-500 mt-2 space-y-0.5">
              <p>Issue Date: {new Date(quotation.issue_date).toLocaleDateString('en-IN')}</p>
              {quotation.valid_until && (
                <p>Valid Until: {new Date(quotation.valid_until).toLocaleDateString('en-IN')}</p>
              )}
            </div>
          </div>
        </div>

        {/* Client & Project Details */}
        <div className="grid grid-cols-2 gap-8 py-6 border-b border-gray-200 text-sm">
          <div>
            <h4 className="text-xs font-bold uppercase tracking-wider text-gray-400 mb-2">Quotation For:</h4>
            <div className="font-semibold text-gray-900 text-base">{quotation.customer?.name}</div>
            <div className="text-gray-600 mt-0.5">{quotation.customer?.phone}</div>
            {quotation.customer?.email && <div className="text-gray-600">{quotation.customer.email}</div>}
            {quotation.customer?.address && (
              <div className="text-gray-500 text-xs mt-1">{quotation.customer.address}</div>
            )}
          </div>

          {quotation.project ? (
            <div>
              <h4 className="text-xs font-bold uppercase tracking-wider text-gray-400 mb-2">Project Site:</h4>
              <div className="font-semibold text-gray-900">{quotation.project.name}</div>
              <div className="text-xs font-mono text-gray-500">{quotation.project.project_code}</div>
              <div className="text-gray-600 text-xs mt-1">{quotation.project.site_address}</div>
            </div>
          ) : (
            <div>
              <h4 className="text-xs font-bold uppercase tracking-wider text-gray-400 mb-2">Scope:</h4>
              <div className="font-medium text-gray-800">{quotation.title}</div>
            </div>
          )}
        </div>

        {/* Itemized Table */}
        <div className="py-6">
          <table className="w-full text-left text-sm">
            <thead className="bg-gray-50 text-xs uppercase text-gray-600 border-y border-gray-200">
              <tr>
                <th className="py-2.5 px-3 font-semibold w-12 text-center">#</th>
                <th className="py-2.5 px-3 font-semibold">Scope & Description</th>
                <th className="py-2.5 px-3 font-semibold text-right w-24">Qty</th>
                <th className="py-2.5 px-3 font-semibold text-center w-20">Unit</th>
                <th className="py-2.5 px-3 font-semibold text-right w-32">Rate (₹)</th>
                <th className="py-2.5 px-3 font-semibold text-right w-36">Total (₹)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {quotation.items && quotation.items.length > 0 ? (
                quotation.items.map((item, idx) => (
                  <tr key={item.id} className="hover:bg-gray-50/50">
                    <td className="py-3 px-3 text-center text-xs text-gray-400 font-mono">
                      {item.item_order || idx + 1}
                    </td>
                    <td className="py-3 px-3">
                      <div className="font-medium text-gray-900">{item.description}</div>
                      {item.category && (
                        <span className="text-[10px] text-gray-500 uppercase tracking-wider bg-gray-100 px-1.5 py-0.5 rounded">
                          {item.category}
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-3 text-right font-mono text-gray-800">
                      {item.quantity.toLocaleString('en-IN')}
                    </td>
                    <td className="py-3 px-3 text-center text-xs text-gray-500 uppercase">
                      {item.unit}
                    </td>
                    <td className="py-3 px-3 text-right font-mono text-gray-800">
                      ₹{item.unit_price.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                    </td>
                    <td className="py-3 px-3 text-right font-mono font-semibold text-gray-900">
                      ₹{item.amount.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={6} className="py-6 text-center text-gray-400 text-xs">
                    No line items specified.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* Totals & Calculations */}
        <div className="flex justify-end pt-4 border-t border-gray-200">
          <div className="w-full sm:w-80 space-y-2 text-sm">
            <div className="flex justify-between text-gray-600">
              <span>Subtotal:</span>
              <span className="font-mono">
                ₹{quotation.subtotal.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
              </span>
            </div>

            {quotation.discount_amount > 0 && (
              <div className="flex justify-between text-emerald-700">
                <span>Discount Applied:</span>
                <span className="font-mono">
                  -₹{quotation.discount_amount.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                </span>
              </div>
            )}

            {(quotation.overhead_amount ?? 0) > 0 && (
              <div className="flex justify-between text-gray-600">
                <span>Site Overheads ({quotation.overhead_pct ?? 0}%):</span>
                <span className="font-mono">
                  ₹{(quotation.overhead_amount ?? 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                </span>
              </div>
            )}

            {(quotation.profit_amount ?? 0) > 0 && (
              <div className="flex justify-between text-gray-600">
                <span>Supervision & Profit ({quotation.profit_pct ?? 0}%):</span>
                <span className="font-mono">
                  ₹{(quotation.profit_amount ?? 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                </span>
              </div>
            )}

            {quotation.tax_rate > 0 && (
              <div className="flex justify-between text-gray-600">
                <span>GST / Tax ({quotation.tax_rate}%):</span>
                <span className="font-mono">
                  ₹{quotation.tax_amount.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                </span>
              </div>
            )}

            <div className="pt-2 border-t border-gray-200 flex justify-between text-base font-bold text-gray-900">
              <span>Grand Total:</span>
              <span className="font-mono text-primary-950 text-lg">
                ₹{quotation.grand_total.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
              </span>
            </div>
          </div>
        </div>

        {/* Terms & Notes */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mt-8 pt-6 border-t border-gray-200 text-xs text-gray-600">
          <div>
            <h5 className="font-bold uppercase tracking-wider text-gray-700 mb-1">Terms & Conditions:</h5>
            <p className="whitespace-pre-wrap leading-relaxed">{quotation.terms_conditions || 'Standard company terms apply.'}</p>
          </div>
          {quotation.notes && (
            <div>
              <h5 className="font-bold uppercase tracking-wider text-gray-700 mb-1">Special Notes / Inclusions:</h5>
              <p className="whitespace-pre-wrap leading-relaxed">{quotation.notes}</p>
            </div>
          )}
        </div>

        {/* Signatures */}
        <div className="grid grid-cols-2 gap-8 mt-12 pt-8 border-t border-dashed border-gray-300 text-xs text-gray-500">
          <div>
            <p className="border-t border-gray-300 w-48 pt-1">Authorized Signatory</p>
            <p className="font-semibold text-gray-700">Hassan Construction</p>
          </div>
          <div className="text-right">
            <p className="border-t border-gray-300 w-48 ml-auto pt-1">Customer Acceptance</p>
            <p className="font-semibold text-gray-700">{quotation.customer?.name}</p>
          </div>
        </div>
      </div>
    </div>
  )
}
