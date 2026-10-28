import { describe, it, expect } from 'vitest'
import { QUOTATION_STATUSES, QUOTATION_ITEM_UNITS } from '../types/quotation'

function calculateQuotationTotals(
  items: Array<{ quantity: number; unit_price: number }>,
  discountAmount: number,
  taxRatePercent: number,
) {
  const subtotal = items.reduce((sum, item) => sum + item.quantity * item.unit_price, 0)
  const taxable = Math.max(0, subtotal - discountAmount)
  const taxAmount = (taxable * taxRatePercent) / 100
  const grandTotal = taxable + taxAmount
  return { subtotal, taxable, taxAmount, grandTotal }
}

describe('Quotation Calculations & Enums', () => {
  it('calculates line item subtotal, tax and grand total correctly', () => {
    const items = [
      { quantity: 1000, unit_price: 450 }, // 450,000
      { quantity: 50, unit_price: 1200 },  // 60,000
    ]
    const discount = 10000
    const taxRate = 18 // 18% GST

    const result = calculateQuotationTotals(items, discount, taxRate)

    expect(result.subtotal).toBe(510000)
    expect(result.taxable).toBe(500000)
    expect(result.taxAmount).toBe(90000)
    expect(result.grandTotal).toBe(590000)
  })

  it('handles zero discount and zero tax', () => {
    const items = [{ quantity: 10, unit_price: 2500 }]
    const result = calculateQuotationTotals(items, 0, 0)

    expect(result.subtotal).toBe(25000)
    expect(result.taxAmount).toBe(0)
    expect(result.grandTotal).toBe(25000)
  })

  it('supports standard quotation lifecycle statuses and unit types', () => {
    expect(QUOTATION_STATUSES).toContain('Draft')
    expect(QUOTATION_STATUSES).toContain('Sent')
    expect(QUOTATION_STATUSES).toContain('Approved')
    expect(QUOTATION_STATUSES).toContain('Rejected')
    expect(QUOTATION_STATUSES).toContain('Expired')

    expect(QUOTATION_ITEM_UNITS).toContain('sqft')
    expect(QUOTATION_ITEM_UNITS).toContain('lumpsum')
    expect(QUOTATION_ITEM_UNITS).toContain('days')
    expect(QUOTATION_ITEM_UNITS).toContain('bags')
  })
})
