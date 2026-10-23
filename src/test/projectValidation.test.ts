import { describe, it, expect } from 'vitest'

function validateProjectForm(data: {
  name: string
  project_code: string
  customer_id: string
  site_address: string
  contract_value: number
  start_date: string | null
  planned_completion_date: string | null
}) {
  const errors: Record<string, string> = {}
  if (!data.name || data.name.trim().length < 2) {
    errors.name = 'Project name must be at least 2 characters.'
  }
  if (!data.project_code || data.project_code.trim().length < 2) {
    errors.project_code = 'Project code is required.'
  }
  if (!data.customer_id) {
    errors.customer_id = 'Please select a customer.'
  }
  if (!data.site_address || data.site_address.trim().length < 3) {
    errors.site_address = 'Site address is required.'
  }
  if (data.contract_value < 0) {
    errors.contract_value = 'Contract value cannot be negative.'
  }
  if (data.start_date && data.planned_completion_date && data.planned_completion_date < data.start_date) {
    errors.dates = 'Planned completion date cannot be earlier than start date.'
  }
  return errors
}

describe('Project Form Validation Rules', () => {
  it('flags errors when mandatory fields are missing', () => {
    const errs = validateProjectForm({
      name: '',
      project_code: '',
      customer_id: '',
      site_address: '',
      contract_value: -100,
      start_date: null,
      planned_completion_date: null,
    })
    expect(errs.name).toBe('Project name must be at least 2 characters.')
    expect(errs.project_code).toBe('Project code is required.')
    expect(errs.customer_id).toBe('Please select a customer.')
    expect(errs.site_address).toBe('Site address is required.')
    expect(errs.contract_value).toBe('Contract value cannot be negative.')
  })

  it('validates project date sequencing', () => {
    const errs = validateProjectForm({
      name: 'Residential Building',
      project_code: 'HC-2026-001',
      customer_id: 'cust-uuid-1',
      site_address: 'Guwahati, Assam',
      contract_value: 3500000,
      start_date: '2026-11-01',
      planned_completion_date: '2026-10-01',
    })
    expect(errs.dates).toBe('Planned completion date cannot be earlier than start date.')
  })
})
