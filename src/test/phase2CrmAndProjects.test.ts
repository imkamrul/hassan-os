import { describe, expect, it } from 'vitest'
import { classifyLeadService, SERVICE_CATEGORIES } from '../types/lead'
import {
  formatWorkflowLabel,
  generateProjectCodeHint,
  getDefaultMilestonesForWorkflow,
} from '../types/project'

describe('Phase 2: Lead Service Auto-Classification', () => {
  it('classifies leads into all 8 canonical Hassan OS categories', () => {
    expect(classifyLeadService(['Turnkey Construction'])).toBe('Turnkey')
    expect(classifyLeadService(['House Planning & Design'])).toBe('House Planning')
    expect(classifyLeadService(['Structural Design'])).toBe('Structural Design')
    expect(classifyLeadService(['BOQ & Estimation'])).toBe('Estimation')
    expect(classifyLeadService(['Interior Design'])).toBe('Interior')
    expect(classifyLeadService(['Renovation'])).toBe('Renovation')
    expect(classifyLeadService(['Site Supervision'])).toBe('Consultancy')
    expect(classifyLeadService(['RCC Construction'])).toBe('Building Construction')
  })

  it('uses serviceOther free text when service array contains Other or is empty', () => {
    expect(classifyLeadService(['Other'], 'Full Turnkey G+2 Villa')).toBe('Turnkey')
    expect(classifyLeadService([], 'Structural Audit for warehouse')).toBe('Structural Design')
    expect(classifyLeadService(null, 'Building Permission Consultancy')).toBe('Consultancy')
    expect(SERVICE_CATEGORIES).toHaveLength(8)
  })
})

describe('Phase 2: Service Workflows & Project Codes', () => {
  it('generates zero-padded HC-YYYY-XXX project codes', () => {
    const year = new Date().getFullYear()
    expect(generateProjectCodeHint(0)).toBe(`HC-${year}-001`)
    expect(generateProjectCodeHint(8)).toBe(`HC-${year}-009`)
    expect(generateProjectCodeHint(99)).toBe(`HC-${year}-100`)
  })

  it('returns service-specific milestones summing to 100% billing weight', () => {
    const workflows = [
      'turnkey',
      'drawing_only',
      'structural_design',
      'estimation_boq',
      'renovation',
      'interior',
      'consultancy',
    ] as const

    for (const wf of workflows) {
      const stages = getDefaultMilestonesForWorkflow(wf)
      expect(stages.length).toBeGreaterThanOrEqual(3)
      const totalPct = stages.reduce((sum, s) => sum + s.payment_percentage, 0)
      expect(totalPct).toBe(100)
      stages.forEach((stage, index) => {
        expect(stage.sequence_order).toBe(index + 1)
      })
    }

    expect(getDefaultMilestonesForWorkflow('drawing_only')).toHaveLength(4)
    expect(getDefaultMilestonesForWorkflow('consultancy')).toHaveLength(3)
    expect(getDefaultMilestonesForWorkflow('turnkey')).toHaveLength(5)
  })

  it('formats known workflow labels and falls back to turnkey', () => {
    expect(formatWorkflowLabel('drawing_only')).toBe('House Planning & 2D/3D Drawings Only')
    expect(formatWorkflowLabel(null)).toBe('Full Turnkey Construction')
  })
})
