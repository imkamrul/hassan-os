import { useState, useMemo } from 'react'
import {
  Wallet,
  Scale,
  TrendingUp,
  TrendingDown,
  FileSpreadsheet,
  Download,
  Receipt,
  Printer,
  ArrowRightLeft,
  Paperclip,
  AlertCircle,
  X,
} from 'lucide-react'
import type { Project } from '../types/project'
import type {
  AdvanceAllocation,
  Expense,
  Invoice,
  Payment,
} from '../types/payment'
import {
  buildProjectLedgerEntries,
  computeProjectFinanceSummary,
  getInvoiceBalanceDue,
  getUnappliedAdvanceAmount,
} from '../lib/financeAccounting'
import { downloadCsvFile, downloadFinanceWorkbook } from '../lib/financeExport'
import {
  applyAdvanceToInvoice,
  getExpenseBillSignedUrl,
} from '../services/paymentService'

interface ProjectFinanceLedgerProps {
  project: Project
  payments: Payment[]
  invoices: Invoice[]
  expenses: Expense[]
  allocations: AdvanceAllocation[]
  canManageFinancials: boolean
  onReload: () => Promise<void> | void
  onPrintInvoice?: (invoice: Invoice) => void
  onPrintPayment?: (payment: Payment) => void
}

function formatInr(n: number): string {
  return `₹${Number(n || 0).toLocaleString('en-IN')}`
}

function bucketBadge(bucket: string): string {
  switch (bucket) {
    case 'Advance Liability':
      return 'bg-amber-50 text-amber-800 border-amber-200'
    case 'Earned Revenue':
      return 'bg-emerald-50 text-emerald-800 border-emerald-200'
    case 'Invoice Billed':
      return 'bg-blue-50 text-blue-800 border-blue-200'
    case 'Advance Adjusted':
      return 'bg-indigo-50 text-indigo-800 border-indigo-200'
    case 'Site Expense':
      return 'bg-rose-50 text-rose-800 border-rose-200'
    default:
      return 'bg-gray-100 text-gray-700 border-gray-200'
  }
}

