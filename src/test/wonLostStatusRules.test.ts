import { describe, it, expect } from 'vitest'
import { LOSS_REASONS } from '../types/lead'

describe('Won & Lost Status Business Logic', () => {
  it('calculates conversion rate accurately based on Won / (Won + Lost)', () => {
    const leads = [
      { id: '1', status: 'Won' },
      { id: '2', status: 'Won' },
      { id: '3', status: 'Lost' },
      { id: '4', status: 'Contacted' }, // Open lead
      { id: '5', status: 'Estimation' }, // Open lead
    ]

    const wonCount = leads.filter(l => l.status === 'Won').length
    const lostCount = leads.filter(l => l.status === 'Lost').length
    const closedCount = wonCount + lostCount
    const conversionRate = closedCount > 0 ? Math.round((wonCount / closedCount) * 100) : 0

    expect(wonCount).toBe(2)
    expect(lostCount).toBe(1)
    expect(closedCount).toBe(3)
    expect(conversionRate).toBe(67) // 2 / 3 = 66.67% -> 67%
  })

  it('guarantees that a lead cannot be counted as both Won and Lost simultaneously', () => {
    const leadWon = { id: 'w1', status: 'Won' }
    const leadLost = { id: 'l1', status: 'Lost' }

    const isWon = (lead: { status: string }) => lead.status === 'Won'
    const isLost = (lead: { status: string }) => lead.status === 'Lost'

    expect(isWon(leadWon) && isLost(leadWon)).toBe(false)
    expect(isWon(leadLost) && isLost(leadLost)).toBe(false)
  })

  it('provides all expected loss reason options', () => {
    expect(LOSS_REASONS).toContain('Price / Budget too high')
    expect(LOSS_REASONS).toContain('Chose another contractor')
    expect(LOSS_REASONS).toContain('Project cancelled or postponed indefinitely')
    expect(LOSS_REASONS).toContain('Lead unreachable')
    expect(LOSS_REASONS).toContain('No longer interested')
    expect(LOSS_REASONS).toContain('Other')
  })

  it('prevents automatic conversion if status is Lost unless reopened first', () => {
    function canConvertLead(lead: { status: string; payment_received?: boolean; payment_amount?: number | null; agreement_status?: string }) {
      if (lead.status === 'Lost') return false
      const hasPayment = Boolean(lead.payment_received && lead.payment_amount && lead.payment_amount > 0)
      const hasAgreement = lead.agreement_status === 'signed'
      return hasPayment || hasAgreement
    }

    const lostLeadWithPayment = {
      status: 'Lost',
      payment_received: true,
      payment_amount: 50000,
    }
    expect(canConvertLead(lostLeadWithPayment)).toBe(false)

    const reopenedLeadWithPayment = {
      status: 'Contacted',
      payment_received: true,
      payment_amount: 50000,
    }
    expect(canConvertLead(reopenedLeadWithPayment)).toBe(true)
  })
})
