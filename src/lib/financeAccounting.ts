import type { AdvanceAllocation, Expense, Invoice, Payment } from '../types/payment'
import type { Project } from '../types/project'

function round2(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100
}

export interface InvoiceComputationInput {
  items: Array<{ quantity: number; unitPrice: number }>
  discountAmount?: number
  cgstRate?: number
  sgstRate?: number
  igstRate?: number
}

export interface InvoiceComputationResult {
  subtotal: number
  discountAmount: number
  taxableValue: number
  cgstAmount: number
  sgstAmount: number
  igstAmount: number
  taxAmount: number
  grandTotal: number
}

/**
 * Pure GST invoice totals computation (CGST + SGST intra-state or IGST inter-state).
 */
export function computeInvoiceTotals(input: InvoiceComputationInput): InvoiceComputationResult {
  const subtotal = round2(
    input.items.reduce((sum, item) => {
      const qty = Math.max(0, Number(item.quantity) || 0)
      const rate = Math.max(0, Number(item.unitPrice) || 0)
      return sum + qty * rate
    }, 0)
  )

  const rawDiscount = Math.max(0, Number(input.discountAmount) || 0)
  const discountAmount = Math.min(subtotal, round2(rawDiscount))
  const taxableValue = round2(Math.max(0, subtotal - discountAmount))

  const cgstRate = Math.max(0, Number(input.cgstRate) || 0)
  const sgstRate = Math.max(0, Number(input.sgstRate) || 0)
  const igstRate = Math.max(0, Number(input.igstRate) || 0)

  const cgstAmount = round2((taxableValue * cgstRate) / 100)
  const sgstAmount = round2((taxableValue * sgstRate) / 100)
  const igstAmount = round2((taxableValue * igstRate) / 100)
  const taxAmount = round2(cgstAmount + sgstAmount + igstAmount)
  const grandTotal = round2(taxableValue + taxAmount)

  return {
    subtotal,
    discountAmount,
    taxableValue,
    cgstAmount,
    sgstAmount,
    igstAmount,
    taxAmount,
    grandTotal,
  }
}

export function getInvoiceBalanceDue(invoice: Pick<Invoice, 'grand_total' | 'advance_adjusted' | 'amount_paid' | 'status'>): number {
  if (invoice.status === 'Draft' || invoice.status === 'Cancelled') return 0
  return round2(
    Math.max(
      0,
      Number(invoice.grand_total || 0) -
        Number(invoice.advance_adjusted || 0) -
        Number(invoice.amount_paid || 0)
    )
  )
}

export function getUnappliedAdvanceAmount(payment: Pick<Payment, 'amount' | 'accounting_type' | 'allocated_to_invoice_amount'>): number {
  const type = payment.accounting_type ?? 'advance_deposit'
  if (type !== 'advance_deposit') return 0
  return round2(Math.max(0, Number(payment.amount || 0) - Number(payment.allocated_to_invoice_amount || 0)))
}

export interface ProjectFinanceSummary {
  projectId: string
  contractValue: number
  grossCashCollected: number
  clientAdvanceLiability: number
  advanceAdjusted: number
  billedRevenue: number
  directEarnedRevenue: number
  totalEarnedRevenue: number
  billedReceivables: number
  contractBacklog: number
  totalExpenses: number
  cashBalance: number
  earnedNetProfit: number
}

/**
 * Separates Client Advance Liabilities from Recognized Earned Revenue per project.
 */
export function computeProjectFinanceSummary(
  project: Pick<Project, 'id' | 'contract_value' | 'status'>,
  payments: Payment[],
  invoices: Invoice[],
  expenses: Expense[]
): ProjectFinanceSummary {
  const projPayments = payments.filter((p) => p.project_id === project.id)
  const projInvoices = invoices.filter((inv) => inv.project_id === project.id)
  const projExpenses = expenses.filter((exp) => exp.project_id === project.id)

  const contractValue = Number(project.contract_value || 0)
  const grossCashCollected = round2(
    projPayments.reduce((sum, p) => sum + Number(p.amount || 0), 0)
  )

  const clientAdvanceLiability = round2(
    projPayments.reduce((sum, p) => sum + getUnappliedAdvanceAmount(p), 0)
  )

  const advanceAdjusted = round2(
    projPayments.reduce((sum, p) => sum + Number(p.allocated_to_invoice_amount || 0), 0)
  )

  const activeInvoices = projInvoices.filter(
    (inv) => inv.status !== 'Draft' && inv.status !== 'Cancelled'
  )

  const billedRevenue = round2(
    activeInvoices.reduce((sum, inv) => sum + Number(inv.grand_total || 0), 0)
  )

  const directEarnedRevenue = round2(
    projPayments
      .filter((p) => p.accounting_type === 'direct_earned')
      .reduce((sum, p) => sum + Number(p.amount || 0), 0)
  )

  const totalEarnedRevenue = round2(billedRevenue + directEarnedRevenue)

  const billedReceivables = round2(
    activeInvoices.reduce((sum, inv) => sum + getInvoiceBalanceDue(inv), 0)
  )

  const contractBacklog =
    project.status === 'Cancelled'
      ? 0
      : round2(Math.max(0, contractValue - totalEarnedRevenue))

  const totalExpenses = round2(
    projExpenses.reduce((sum, exp) => sum + Number(exp.amount || 0), 0)
  )

  const cashBalance = round2(grossCashCollected - totalExpenses)
  const earnedNetProfit = round2(totalEarnedRevenue - totalExpenses)

  return {
    projectId: project.id,
    contractValue,
    grossCashCollected,
    clientAdvanceLiability,
    advanceAdjusted,
    billedRevenue,
    directEarnedRevenue,
    totalEarnedRevenue,
    billedReceivables,
    contractBacklog,
    totalExpenses,
    cashBalance,
    earnedNetProfit,
  }
}

