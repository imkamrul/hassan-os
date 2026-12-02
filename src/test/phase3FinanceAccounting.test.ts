import { describe, expect, it } from 'vitest'
import {
  buildProjectLedgerEntries,
  computeInvoiceTotals,
  computeProjectFinanceSummary,
} from '../lib/financeAccounting'
import { buildSafeCsvContent, sanitizeSpreadsheetText } from '../lib/financeExport'
import type { Expense, Invoice, Payment } from '../types/payment'
import type { Project } from '../types/project'

describe('Phase 3: GST Invoice Computation', () => {
  it('computes intra-state CGST + SGST with discount before tax', () => {
    const res = computeInvoiceTotals({
      items: [
        { quantity: 1000, unitPrice: 1200 },
        { quantity: 1, unitPrice: 50000 },
      ],
      discountAmount: 50000,
      cgstRate: 9,
      sgstRate: 9,
      igstRate: 0,
    })

    expect(res.subtotal).toBe(1250000)
    expect(res.taxableValue).toBe(1200000)
    expect(res.cgstAmount).toBe(108000)
    expect(res.sgstAmount).toBe(108000)
    expect(res.igstAmount).toBe(0)
    expect(res.taxAmount).toBe(216000)
    expect(res.grandTotal).toBe(1416000)
  })

  it('computes inter-state IGST and caps discount at subtotal', () => {
    const res = computeInvoiceTotals({
      items: [{ quantity: 2, unitPrice: 10000 }],
      discountAmount: 99999,
      cgstRate: 0,
      sgstRate: 0,
      igstRate: 18,
    })

    expect(res.subtotal).toBe(20000)
    expect(res.discountAmount).toBe(20000)
    expect(res.taxableValue).toBe(0)
    expect(res.grandTotal).toBe(0)
  })
})

describe('Phase 3: Advances (Liability) vs. Earned Revenue & Project Ledgers', () => {
  const sampleProject: Pick<Project, 'id' | 'contract_value' | 'status'> = {
    id: 'proj-1',
    contract_value: 2500000,
    status: 'In Progress',
  }

  it('strictly treats unbilled client advances as Liability rather than Earned Revenue', () => {
    const advancePayment = {
      id: 'pay-1',
      project_id: 'proj-1',
      receipt_number: 'REC-202612-1001',
      amount: 1000000,
      payment_date: '2026-12-01',
      payment_method: 'bank_transfer_neft_rtgs',
      stage: 'advance_booking',
      accounting_type: 'advance_deposit',
      allocated_to_invoice_amount: 0,
      transaction_ref: 'UTR1',
      bank_name: 'SBI',
      customer_id: 'cust-1',
      notes: null,
      created_at: '',
      updated_at: '',
      user_id: 'u-1',
    } as Payment

    const siteExpense = {
      id: 'exp-1',
      project_id: 'proj-1',
      voucher_number: 'EXP-202612-1001',
      amount: 300000,
      expense_date: '2026-12-02',
      category: 'materials_cement_steel',
      payment_method: 'bank_transfer_neft_rtgs',
      payee_name: 'Star Cement',
      invoice_ref: 'SC-101',
      contractor_id: null,
      notes: null,
      created_at: '',
      updated_at: '',
      user_id: 'u-1',
    } as Expense

    const summaryBeforeBilling = computeProjectFinanceSummary(
      sampleProject,
      [advancePayment],
      [],
      [siteExpense]
    )

    expect(summaryBeforeBilling.grossCashCollected).toBe(1000000)
    expect(summaryBeforeBilling.clientAdvanceLiability).toBe(1000000)
    expect(summaryBeforeBilling.totalEarnedRevenue).toBe(0)
    expect(summaryBeforeBilling.cashBalance).toBe(700000)
    expect(summaryBeforeBilling.earnedNetProfit).toBe(-300000)

    // Now issue a GST invoice of 590,000 and adjust 400,000 from advance
    const adjustedAdvance: Payment = {
      ...advancePayment,
      allocated_to_invoice_amount: 400000,
    }
    const directEarnedFee = {
      ...advancePayment,
      id: 'pay-2',
      receipt_number: 'REC-202612-1002',
      amount: 50000,
      payment_date: '2026-12-04',
      accounting_type: 'direct_earned',
      allocated_to_invoice_amount: 0,
    } as Payment

    const issuedInvoice = {
      id: 'inv-1',
      project_id: 'proj-1',
      invoice_number: 'INV-HC-202612-101',
      issue_date: '2026-12-03',
      due_date: '2026-12-18',
      status: 'Partially Paid',
      place_of_supply: 'Assam (18)',
      client_gstin: null,
      subtotal: 500000,
      discount_amount: 0,
      cgst_rate: 9,
      sgst_rate: 9,
      igst_rate: 0,
      tax_amount: 90000,
      grand_total: 590000,
      advance_adjusted: 400000,
      amount_paid: 0,
      customer_id: 'cust-1',
      milestone_id: null,
      notes: null,
      terms_conditions: null,
      created_at: '',
      updated_at: '',
      user_id: 'u-1',
    } as Invoice

    const summaryAfterBilling = computeProjectFinanceSummary(
      sampleProject,
      [adjustedAdvance, directEarnedFee],
      [issuedInvoice],
      [siteExpense]
    )

    expect(summaryAfterBilling.clientAdvanceLiability).toBe(600000)
    expect(summaryAfterBilling.advanceAdjusted).toBe(400000)
    expect(summaryAfterBilling.totalEarnedRevenue).toBe(640000)
    expect(summaryAfterBilling.billedReceivables).toBe(190000)
    expect(summaryAfterBilling.earnedNetProfit).toBe(340000)
    expect(summaryAfterBilling.cashBalance).toBe(750000)

    const ledger = buildProjectLedgerEntries(
      'proj-1',
      [adjustedAdvance, directEarnedFee],
      [issuedInvoice],
      [siteExpense]
    )
    expect(ledger).toHaveLength(4)
    expect(ledger[ledger.length - 1].runningCashBalance).toBe(750000)
  })
})

describe('Phase 3: Spreadsheet Formula Injection & CSV Safety', () => {
  it('neutralizes formula prefixes in string cells', () => {
    expect(sanitizeSpreadsheetText('=cmd|calc')).toBe("'=cmd|calc")
    expect(sanitizeSpreadsheetText('+123')).toBe("'+123")
    expect(sanitizeSpreadsheetText('-99')).toBe("'-99")
    expect(sanitizeSpreadsheetText('@SUM(A1:A2)')).toBe("'@SUM(A1:A2)")
    expect(sanitizeSpreadsheetText('Hassan Construction')).toBe('Hassan Construction')

    const csv = buildSafeCsvContent(['Vendor', 'Amount'], [['=1+1, Ltd', 5000]])
    expect(csv).toContain('"\'=1+1, Ltd",5000')
  })
})
