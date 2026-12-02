import { describe, it, expect } from 'vitest'
import { escapePostgrestSearch, sanitizeServiceError } from '../lib/postgrest'
import { resolveDateRange } from '../hooks/useDashboard'

describe('PostgREST Search Sanitizer & Error Mapper', () => {
  it('strips special PostgREST filter characters cleanly', () => {
    expect(escapePostgrestSearch('  Morigaon, (Assam)%  ')).toBe('Morigaon Assam')
    expect(escapePostgrestSearch('HC-CLI-001')).toBe('HC-CLI-001')
    expect(escapePostgrestSearch('a.ilike.%1%,id.neq.0')).toBe('a ilike 1 id neq 0')
  })

  it('maps Postgres error codes to safe user-facing messages', () => {
    expect(sanitizeServiceError({ code: '23505', message: 'duplicate key value' }, 'create lead')).toContain(
      'already exists'
    )
    expect(sanitizeServiceError({ code: '42501', message: 'rls violation' }, 'update payment')).toContain(
      'Permission denied'
    )
    const generic = sanitizeServiceError({ code: '99999', message: 'secret table name' }, 'load rows')
    expect(generic).not.toContain('secret table name')
  })
})

describe('Dashboard Date Range Resolver', () => {
  it('returns null bounds for all-time preset and passes custom dates through', () => {
    expect(resolveDateRange('all', '', '')).toEqual({ startDate: null, endDate: null })
    expect(resolveDateRange('custom', '2026-10-01', '2026-10-31')).toEqual({
      startDate: '2026-10-01',
      endDate: '2026-10-31',
    })
  })

  it('returns valid YYYY-MM-DD bounds for today/week/month/year presets', () => {
    for (const preset of ['today', 'week', 'month', 'year'] as const) {
      const range = resolveDateRange(preset, '', '')
      expect(range.startDate).toMatch(/^\d{4}-\d{2}-\d{2}$/)
      expect(range.endDate).toMatch(/^\d{4}-\d{2}-\d{2}$/)
      expect((range.startDate ?? '') <= (range.endDate ?? '')).toBe(true)
    }
  })
})