export type LedgerBucket =
  | 'Advance Liability'
  | 'Invoice Billed'
  | 'Earned Revenue'
  | 'Advance Adjusted'
  | 'Site Expense'

export interface ProjectLedgerEntry {
  id: string
  date: string
  refNumber: string
  entryType: string
  particulars: string
  accountingBucket: LedgerBucket
  cashIn: number
  cashOut: number
  runningCashBalance: number
  billedAmount: number
}

/**
 * Builds a chronological project ledger with running cash balance.
 */
export function buildProjectLedgerEntries(
  projectId: string,
  payments: Payment[],
  invoices: Invoice[],
  expenses: Expense[],
  allocations: AdvanceAllocation[] = []
): ProjectLedgerEntry[] {
  const raw: Array<Omit<ProjectLedgerEntry, 'runningCashBalance'>> = []

  for (const p of payments) {
    if (p.project_id !== projectId) continue
    const acctType = p.accounting_type ?? 'advance_deposit'
    const bucket: LedgerBucket =
      acctType === 'advance_deposit' ? 'Advance Liability' : 'Earned Revenue'
    raw.push({
      id: `pay-${p.id}`,
      date: p.payment_date,
      refNumber: p.receipt_number,
      entryType:
        acctType === 'advance_deposit'
          ? 'Client Advance Receipt'
          : acctType === 'invoice_payment'
          ? 'Invoice Payment Receipt'
          : 'Direct Revenue Receipt',
      particulars: [
        p.customer?.name || 'Client',
        p.invoice?.invoice_number ? `Against ${p.invoice.invoice_number}` : null,
        p.transaction_ref ? `Ref: ${p.transaction_ref}` : null,
      ]
        .filter(Boolean)
        .join(' · '),
      accountingBucket: bucket,
      cashIn: Number(p.amount || 0),
      cashOut: 0,
      billedAmount: acctType === 'direct_earned' ? Number(p.amount || 0) : 0,
    })
  }

  for (const inv of invoices) {
    if (inv.project_id !== projectId) continue
    if (inv.status === 'Draft' || inv.status === 'Cancelled') continue
    raw.push({
      id: `inv-${inv.id}`,
      date: inv.issue_date,
      refNumber: inv.invoice_number,
      entryType: 'GST Tax Invoice',
      particulars: `${inv.place_of_supply} · ${inv.status}`,
      accountingBucket: 'Invoice Billed',
      cashIn: 0,
      cashOut: 0,
      billedAmount: Number(inv.grand_total || 0),
    })
  }

  for (const alloc of allocations) {
    if (alloc.project_id !== projectId) continue
    raw.push({
      id: `alloc-${alloc.id}`,
      date: alloc.allocated_date,
      refNumber: `ADJ-${alloc.id.slice(0, 6).toUpperCase()}`,
      entryType: 'Advance Adjusted',
      particulars: alloc.notes || 'Client advance liability applied to GST invoice',
      accountingBucket: 'Advance Adjusted',
      cashIn: 0,
      cashOut: 0,
      billedAmount: 0,
    })
  }

  for (const exp of expenses) {
    if (exp.project_id !== projectId) continue
    raw.push({
      id: `exp-${exp.id}`,
      date: exp.expense_date,
      refNumber: exp.voucher_number,
      entryType: 'Site Expense Voucher',
      particulars: [exp.payee_name, exp.invoice_ref ? `Bill: ${exp.invoice_ref}` : null]
        .filter(Boolean)
        .join(' · '),
      accountingBucket: 'Site Expense',
      cashIn: 0,
      cashOut: Number(exp.amount || 0),
      billedAmount: 0,
    })
  }

  raw.sort((a, b) => {
    const cmp = a.date.localeCompare(b.date)
    if (cmp !== 0) return cmp
    return a.id.localeCompare(b.id)
  })

  let balance = 0
  return raw.map((row) => {
    balance = round2(balance + row.cashIn - row.cashOut)
    return {
      ...row,
      runningCashBalance: balance,
    }
  })
}
