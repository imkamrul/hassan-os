import { describe, it, expect } from 'vitest'
import {
  COMMON_TRADES,
  ASSAM_DISTRICTS,
  CONTRACTOR_ENTITY_TYPES,
  ASSIGNMENT_STATUSES,
  RATE_UNITS,
  type ContractorEntityType,
  type AssignmentStatus,
  type RateUnit,
} from '../types/contractor'

function validateContractorInput(data: {
  name: string
  phone: string
  rate_amount?: number
}) {
  const errors: Record<string, string> = {}
  if (!data.name || data.name.trim().length < 2) {
    errors.name = 'Name must be at least 2 characters.'
  }
  if (!data.phone || data.phone.replace(/\D/g, '').length < 10) {
    errors.phone = 'Enter a valid phone number (at least 10 digits).'
  }
  if (data.rate_amount !== undefined && data.rate_amount < 0) {
    errors.rate_amount = 'Standard rate cannot be negative.'
  }
  return errors
}

describe('Contractor & Assignment Validation', () => {
  it('validates required contractor fields', () => {
    const invalid = validateContractorInput({ name: 'A', phone: '123' })
    expect(invalid.name).toBe('Name must be at least 2 characters.')
    expect(invalid.phone).toBe('Enter a valid phone number (at least 10 digits).')

    const valid = validateContractorInput({
      name: 'Ramesh Mason Gang',
      phone: '9876543210',
      rate_amount: 850,
    })
    expect(Object.keys(valid)).toHaveLength(0)
  })

  it('rejects negative rates', () => {
    const negativeRate = validateContractorInput({
      name: 'Valid Contractor',
      phone: '9876543210',
      rate_amount: -50,
    })
    expect(negativeRate.rate_amount).toBe('Standard rate cannot be negative.')
  })

  it('supports all valid trades and entity types', () => {
    const trades = COMMON_TRADES
    const districts = ASSAM_DISTRICTS
    const entities: readonly ContractorEntityType[] = CONTRACTOR_ENTITY_TYPES
    const statuses: readonly AssignmentStatus[] = ASSIGNMENT_STATUSES
    const rateUnits: readonly RateUnit[] = RATE_UNITS

    expect(trades).toContain('Masonry/Brickwork')
    expect(trades).toContain('RCC Work')
    expect(trades).toContain('Flooring- Tile, Marble, Epoxy others')
    expect(trades).toContain('Paint')
    expect(trades).toContain('Electrical Works')
    expect(trades).toContain('False Ceiling')
    expect(trades).toContain('Interior Furniture')
    expect(trades).toContain('Other Mention')

    expect(districts).toContain('Kamrup Metropolitan')
    expect(districts).toContain('Nalbari')
    expect(districts.length).toBeGreaterThanOrEqual(30)

    expect(trades.length).toBe(8)
    expect(entities).toHaveLength(2)
    expect(statuses).toHaveLength(4)
    expect(rateUnits).toHaveLength(4)
  })
})
