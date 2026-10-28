import { describe, it, expect } from 'vitest'
import { AVAILABLE_SERVICES } from '../types/lead'

describe('Multi-Service Selection and Contract Value Logic', () => {
  it('contains all 11 standardized construction services', () => {
    expect(AVAILABLE_SERVICES).toContain('House Planning & Design')
    expect(AVAILABLE_SERVICES).toContain('Structural Design')
    expect(AVAILABLE_SERVICES).toContain('BOQ & Estimation')
    expect(AVAILABLE_SERVICES).toContain('Turnkey Construction')
    expect(AVAILABLE_SERVICES).toContain('RCC Construction')
    expect(AVAILABLE_SERVICES).toContain('Interior Design')
    expect(AVAILABLE_SERVICES).toContain('Renovation')
    expect(AVAILABLE_SERVICES).toContain('Project Management')
    expect(AVAILABLE_SERVICES).toContain('Site Supervision')
    expect(AVAILABLE_SERVICES).toContain('Building Permission Assistance')
    expect(AVAILABLE_SERVICES).toContain('Other')
    expect(AVAILABLE_SERVICES).toHaveLength(11)
  })

  it('correctly validates multi-select services and custom other input', () => {
    function validateServices(services: string[], otherText?: string | null) {
      if (!services || services.length === 0) {
        return 'Please select at least one required service.'
      }
      if (services.includes('Other') && (!otherText || otherText.trim().length === 0)) {
        return 'Please specify the other required service.'
      }
      return null
    }

    expect(validateServices([])).toBe('Please select at least one required service.')
    expect(validateServices(['House Planning & Design', 'Turnkey Construction'])).toBeNull()
    expect(validateServices(['Other'], '')).toBe('Please specify the other required service.')
    expect(validateServices(['Other'], 'Swimming Pool & Landscaping')).toBeNull()
  })

  it('validates agreed contract value without tampering with estimated budget', () => {
    function validateContractValue(val: number | null) {
      if (val != null && val < 0) {
        return 'Agreed contract value cannot be negative.'
      }
      return null
    }

    expect(validateContractValue(-100)).toBe('Agreed contract value cannot be negative.')
    expect(validateContractValue(0)).toBeNull()
    expect(validateContractValue(3500000)).toBeNull()
    expect(validateContractValue(null)).toBeNull()
  })

  it('maps agreed contract value to project, never inferring exact value from estimated budget', () => {
    function resolveProjectContractValue(lead: {
      budget_min?: number | null
      budget_max?: number | null
      agreed_contract_value?: number | null
    }): number {
      // Strictly use agreed_contract_value if present; never infer exact contract value from budget
      return lead.agreed_contract_value != null ? lead.agreed_contract_value : 0
    }

    // Case 1: Agreed contract value exists -> use it
    const withAgreed = resolveProjectContractValue({
      budget_min: 2000000,
      budget_max: 3000000,
      agreed_contract_value: 2650000,
    })
    expect(withAgreed).toBe(2650000)

    // Case 2: Agreed contract value is NOT set -> 0, not budget_min or budget_max
    const withoutAgreed = resolveProjectContractValue({
      budget_min: 2000000,
      budget_max: 3000000,
      agreed_contract_value: null,
    })
    expect(withoutAgreed).toBe(0)
  })

  it('preserves legacy single string services when migrated to services_required array', () => {
    const legacyLead = {
      service_required: 'New House Construction',
      services_required: null as string[] | null,
    }

    const resolvedServices = (legacyLead.services_required && legacyLead.services_required.length > 0)
      ? legacyLead.services_required
      : [legacyLead.service_required]

    expect(resolvedServices).toEqual(['New House Construction'])
  })
})
