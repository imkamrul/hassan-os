import { describe, it, expect } from 'vitest'

/**
 * Pure evaluation function matching business rules for automatic lead conversion:
 * Rule: `first payment received (> 0) OR agreement signed`
 */
function evaluateConversionEligibility(lead: {
  payment_received?: boolean
  payment_amount?: number | null
  payment_date?: string | null
  agreement_status?: string
  agreement_signed_date?: string | null
}): { eligible: boolean; trigger: 'payment' | 'agreement' | 'both' | 'none'; reason?: string } {
  const isPaymentValid = Boolean(
    lead.payment_received === true &&
    lead.payment_amount != null &&
    lead.payment_amount > 0 &&
    lead.payment_date != null
  )

  const isAgreementValid = Boolean(
    lead.agreement_status === 'signed' &&
    lead.agreement_signed_date != null
  )

  if (isPaymentValid && isAgreementValid) {
    return { eligible: true, trigger: 'both' }
  }
  if (isPaymentValid) {
    return { eligible: true, trigger: 'payment' }
  }
  if (isAgreementValid) {
    return { eligible: true, trigger: 'agreement' }
  }

  return {
    eligible: false,
    trigger: 'none',
    reason: 'Neither a confirmed first payment (> ₹0) nor a signed agreement has been recorded.',
  }
}

/**
 * Project mapping logic from lead service requirements
 */
function mapLeadToProjectData(lead: {
  name: string
  service_required: string
  address: string | null
  budget_min: number | null
  budget_max: number | null
  expected_start_date: string | null
  notes: string | null
}, customProjectName?: string, customProjectType?: string) {
  let projectType: 'residential' | 'commercial' | 'renovation' | 'other' = 'other'

  if (customProjectType && ['residential', 'commercial', 'renovation', 'other'].includes(customProjectType)) {
    projectType = customProjectType as any
  } else if (lead.service_required === 'New House Construction') {
    projectType = 'residential'
  } else if (lead.service_required === 'Commercial Construction') {
    projectType = 'commercial'
  } else if (lead.service_required === 'Renovation/Remodelling' || lead.service_required === 'Interior Design') {
    projectType = 'renovation'
  }

  const projectName = customProjectName?.trim() || `${lead.name} - ${lead.service_required}`
  const contractValue = lead.budget_max ?? lead.budget_min ?? 0

  return {
    projectName,
    projectType,
    siteAddress: lead.address || 'Site Address Pending',
    contractValue,
    startDate: lead.expected_start_date,
    notes: lead.notes,
  }
}

describe('Lead Conversion Business Logic & Safety', () => {
  it('triggers conversion when payment > 0 is received with date', () => {
    const res = evaluateConversionEligibility({
      payment_received: true,
      payment_amount: 50000,
      payment_date: '2026-10-28',
      agreement_status: 'none',
    })

    expect(res.eligible).toBe(true)
    expect(res.trigger).toBe('payment')
  })

  it('rejects payment trigger when amount is 0, negative, or date is missing', () => {
    const zeroPayment = evaluateConversionEligibility({
      payment_received: true,
      payment_amount: 0,
      payment_date: '2026-10-28',
    })
    expect(zeroPayment.eligible).toBe(false)

    const negativePayment = evaluateConversionEligibility({
      payment_received: true,
      payment_amount: -500,
      payment_date: '2026-10-28',
    })
    expect(negativePayment.eligible).toBe(false)

    const missingDate = evaluateConversionEligibility({
      payment_received: true,
      payment_amount: 15000,
      payment_date: null,
    })
    expect(missingDate.eligible).toBe(false)
  })

  it('triggers conversion when agreement is signed with date', () => {
    const res = evaluateConversionEligibility({
      agreement_status: 'signed',
      agreement_signed_date: '2026-10-28',
      payment_received: false,
    })

    expect(res.eligible).toBe(true)
    expect(res.trigger).toBe('agreement')
  })

  it('does NOT trigger conversion for draft or sent agreements', () => {
    const draftRes = evaluateConversionEligibility({
      agreement_status: 'draft',
      agreement_signed_date: null,
    })
    expect(draftRes.eligible).toBe(false)

    const sentRes = evaluateConversionEligibility({
      agreement_status: 'sent',
      agreement_signed_date: null,
    })
    expect(sentRes.eligible).toBe(false)
  })

  it('handles both triggers present simultaneously', () => {
    const res = evaluateConversionEligibility({
      payment_received: true,
      payment_amount: 100000,
      payment_date: '2026-10-28',
      agreement_status: 'signed',
      agreement_signed_date: '2026-10-28',
    })

    expect(res.eligible).toBe(true)
    expect(res.trigger).toBe('both')
  })

  it('correctly maps project fields from lead requirements', () => {
    const lead = {
      name: 'Dr. B. Das',
      service_required: 'New House Construction',
      address: 'Beltola, Guwahati, Assam',
      budget_min: 3500000,
      budget_max: 4500000,
      expected_start_date: '2026-11-15',
      notes: 'G+2 Residential duplex with structural piling required.',
    }

    const mapped = mapLeadToProjectData(lead)

    expect(mapped.projectName).toBe('Dr. B. Das - New House Construction')
    expect(mapped.projectType).toBe('residential')
    expect(mapped.siteAddress).toBe('Beltola, Guwahati, Assam')
    expect(mapped.contractValue).toBe(4500000)
    expect(mapped.startDate).toBe('2026-11-15')
    expect(mapped.notes).toBe(lead.notes)
  })

  it('maps commercial and renovation service types appropriately', () => {
    const commercial = mapLeadToProjectData({
      name: 'Assam Traders',
      service_required: 'Commercial Construction',
      address: 'Paltan Bazaar',
      budget_min: 10000000,
      budget_max: null,
      expected_start_date: null,
      notes: null,
    })
    expect(commercial.projectType).toBe('commercial')
    expect(commercial.contractValue).toBe(10000000)

    const renovation = mapLeadToProjectData({
      name: 'Mrs. Sharma',
      service_required: 'Renovation/Remodelling',
      address: 'Zoo Road',
      budget_min: null,
      budget_max: 800000,
      expected_start_date: null,
      notes: null,
    })
    expect(renovation.projectType).toBe('renovation')
    expect(renovation.contractValue).toBe(800000)
  })
})
