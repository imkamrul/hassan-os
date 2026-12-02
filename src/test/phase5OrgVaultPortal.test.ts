import { describe, expect, it } from 'vitest'
import {
  buildFinancialYearOptions,
  computeLeaveDays,
  computeWorkHoursLabel,
  formatFileSize,
  getIndianFinancialYear,
  getNextDocumentVersion,
  normalizeDocumentGroupKey,
} from '../lib/orgUtils'

describe('Phase 5: Indian Financial Year & Workforce Helpers', () => {
  it('computes April–March Indian Financial Year accurately', () => {
    expect(getIndianFinancialYear('2026-12-01')).toBe('FY 2026-27')
    expect(getIndianFinancialYear('2026-04-01')).toBe('FY 2026-27')
    expect(getIndianFinancialYear('2026-03-31')).toBe('FY 2025-26')
    expect(getIndianFinancialYear('2026-01-15')).toBe('FY 2025-26')

    const opts = buildFinancialYearOptions(new Date('2026-12-01'))
    expect(opts).toContain('FY 2026-27')
    expect(opts.length).toBe(5)
  })

  it('computes leave duration days and shift duration labels cleanly', () => {
    expect(computeLeaveDays('2026-12-01', '2026-12-01')).toBe(1)
    expect(computeLeaveDays('2026-12-01', '2026-12-04')).toBe(4)
    expect(computeLeaveDays('2026-12-05', '2026-12-01')).toBe(0)

    expect(
      computeWorkHoursLabel('2026-12-01T09:00:00Z', '2026-12-01T17:30:00Z')
    ).toBe('8h 30m')
    expect(computeWorkHoursLabel('2026-12-01T09:00:00Z', null)).toBe('Active shift')
    expect(computeWorkHoursLabel(null, null)).toBe('—')
  })
})

describe('Phase 5: Document Vault Grouping & Versioning', () => {
  it('normalizes group keys and increments revision numbers per scope', () => {
    const key = normalizeDocumentGroupKey('Ground Floor Plan (Structural)')
    expect(key).toBe('ground-floor-plan-structural')

    const existing = [
      {
        document_group_key: key,
        project_id: 'proj-1',
        customer_id: 'cust-1',
        version_number: 1,
      },
      {
        document_group_key: key,
        project_id: 'proj-1',
        customer_id: 'cust-1',
        version_number: 2,
      },
      {
        document_group_key: key,
        project_id: 'proj-2',
        customer_id: 'cust-1',
        version_number: 1,
      },
    ]

    expect(getNextDocumentVersion(existing, key, 'proj-1', 'cust-1')).toBe(3)
    expect(getNextDocumentVersion(existing, key, 'proj-2', 'cust-1')).toBe(2)
    expect(getNextDocumentVersion(existing, key, 'proj-3', 'cust-1')).toBe(1)
    expect(formatFileSize(1536)).toBe('2 KB')
  })
})
