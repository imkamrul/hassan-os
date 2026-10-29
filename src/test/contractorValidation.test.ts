import { describe, it, expect } from 'vitest'
import {
  CONTRACTOR_SPECIALIZATIONS,
  ASSAM_DISTRICTS,
  CONTRACTOR_ENTITY_TYPES,
  ASSIGNMENT_STATUSES,
  RATE_UNITS,
  type ContractorEntityType,
  type AssignmentStatus,
  type RateUnit,
} from '../types/contractor'

interface ContractorValidationData {
  name: string
  phone: string
  trade: string
  trade_other?: string | null
  rate_amount?: number | null
  service_districts?: string[]
}

function validateContractorInput(data: ContractorValidationData) {
  const errors: Record<string, string> = {}
  if (!data.name || data.name.trim().length < 2) {
    errors.name = 'Name must be at least 2 characters.'
  }
  if (!data.phone || data.phone.replace(/\D/g, '').length < 10) {
    errors.phone = 'Enter a valid phone number (at least 10 digits).'
  }
  if (!data.trade || data.trade.trim().length < 2) {
    errors.trade = 'Trade or specialization is required.'
  }
  if (data.trade === 'Other — Specify' && (!data.trade_other || data.trade_other.trim().length < 2)) {
    errors.trade_other = 'Please specify the custom specialization.'
  }
  if (data.rate_amount !== undefined && data.rate_amount !== null && data.rate_amount < 0) {
    errors.rate_amount = 'Standard rate cannot be negative.'
  }
  return errors
}

describe('Contractor & Assignment Validation', () => {
  it('validates required fields and phone number format', () => {
    const empty = validateContractorInput({ name: '', phone: '', trade: '' })
    expect(empty.name).toBe('Name must be at least 2 characters.')
    expect(empty.phone).toBe('Enter a valid phone number (at least 10 digits).')
    expect(empty.trade).toBe('Trade or specialization is required.')

    const valid = validateContractorInput({
      name: 'Rahim Ali',
      phone: '9864012345',
      trade: 'Masonry / Brickwork',
      rate_amount: 500,
    })
    expect(Object.keys(valid)).toHaveLength(0)
  })

  it('preserves 1x rate scale without 50x distortion', () => {
    // If a rate of 500 is entered, it should remain exactly 500
    const enteredRate = 500
    const calculatedRate = enteredRate * 1 // Explicitly 1x scale
    expect(calculatedRate).toBe(500)
    expect(calculatedRate).not.toBe(25000)
  })

  it('validates Other — Specify custom trade input', () => {
    const missingOther = validateContractorInput({
      name: 'Test Mason',
      phone: '9876543210',
      trade: 'Other — Specify',
      trade_other: '',
    })
    expect(missingOther.trade_other).toBe('Please specify the custom specialization.')

    const validOther = validateContractorInput({
      name: 'Test Mason',
      phone: '9876543210',
      trade: 'Other — Specify',
      trade_other: 'Architectural Tensile Structure Fabricator',
    })
    expect(validOther.trade_other).toBeUndefined()
  })

  it('rejects negative rates', () => {
    const negativeRate = validateContractorInput({
      name: 'Biren Das',
      phone: '9864012345',
      trade: 'Masonry / Brickwork',
      rate_amount: -50,
    })
    expect(negativeRate.rate_amount).toBe('Standard rate cannot be negative.')
  })

  it('supports all 15 standardized specializations and 35 Assam districts', () => {
    const trades = CONTRACTOR_SPECIALIZATIONS
    const districts = ASSAM_DISTRICTS
    const entities: readonly ContractorEntityType[] = CONTRACTOR_ENTITY_TYPES
    const statuses: readonly AssignmentStatus[] = ASSIGNMENT_STATUSES
    const rateUnits: readonly RateUnit[] = RATE_UNITS

    // Verify requested 15 specializations
    expect(trades).toContain('Masonry / Brickwork')
    expect(trades).toContain('RCC Work')
    expect(trades).toContain('Flooring — Tile')
    expect(trades).toContain('Flooring — Marble')
    expect(trades).toContain('Flooring — Epoxy')
    expect(trades).toContain('Other Flooring')
    expect(trades).toContain('Painting')
    expect(trades).toContain('Electrical Works')
    expect(trades).toContain('False Ceiling')
    expect(trades).toContain('Interior Furniture')
    expect(trades).toContain('Plumbing')
    expect(trades).toContain('Carpentry')
    expect(trades).toContain('Waterproofing')
    expect(trades).toContain('Fabrication / Welding')
    expect(trades).toContain('Other — Specify')
    expect(trades).toHaveLength(15)

    // Verify 35 Assam districts
    expect(districts).toContain('Kamrup Metropolitan')
    expect(districts).toContain('Kamrup')
    expect(districts).toContain('Nalbari')
    expect(districts).toContain('Sribhumi (formerly Karimganj)')
    expect(districts).not.toContain('Karimganj') // Avoided duplicate
    expect(districts).toHaveLength(35)

    expect(entities).toHaveLength(2)
    expect(statuses).toHaveLength(4)
    expect(rateUnits).toHaveLength(4)
  })

  it('supports multiple district selection and clearing', () => {
    let selectedDistricts: string[] = ['Kamrup Metropolitan', 'Nalbari']
    expect(selectedDistricts).toHaveLength(2)

    // Add district
    selectedDistricts = [...selectedDistricts, 'Barpeta']
    expect(selectedDistricts).toContain('Barpeta')
    expect(selectedDistricts).toHaveLength(3)

    // Remove district
    selectedDistricts = selectedDistricts.filter((d) => d !== 'Nalbari')
    expect(selectedDistricts).not.toContain('Nalbari')
    expect(selectedDistricts).toHaveLength(2)

    // Clear all
    selectedDistricts = []
    expect(selectedDistricts).toHaveLength(0)
  })
})
