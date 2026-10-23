import { describe, it, expect } from 'vitest'

// Helper mimicking validation rules in LeadForm
function validateLeadForm(data: {
  name: string
  phone: string
  budget_min: number | null
  budget_max: number | null
  status: string
  loss_reason: string | null
}) {
  const errors: Record<string, string> = {}
  if (!data.name || data.name.trim().length < 2) {
    errors.name = 'Name must be at least 2 characters.'
  }
  if (!data.phone || data.phone.replace(/\D/g, '').length < 10) {
    errors.phone = 'Enter a valid phone number (at least 10 digits).'
  }
  if (data.budget_min != null && data.budget_max != null && data.budget_min > data.budget_max) {
    errors.budget = 'Minimum budget cannot exceed maximum budget.'
  }
  if (data.status === 'Lost' && (!data.loss_reason || data.loss_reason.trim().length === 0)) {
    errors.loss_reason = 'Please provide a reason for losing this lead.'
  }
  return errors
}

describe('Lead Form Validation Rules', () => {
  it('validates minimum length for name and phone', () => {
    const res = validateLeadForm({
      name: 'A',
      phone: '123',
      budget_min: null,
      budget_max: null,
      status: 'New Enquiry',
      loss_reason: null,
    })
    expect(res.name).toBe('Name must be at least 2 characters.')
    expect(res.phone).toBe('Enter a valid phone number (at least 10 digits).')
  })

  it('flags error if budget_min is greater than budget_max', () => {
    const res = validateLeadForm({
      name: 'Hassan Customer',
      phone: '9876543210',
      budget_min: 500000,
      budget_max: 300000,
      status: 'New Enquiry',
      loss_reason: null,
    })
    expect(res.budget).toBe('Minimum budget cannot exceed maximum budget.')
  })

  it('mandates a loss reason when status is Lost', () => {
    const invalid = validateLeadForm({
      name: 'Valid Name',
      phone: '9876543210',
      budget_min: 200000,
      budget_max: 400000,
      status: 'Lost',
      loss_reason: '',
    })
    expect(invalid.loss_reason).toBe('Please provide a reason for losing this lead.')

    const valid = validateLeadForm({
      name: 'Valid Name',
      phone: '9876543210',
      budget_min: 200000,
      budget_max: 400000,
      status: 'Lost',
      loss_reason: 'Postponed construction to next financial year',
    })
    expect(valid.loss_reason).toBeUndefined()
  })
})
