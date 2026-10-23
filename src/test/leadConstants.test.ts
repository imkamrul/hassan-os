import { describe, it, expect } from 'vitest'
import { LEAD_STATUSES, LEAD_SOURCES, SERVICE_TYPES } from '../types/lead'

describe('Lead Pipeline Constants & Types', () => {
  it('contains the expected pipeline status lifecycle in order', () => {
    expect(LEAD_STATUSES).toEqual([
      'New Enquiry',
      'Contacted',
      'Qualified',
      'Consultation/Site Visit',
      'Estimation',
      'Quotation Sent',
      'Negotiation',
      'Won',
      'Lost',
    ])
  })

  it('includes core construction services', () => {
    expect(SERVICE_TYPES).toContain('New House Construction')
    expect(SERVICE_TYPES).toContain('Renovation/Remodelling')
    expect(SERVICE_TYPES).toContain('Interior Design')
  })

  it('includes key referral and lead sources', () => {
    expect(LEAD_SOURCES).toContain('Referral')
    expect(LEAD_SOURCES).toContain('Walk-in')
    expect(LEAD_SOURCES).toContain('Phone Call')
  })
})
