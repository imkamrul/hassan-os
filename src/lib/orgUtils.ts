import type { ProjectDocument } from '../types/org'

/**
 * Returns Indian Financial Year label (April–March), e.g. 2026-12-01 -> 'FY 2026-27'.
 */
export function getIndianFinancialYear(dateInput: Date | string = new Date()): string {
  const d = typeof dateInput === 'string' ? new Date(dateInput) : dateInput
  if (Number.isNaN(d.getTime())) return 'FY 2026-27'
  const year = d.getFullYear()
  const month = d.getMonth() // 0 = Jan, 3 = Apr
  const fyStart = month >= 3 ? year : year - 1
  const fyEndShort = String((fyStart + 1) % 100).padStart(2, '0')
  return `FY ${fyStart}-${fyEndShort}`
}

export function buildFinancialYearOptions(baseDate: Date = new Date()): string[] {
  const year = baseDate.getFullYear()
  const currentStart = baseDate.getMonth() >= 3 ? year : year - 1
  const options: string[] = []
  for (let y = currentStart + 1; y >= currentStart - 3; y -= 1) {
    options.push(`FY ${y}-${String((y + 1) % 100).padStart(2, '0')}`)
  }
  return options
}

/**
 * Inclusive calendar day count between two YYYY-MM-DD dates.
 */
export function computeLeaveDays(startDate: string, endDate: string): number {
  const s = new Date(startDate)
  const e = new Date(endDate)
  if (Number.isNaN(s.getTime()) || Number.isNaN(e.getTime()) || e < s) return 0
  const diffMs = e.getTime() - s.getTime()
  return Math.floor(diffMs / 86400000) + 1
}

/**
 * Formats duration between check-in and check-out ISO timestamps.
 */
export function computeWorkHoursLabel(checkIn: string | null, checkOut: string | null): string {
  if (!checkIn) return '—'
  if (!checkOut) return 'Active shift'
  const diffMs = new Date(checkOut).getTime() - new Date(checkIn).getTime()
  if (diffMs <= 0) return '0h 0m'
  const totalMins = Math.floor(diffMs / 60000)
  const hrs = Math.floor(totalMins / 60)
  const mins = totalMins % 60
  return `${hrs}h ${mins}m`
}

export function normalizeDocumentGroupKey(title: string): string {
  return (
    title
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '') || 'document'
  )
}

export function getNextDocumentVersion(
  existingDocs: Pick<ProjectDocument, 'document_group_key' | 'project_id' | 'customer_id' | 'version_number'>[],
  groupKey: string,
  projectId: string | null,
  customerId: string | null
): number {
  const matching = existingDocs.filter(
    (d) =>
      d.document_group_key === groupKey &&
      (d.project_id ?? null) === (projectId ?? null) &&
      (d.customer_id ?? null) === (customerId ?? null)
  )
  if (matching.length === 0) return 1
  return Math.max(...matching.map((m) => Number(m.version_number || 1))) + 1
}

export function formatFileSize(bytes: number | null | undefined): string {
  if (!bytes || bytes <= 0) return '—'
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`
}
