import { describe, it, expect } from 'vitest'

function validateCustomerForm(data: { name: string; phone: string }) {
  const errors: Record<string, string> = {}
  if (!data.name || data.name.trim().length < 2) {
    errors.name = 'Name must be at least 2 characters.'
  }
  if (!data.phone || data.phone.replace(/\D/g, '').length < 10) {
    errors.phone = 'Enter a valid phone number (at least 10 digits).'
  }
  return errors
}

describe('Customer Form Validation', () => {
  it('validates minimum length for customer name and phone', () => {
    const invalid = validateCustomerForm({ name: 'H', phone: '123' })
    expect(invalid.name).toBe('Name must be at least 2 characters.')
    expect(invalid.phone).toBe('Enter a valid phone number (at least 10 digits).')

    const valid = validateCustomerForm({ name: 'Hassan Construction Client', phone: '9876543210' })
    expect(Object.keys(valid)).toHaveLength(0)
  })
})