export function ProjectFinanceLedger({
  project,
  payments,
  invoices,
  expenses,
  allocations,
  canManageFinancials,
  onReload,
  onPrintInvoice,
  onPrintPayment,
}: ProjectFinanceLedgerProps) {
  const [showAdjustModal, setShowAdjustModal] = useState(false)
  const [selectedPaymentId, setSelectedPaymentId] = useState('')
  const [selectedInvoiceId, setSelectedInvoiceId] = useState('')
  const [adjustAmount, setAdjustAmount] = useState('')
  const [adjustNotes, setAdjustNotes] = useState('')
  const [busy, setBusy] = useState(false)
  const [actionError, setActionError] = useState<string | null>(null)

  const summary = useMemo(
    () => computeProjectFinanceSummary(project, payments, invoices, expenses),
    [project, payments, invoices, expenses]
  )

  const ledgerEntries = useMemo(
    () => buildProjectLedgerEntries(project.id, payments, invoices, expenses, allocations),
    [project.id, payments, invoices, expenses, allocations]
  )

  const projInvoices = useMemo(
    () => invoices.filter((inv) => inv.project_id === project.id),
    [invoices, project.id]
  )

  const projExpenses = useMemo(
    () => expenses.filter((exp) => exp.project_id === project.id),
    [expenses, project.id]
  )

  const unappliedAdvances = useMemo(
    () =>
      payments.filter(
        (p) => p.project_id === project.id && getUnappliedAdvanceAmount(p) > 0
      ),
    [payments, project.id]
  )

  const openInvoices = useMemo(
    () => projInvoices.filter((inv) => getInvoiceBalanceDue(inv) > 0),
    [projInvoices]
  )

  const selectedAdvance = unappliedAdvances.find((p) => p.id === selectedPaymentId)
  const selectedInvoice = openInvoices.find((i) => i.id === selectedInvoiceId)

  async function handleOpenBill(path: string) {
    setActionError(null)
    const res = await getExpenseBillSignedUrl(path)
    if (res.data) {
      window.open(res.data, '_blank', 'noopener,noreferrer')
    } else if (res.error) {
      setActionError(res.error)
    }
  }

  function openAdjustModal(presetInvoice?: Invoice) {
    const firstAdv = unappliedAdvances[0]
    const targetInv = presetInvoice || openInvoices[0]
    setSelectedPaymentId(firstAdv?.id || '')
    setSelectedInvoiceId(targetInv?.id || '')
    if (firstAdv && targetInv) {
      const suggested = Math.min(
        getUnappliedAdvanceAmount(firstAdv),
        getInvoiceBalanceDue(targetInv)
      )
      setAdjustAmount(String(suggested))
    } else {
      setAdjustAmount('')
    }
    setAdjustNotes('')
    setActionError(null)
    setShowAdjustModal(true)
  }

  async function handleApplyAdvance(e: React.FormEvent) {
    e.preventDefault()
    const amt = Number(adjustAmount)
    if (!selectedPaymentId || !selectedInvoiceId || !(amt > 0)) {
      setActionError('Select an advance receipt, target invoice, and valid positive amount.')
      return
    }
    setBusy(true)
    setActionError(null)
    const res = await applyAdvanceToInvoice({
      paymentId: selectedPaymentId,
      invoiceId: selectedInvoiceId,
      amount: amt,
      notes: adjustNotes.trim() || undefined,
    })
    setBusy(false)
    if (res.error) {
      setActionError(res.error)
      return
    }
    setShowAdjustModal(false)
    await onReload()
  }

  function handleExportProjectCsv() {
    downloadCsvFile(
      `${project.project_code}_ledger_${new Date().toISOString().split('T')[0]}.csv`,
      ['Date', 'Reference', 'Entry Type', 'Accounting Bucket', 'Particulars', 'Cash In (INR)', 'Cash Out (INR)', 'Invoice Billed (INR)', 'Running Cash Balance (INR)'],
      ledgerEntries.map((r) => [
        r.date,
        r.refNumber,
        r.entryType,
        r.accountingBucket,
        r.particulars,
        r.cashIn,
        r.cashOut,
        r.billedAmount,
        r.runningCashBalance,
      ])
    )
  }

  function handleExportProjectExcel() {
    downloadFinanceWorkbook(
      `${project.project_code}_financial_ledger_${new Date().toISOString().split('T')[0]}.xlsx`,
      [
        {
          name: 'Accounting Summary',
          rows: [
            { Metric: 'Project Code', Value: project.project_code },
            { Metric: 'Project Name', Value: project.name },
            { Metric: 'Contract Value (INR)', Value: summary.contractValue },
            { Metric: 'Gross Cash Collected (INR)', Value: summary.grossCashCollected },
            { Metric: 'Client Advance Liability Held (INR)', Value: summary.clientAdvanceLiability },
            { Metric: 'Earned Revenue Billed & Direct (INR)', Value: summary.totalEarnedRevenue },
            { Metric: 'Billed Accounts Receivable (INR)', Value: summary.billedReceivables },
            { Metric: 'Site Expenses Total (INR)', Value: summary.totalExpenses },
            { Metric: 'Cash Balance (Cash In - Cash Out)', Value: summary.cashBalance },
            { Metric: 'Earned Net Margin (Revenue - Expenses)', Value: summary.earnedNetProfit },
          ],
        },
        {
          name: 'Chronological Ledger',
          rows: ledgerEntries.map((r) => ({
            Date: r.date,
            Reference: r.refNumber,
            Type: r.entryType,
            Bucket: r.accountingBucket,
            Particulars: r.particulars,
            'Cash In (INR)': r.cashIn,
            'Cash Out (INR)': r.cashOut,
            'Billed (INR)': r.billedAmount,
            'Running Cash Balance (INR)': r.runningCashBalance,
          })),
        },
        {
          name: 'GST Invoices',
          rows: projInvoices.map((inv) => ({
            'Invoice #': inv.invoice_number,
            Date: inv.issue_date,
            Status: inv.status,
            Subtotal: Number(inv.subtotal),
            Tax: Number(inv.tax_amount),
            'Grand Total': Number(inv.grand_total),
            'Advance Adjusted': Number(inv.advance_adjusted),
            'Direct Paid': Number(inv.amount_paid),
            'Balance Due': getInvoiceBalanceDue(inv),
          })),
        },
      ]
    )
  }

  return (
    <div className="space-y-5">
      {/* Strict Accounting Separation Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        <div className="bg-white rounded-xl border border-amber-200 p-4">
          <div className="flex items-center justify-between text-amber-800 mb-1.5">
            <span className="text-[11px] uppercase font-semibold tracking-wider">Client Advances (Liability)</span>
            <Scale className="h-4 w-4 text-amber-600" />
          </div>
          <p className="text-xl font-bold font-mono text-amber-900">{formatInr(summary.clientAdvanceLiability)}</p>
          <p className="text-[11px] text-gray-500 mt-1">
            Unbilled client deposits · Adjusted: {formatInr(summary.advanceAdjusted)}
          </p>
        </div>

        <div className="bg-white rounded-xl border border-emerald-200 p-4">
          <div className="flex items-center justify-between text-emerald-800 mb-1.5">
            <span className="text-[11px] uppercase font-semibold tracking-wider">Earned Revenue</span>
            <TrendingUp className="h-4 w-4 text-emerald-600" />
          </div>
          <p className="text-xl font-bold font-mono text-emerald-900">{formatInr(summary.totalEarnedRevenue)}</p>
          <p className="text-[11px] text-gray-500 mt-1">
            Billed Invoices ({formatInr(summary.billedRevenue)}) + Direct ({formatInr(summary.directEarnedRevenue)})
          </p>
        </div>

        <div className="bg-white rounded-xl border border-gray-200 p-4">
          <div className="flex items-center justify-between text-gray-600 mb-1.5">
            <span className="text-[11px] uppercase font-semibold tracking-wider">Site Expenses</span>
            <TrendingDown className="h-4 w-4 text-rose-600" />
          </div>
          <p className="text-xl font-bold font-mono text-rose-600">{formatInr(summary.totalExpenses)}</p>
          <p className="text-[11px] text-gray-500 mt-1">{projExpenses.length} recorded site vouchers</p>
        </div>

        <div className="bg-white rounded-xl border border-gray-200 p-4">
          <div className="flex items-center justify-between text-gray-600 mb-1.5">
            <span className="text-[11px] uppercase font-semibold tracking-wider">Earned Net Profit</span>
            <Wallet className="h-4 w-4 text-primary-700" />
          </div>
          <p className={`text-xl font-bold font-mono ${summary.earnedNetProfit >= 0 ? 'text-primary-950' : 'text-rose-600'}`}>
            {formatInr(summary.earnedNetProfit)}
          </p>
          <p className="text-[11px] text-gray-500 mt-1">Cash Balance: {formatInr(summary.cashBalance)}</p>
        </div>

        <div className="bg-white rounded-xl border border-gray-200 p-4">
          <div className="flex items-center justify-between text-gray-600 mb-1.5">
            <span className="text-[11px] uppercase font-semibold tracking-wider">Receivables & Backlog</span>
            <Receipt className="h-4 w-4 text-blue-600" />
          </div>
          <p className="text-xl font-bold font-mono text-blue-900">{formatInr(summary.billedReceivables)}</p>
          <p className="text-[11px] text-gray-500 mt-1">Unbilled Contract: {formatInr(summary.contractBacklog)}</p>
        </div>
      </div>

      {actionError && !showAdjustModal && (
        <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-xs text-red-700 flex items-center gap-2">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{actionError}</span>
        </div>
      )}

      {/* Action Toolbar */}
      <div className="bg-white rounded-xl border border-gray-200 p-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-sm font-bold text-gray-900">
            Separate Project Ledger · {project.project_code}
          </h3>
          <p className="text-xs text-gray-500">
            Gross Cash Received: {formatInr(summary.grossCashCollected)} · Contract Value: {formatInr(summary.contractValue)}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {canManageFinancials && unappliedAdvances.length > 0 && openInvoices.length > 0 && (
            <button
              type="button"
              onClick={() => openAdjustModal()}
              className="px-3 py-1.5 text-xs font-semibold text-amber-900 bg-amber-50 border border-amber-300 rounded-lg hover:bg-amber-100 inline-flex items-center gap-1.5"
            >
              <ArrowRightLeft className="h-3.5 w-3.5" />
              Adjust Advance to Invoice
            </button>
          )}
          <button
            type="button"
            onClick={handleExportProjectCsv}
            className="px-3 py-1.5 text-xs font-semibold text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 inline-flex items-center gap-1.5"
          >
            <Download className="h-3.5 w-3.5" />
            Export CSV
          </button>
          <button
            type="button"
            onClick={handleExportProjectExcel}
            className="px-3 py-1.5 text-xs font-semibold text-white bg-primary-950 rounded-lg hover:bg-primary-900 inline-flex items-center gap-1.5"
          >
            <FileSpreadsheet className="h-3.5 w-3.5" />
            Export Excel (.xlsx)
          </button>
        </div>
      </div>

      {/* GST Invoices for this Project */}
      <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
        <div className="px-4 py-3 border-b border-gray-200 flex items-center justify-between">
          <h4 className="text-sm font-bold text-gray-900">GST Tax Invoices ({projInvoices.length})</h4>
          <span className="text-xs text-gray-500">Recognized Earned Billing</span>
        </div>
        {projInvoices.length === 0 ? (
          <div className="p-6 text-center text-xs text-gray-500">
            No GST invoices issued for {project.project_code} yet. Client deposits remain under Advance Liability until billed.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-gray-50 text-[11px] uppercase text-gray-500 border-b">
                <tr>
                  <th className="py-2.5 px-3">Invoice #</th>
                  <th className="py-2.5 px-3">Date</th>
                  <th className="py-2.5 px-3">Status</th>
                  <th className="py-2.5 px-3 text-right">Grand Total</th>
                  <th className="py-2.5 px-3 text-right">Advance Adjusted</th>
                  <th className="py-2.5 px-3 text-right">Balance Due</th>
                  <th className="py-2.5 px-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {projInvoices.map((inv) => {
                  const due = getInvoiceBalanceDue(inv)
                  return (
                    <tr key={inv.id} className="hover:bg-gray-50/50">
                      <td className="py-2.5 px-3 font-mono font-semibold text-gray-900">{inv.invoice_number}</td>
                      <td className="py-2.5 px-3 text-gray-500">{new Date(inv.issue_date).toLocaleDateString('en-IN')}</td>
                      <td className="py-2.5 px-3">
                        <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-blue-50 text-blue-800">
                          {inv.status}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono font-semibold">{formatInr(inv.grand_total)}</td>
                      <td className="py-2.5 px-3 text-right font-mono text-amber-800">{formatInr(inv.advance_adjusted)}</td>
                      <td className="py-2.5 px-3 text-right font-mono font-bold text-primary-950">{formatInr(due)}</td>
                      <td className="py-2.5 px-3 text-right space-x-2">
                        {canManageFinancials && due > 0 && unappliedAdvances.length > 0 && (
                          <button
                            type="button"
                            onClick={() => openAdjustModal(inv)}
                            className="text-[11px] font-semibold text-amber-800 hover:underline"
                          >
                            Apply Advance
                          </button>
                        )}
                        {onPrintInvoice && (
                          <button
                            type="button"
                            onClick={() => onPrintInvoice(inv)}
                            className="inline-flex items-center gap-1 text-[11px] font-semibold text-primary-700 hover:underline"
                          >
                            <Printer className="h-3 w-3" />
                            PDF
                          </button>
                        )}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Chronological Project Ledger Table */}
      <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
        <div className="px-4 py-3 border-b border-gray-200 flex items-center justify-between">
          <h4 className="text-sm font-bold text-gray-900">Chronological Ledger Statement</h4>
          <span className="text-xs text-gray-500">{ledgerEntries.length} transactions</span>
        </div>
        {ledgerEntries.length === 0 ? (
          <div className="p-8 text-center text-xs text-gray-400">
            No financial entries recorded for this project yet.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-gray-50 text-[11px] uppercase text-gray-500 border-b">
                <tr>
                  <th className="py-2.5 px-3">Date</th>
                  <th className="py-2.5 px-3">Ref #</th>
                  <th className="py-2.5 px-3">Bucket</th>
                  <th className="py-2.5 px-3">Particulars</th>
                  <th className="py-2.5 px-3 text-right">Cash In</th>
                  <th className="py-2.5 px-3 text-right">Cash Out</th>
                  <th className="py-2.5 px-3 text-right">Billed (Earned)</th>
                  <th className="py-2.5 px-3 text-right">Cash Balance</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {ledgerEntries.map((row) => {
                  const matchedPayment = row.id.startsWith('pay-')
                    ? payments.find((p) => `pay-${p.id}` === row.id)
                    : undefined
                  const matchedExpense = row.id.startsWith('exp-')
                    ? projExpenses.find((e) => `exp-${e.id}` === row.id)
                    : undefined

                  return (
                    <tr key={row.id} className="hover:bg-gray-50/50">
                      <td className="py-2.5 px-3 text-gray-500 whitespace-nowrap">
                        {new Date(row.date).toLocaleDateString('en-IN')}
                      </td>
                      <td className="py-2.5 px-3 font-mono font-medium text-gray-900 whitespace-nowrap">
                        {row.refNumber}
                        {matchedPayment && onPrintPayment && (
                          <button
                            type="button"
                            onClick={() => onPrintPayment(matchedPayment)}
                            className="ml-2 text-[10px] text-primary-700 hover:underline print:hidden"
                          >
                            Receipt
                          </button>
                        )}
                      </td>
                      <td className="py-2.5 px-3">
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold border ${bucketBadge(row.accountingBucket)}`}>
                          {row.accountingBucket}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-gray-700">
                        <div>{row.particulars || row.entryType}</div>
                        {matchedExpense?.bill_storage_path && (
                          <button
                            type="button"
                            onClick={() => handleOpenBill(matchedExpense.bill_storage_path!)}
                            className="mt-0.5 inline-flex items-center gap-1 text-[11px] font-medium text-blue-700 hover:underline"
                          >
                            <Paperclip className="h-3 w-3" />
                            View Attached Bill ({matchedExpense.bill_file_name || 'Attachment'})
                          </button>
                        )}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono font-semibold text-emerald-700">
                        {row.cashIn > 0 ? `+${formatInr(row.cashIn)}` : '—'}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono font-semibold text-rose-600">
                        {row.cashOut > 0 ? `-${formatInr(row.cashOut)}` : '—'}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono text-blue-800">
                        {row.billedAmount > 0 ? formatInr(row.billedAmount) : '—'}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono font-bold text-gray-900">
                        {formatInr(row.runningCashBalance)}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Adjust Client Advance Against Invoice Modal */}
      {showAdjustModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50">
          <div className="bg-white rounded-xl shadow-xl max-w-md w-full overflow-hidden border border-gray-200">
            <div className="flex items-center justify-between px-5 py-4 border-b bg-gray-50">
              <h3 className="text-base font-bold text-gray-900 flex items-center gap-2">
                <ArrowRightLeft className="h-4 w-4 text-amber-700" />
                Apply Client Advance to Invoice
              </h3>
              <button
                type="button"
                onClick={() => setShowAdjustModal(false)}
                className="text-gray-400 hover:text-gray-600"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleApplyAdvance} className="p-5 space-y-4">
              {actionError && (
                <div className="p-3 bg-red-50 border border-red-200 text-red-700 text-xs rounded-lg flex items-center gap-2">
                  <AlertCircle className="h-4 w-4 shrink-0" />
                  <span>{actionError}</span>
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">
                  Advance Receipt (Liability) *
                </label>
                <select
                  required
                  value={selectedPaymentId}
                  onChange={(e) => setSelectedPaymentId(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg text-xs"
                >
                  <option value="">Select unapplied advance...</option>
                  {unappliedAdvances.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.receipt_number} — Available: {formatInr(getUnappliedAdvanceAmount(p))}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">
                  Target GST Invoice *
                </label>
                <select
                  required
                  value={selectedInvoiceId}
                  onChange={(e) => setSelectedInvoiceId(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg text-xs"
                >
                  <option value="">Select open invoice...</option>
                  {openInvoices.map((inv) => (
                    <option key={inv.id} value={inv.id}>
                      {inv.invoice_number} — Due: {formatInr(getInvoiceBalanceDue(inv))}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">
                  Adjustment Amount (₹) *
                </label>
                <input
                  type="number"
                  required
                  min="1"
                  step="0.01"
                  max={
                    selectedAdvance && selectedInvoice
                      ? Math.min(
                          getUnappliedAdvanceAmount(selectedAdvance),
                          getInvoiceBalanceDue(selectedInvoice)
                        )
                      : undefined
                  }
                  value={adjustAmount}
                  onChange={(e) => setAdjustAmount(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm font-mono font-bold"
                />
                {selectedAdvance && selectedInvoice && (
                  <p className="text-[11px] text-gray-500 mt-1">
                    Max adjustable: {formatInr(Math.min(getUnappliedAdvanceAmount(selectedAdvance), getInvoiceBalanceDue(selectedInvoice)))}
                  </p>
                )}
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">Adjustment Note</label>
                <input
                  type="text"
                  value={adjustNotes}
                  onChange={(e) => setAdjustNotes(e.target.value)}
                  placeholder="e.g. Booking advance adjusted against RCC Slab Invoice"
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg text-xs"
                />
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t">
                <button
                  type="button"
                  onClick={() => setShowAdjustModal(false)}
                  className="px-3.5 py-2 text-xs font-medium text-gray-700 border border-gray-300 rounded-lg hover:bg-gray-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={busy}
                  className="px-4 py-2 text-xs font-semibold text-white bg-primary-950 rounded-lg hover:bg-primary-900 disabled:opacity-50"
                >
                  {busy ? 'Applying...' : 'Apply Advance'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
