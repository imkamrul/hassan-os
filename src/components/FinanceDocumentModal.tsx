import { Printer, X, Building2 } from 'lucide-react'
import {
  PAYMENT_METHODS,
  PAYMENT_STAGES,
  type Invoice,
  type Payment,
} from '../types/payment'
import { getInvoiceBalanceDue, getUnappliedAdvanceAmount } from '../lib/financeAccounting'

interface FinanceDocumentModalProps {
  invoice?: Invoice | null
  payment?: Payment | null
  onClose: () => void
}

function formatInr(n: number): string {
  return `₹${Number(n || 0).toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`
}

function formatDate(d: string | null | undefined): string {
  if (!d) return '—'
  return new Date(d).toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  })
}

export function FinanceDocumentModal({
  invoice,
  payment,
  onClose,
}: FinanceDocumentModalProps) {
  if (!invoice && !payment) return null

  const renderInvoiceBody = (inv: Invoice) => {
    const items = [...(inv.items || [])].sort((a, b) => a.sort_order - b.sort_order)
    const taxableValue = Math.max(0, Number(inv.subtotal || 0) - Number(inv.discount_amount || 0))
    const cgstAmt = (taxableValue * Number(inv.cgst_rate || 0)) / 100
    const sgstAmt = (taxableValue * Number(inv.sgst_rate || 0)) / 100
    const igstAmt = (taxableValue * Number(inv.igst_rate || 0)) / 100
    const balanceDue = getInvoiceBalanceDue(inv)

    return (
      <div className="space-y-6 text-gray-800">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 border-b border-gray-200 pb-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-widest text-primary-700">Tax Invoice</p>
            <h2 className="text-xl font-bold font-mono text-gray-900 mt-0.5">{inv.invoice_number}</h2>
            <p className="text-xs text-gray-500 mt-1">
              Place of Supply: <span className="font-medium text-gray-700">{inv.place_of_supply}</span>
              {inv.client_gstin ? ` · Client GSTIN: ${inv.client_gstin}` : ''}
            </p>
          </div>
          <div className="text-left sm:text-right text-xs space-y-1">
            <div>
              <span className="text-gray-500">Issue Date: </span>
              <span className="font-semibold">{formatDate(inv.issue_date)}</span>
            </div>
            <div>
              <span className="text-gray-500">Due Date: </span>
              <span className="font-semibold">{formatDate(inv.due_date)}</span>
            </div>
            <div>
              <span className="inline-block px-2 py-0.5 rounded-full text-[11px] font-semibold bg-blue-50 text-blue-800 border border-blue-200">
                {inv.status}
              </span>
            </div>
          </div>
        </div>

        {/* Client & Site */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-gray-50 p-4 rounded-lg border border-gray-200 text-xs">
          <div>
            <p className="text-[11px] uppercase tracking-wider font-semibold text-gray-500 mb-1">Billed To</p>
            <p className="font-bold text-sm text-gray-900">{inv.customer?.name || 'Client'}</p>
            {inv.customer?.phone && <p className="text-gray-600 mt-0.5">{inv.customer.phone}</p>}
            {inv.customer?.address && <p className="text-gray-600 mt-0.5">{inv.customer.address}</p>}
          </div>
          <div>
            <p className="text-[11px] uppercase tracking-wider font-semibold text-gray-500 mb-1">Project Site</p>
            <p className="font-bold text-sm text-gray-900">
              {inv.project?.project_code} — {inv.project?.name || 'Project'}
            </p>
            {inv.project?.site_address && (
              <p className="text-gray-600 mt-0.5">{inv.project.site_address}</p>
            )}
          </div>
        </div>

        {/* Items */}
        <div className="overflow-x-auto border border-gray-200 rounded-lg">
          <table className="w-full text-left text-xs">
            <thead className="bg-gray-100 text-[11px] uppercase text-gray-600">
              <tr>
                <th className="py-2 px-3">#</th>
                <th className="py-2 px-3">Work / Service Description</th>
                <th className="py-2 px-3">SAC/HSN</th>
                <th className="py-2 px-3 text-right">Qty</th>
                <th className="py-2 px-3">Unit</th>
                <th className="py-2 px-3 text-right">Rate</th>
                <th className="py-2 px-3 text-right">Amount (₹)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {items.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-4 px-3 text-center text-gray-400">
                    Summary Billing Invoice
                  </td>
                </tr>
              ) : (
                items.map((item, idx) => (
                  <tr key={item.id}>
                    <td className="py-2.5 px-3 text-gray-500">{idx + 1}</td>
                    <td className="py-2.5 px-3 font-medium text-gray-900">{item.description}</td>
                    <td className="py-2.5 px-3 font-mono text-gray-600">{item.hsn_sac_code}</td>
                    <td className="py-2.5 px-3 text-right font-mono">{Number(item.quantity)}</td>
                    <td className="py-2.5 px-3 text-gray-600">{item.unit}</td>
                    <td className="py-2.5 px-3 text-right font-mono">{formatInr(item.unit_price)}</td>
                    <td className="py-2.5 px-3 text-right font-mono font-semibold">{formatInr(item.taxable_amount)}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Totals */}
        <div className="flex justify-end">
          <div className="w-full sm:w-80 space-y-2 text-xs bg-gray-50 p-4 rounded-lg border border-gray-200">
            <div className="flex justify-between">
              <span className="text-gray-600">Subtotal</span>
              <span className="font-mono font-medium">{formatInr(inv.subtotal)}</span>
            </div>
            {Number(inv.discount_amount) > 0 && (
              <div className="flex justify-between text-emerald-700">
                <span>Discount</span>
                <span className="font-mono">- {formatInr(inv.discount_amount)}</span>
              </div>
            )}
            <div className="flex justify-between border-t border-gray-200 pt-2">
              <span className="text-gray-600">Taxable Value</span>
              <span className="font-mono font-semibold">{formatInr(taxableValue)}</span>
            </div>
            {Number(inv.cgst_rate) > 0 && (
              <div className="flex justify-between">
                <span className="text-gray-600">CGST ({inv.cgst_rate}%)</span>
                <span className="font-mono">{formatInr(cgstAmt)}</span>
              </div>
            )}
            {Number(inv.sgst_rate) > 0 && (
              <div className="flex justify-between">
                <span className="text-gray-600">SGST ({inv.sgst_rate}%)</span>
                <span className="font-mono">{formatInr(sgstAmt)}</span>
              </div>
            )}
            {Number(inv.igst_rate) > 0 && (
              <div className="flex justify-between">
                <span className="text-gray-600">IGST ({inv.igst_rate}%)</span>
                <span className="font-mono">{formatInr(igstAmt)}</span>
              </div>
            )}
            <div className="flex justify-between border-t border-gray-300 pt-2 text-sm font-bold text-gray-900">
              <span>Invoice Total</span>
              <span className="font-mono">{formatInr(inv.grand_total)}</span>
            </div>
            {Number(inv.advance_adjusted) > 0 && (
              <div className="flex justify-between text-amber-800">
                <span>Less: Client Advance Adjusted</span>
                <span className="font-mono">- {formatInr(inv.advance_adjusted)}</span>
              </div>
            )}
            {Number(inv.amount_paid) > 0 && (
              <div className="flex justify-between text-emerald-700">
                <span>Less: Direct Payments</span>
                <span className="font-mono">- {formatInr(inv.amount_paid)}</span>
              </div>
            )}
            <div className="flex justify-between border-t border-gray-300 pt-2 text-sm font-bold text-primary-950">
              <span>Net Balance Payable</span>
              <span className="font-mono">{formatInr(balanceDue)}</span>
            </div>
          </div>
        </div>

        {(inv.terms_conditions || inv.notes) && (
          <div className="text-xs text-gray-600 border-t border-gray-200 pt-3 space-y-1">
            {inv.notes && <p><span className="font-semibold text-gray-800">Notes: </span>{inv.notes}</p>}
            {inv.terms_conditions && (
              <p><span className="font-semibold text-gray-800">Terms: </span>{inv.terms_conditions}</p>
            )}
          </div>
        )}
      </div>
    )
  }

  const renderPaymentBody = (pay: Payment) => {
    const modeLabel = PAYMENT_METHODS.find((m) => m.value === pay.payment_method)?.label || pay.payment_method
    const stageLabel = PAYMENT_STAGES.find((s) => s.value === pay.stage)?.label || pay.stage
    const acctType = pay.accounting_type ?? 'advance_deposit'
    const unappliedAdvance = getUnappliedAdvanceAmount(pay)

    return (
      <div className="space-y-6 text-gray-800">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 border-b border-gray-200 pb-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-widest text-emerald-700">Official Payment Receipt</p>
            <h2 className="text-xl font-bold font-mono text-gray-900 mt-0.5">{pay.receipt_number}</h2>
          </div>
          <div className="text-left sm:text-right text-xs space-y-1">
            <div>
              <span className="text-gray-500">Receipt Date: </span>
              <span className="font-semibold">{formatDate(pay.payment_date)}</span>
            </div>
            <div>
              <span className="inline-block px-2 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-800 border border-emerald-200">
                Received & Verified
              </span>
            </div>
          </div>
        </div>

        <div className="bg-emerald-50/70 border border-emerald-200 rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <p className="text-xs uppercase font-semibold tracking-wider text-emerald-800">Amount Received (INR)</p>
            <p className="text-3xl font-bold font-mono text-emerald-900 mt-1">{formatInr(pay.amount)}</p>
          </div>
          <div className="text-xs text-emerald-900 sm:text-right space-y-1">
            <p className="font-semibold">
              Classification:{' '}
              {acctType === 'advance_deposit'
                ? 'Client Advance Deposit (Liability Held)'
                : acctType === 'invoice_payment'
                ? 'Settlement Against Tax Invoice'
                : 'Direct Earned Consultancy / Service Fee'}
            </p>
            {acctType === 'advance_deposit' && (
              <p className="font-mono">
                Unadjusted Advance Balance: <span className="font-bold">{formatInr(unappliedAdvance)}</span>
              </p>
            )}
            {pay.invoice && (
              <p className="font-mono">Invoice Linked: {pay.invoice.invoice_number}</p>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs bg-gray-50 p-4 rounded-lg border border-gray-200">
          <div className="space-y-1.5">
            <p className="text-[11px] uppercase font-semibold text-gray-500">Received From</p>
            <p className="text-sm font-bold text-gray-900">{pay.customer?.name || 'Client'}</p>
            {pay.customer?.phone && <p className="text-gray-600">{pay.customer.phone}</p>}
            <p className="text-gray-700 pt-1">
              <span className="font-semibold">Project: </span>
              {pay.project?.project_code} — {pay.project?.name || 'Project Site'}
            </p>
          </div>
          <div className="space-y-1.5">
            <p className="text-[11px] uppercase font-semibold text-gray-500">Transaction Details</p>
            <p><span className="text-gray-500">Mode: </span><span className="font-medium text-gray-900">{modeLabel}</span></p>
            <p><span className="text-gray-500">Stage: </span><span className="font-medium text-gray-900">{stageLabel}</span></p>
            {pay.transaction_ref && (
              <p><span className="text-gray-500">UTR / Ref: </span><span className="font-mono text-gray-900">{pay.transaction_ref}</span></p>
            )}
            {pay.bank_name && (
              <p><span className="text-gray-500">Bank: </span><span className="text-gray-900">{pay.bank_name}</span></p>
            )}
          </div>
        </div>

        {pay.notes && (
          <p className="text-xs text-gray-600 border-t border-gray-200 pt-3">
            <span className="font-semibold text-gray-800">Remarks: </span>
            {pay.notes}
          </p>
        )}
      </div>
    )
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs overflow-y-auto print:static print:bg-white print:p-0">
      <div className="bg-white rounded-2xl shadow-2xl border border-gray-200 w-full max-w-3xl overflow-hidden my-6 print:shadow-none print:border-none print:my-0">
        {/* Action Bar (hidden during print) */}
        <div className="flex items-center justify-between px-6 py-3.5 bg-gray-50 border-b border-gray-200 print:hidden">
          <span className="text-xs font-semibold text-gray-600">
            {invoice ? `Tax Invoice · ${invoice.invoice_number}` : `Payment Receipt · ${payment?.receipt_number}`}
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => window.print()}
              className="px-3.5 py-1.5 text-xs font-semibold text-white bg-primary-950 rounded-lg hover:bg-primary-900 inline-flex items-center gap-1.5"
            >
              <Printer className="h-3.5 w-3.5" />
              Print / Save PDF
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg text-gray-400 hover:text-gray-700 hover:bg-gray-200"
              aria-label="Close document preview"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Printable Document Sheet */}
        <div className="p-6 sm:p-8 space-y-6">
          {/* Hassan Construction Brand Letterhead */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b-2 border-primary-950 pb-4">
            <div className="flex items-center gap-3">
              <div className="p-2.5 bg-primary-950 text-white rounded-xl">
                <Building2 className="h-6 w-6" />
              </div>
              <div>
                <h1 className="text-lg font-extrabold tracking-tight text-primary-950">
                  HASSAN CONSTRUCTION
                </h1>
                <p className="text-[11px] text-gray-500">
                  Civil Engineering, Turnkey Construction & Consultancy · Assam, India
                </p>
              </div>
            </div>
            <div className="text-[11px] text-gray-500 sm:text-right">
              <p className="font-semibold text-gray-700">hassanconstruction.in</p>
              <p>Guwahati, Assam — State Code 18</p>
            </div>
          </div>

          {invoice ? renderInvoiceBody(invoice) : payment ? renderPaymentBody(payment) : null}

          <div className="pt-6 border-t border-gray-200 flex items-center justify-between text-[11px] text-gray-400">
            <span>Generated by Hassan OS Finance</span>
            <span>Authorized Signatory — Hassan Construction</span>
          </div>
        </div>
      </div>
    </div>
  )
}
