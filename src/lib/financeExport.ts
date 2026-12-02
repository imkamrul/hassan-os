import * as XLSX from 'xlsx'

const FORMULA_PREFIX_RE = /^[=+\-@\t\r]/

/**
 * Neutralizes CSV / Excel formula injection in user-entered text cells.
 * Numeric values are preserved cleanly as numbers in Excel exports.
 */
export function sanitizeSpreadsheetText(value: unknown): string {
  if (value === null || value === undefined) return ''
  const str = String(value)
  return FORMULA_PREFIX_RE.test(str) ? `'${str}` : str
}

export function formatCsvCell(value: unknown): string {
  if (value === null || value === undefined) return ''
  const safe = typeof value === 'number' ? String(value) : sanitizeSpreadsheetText(value)
  if (safe.includes(',') || safe.includes('"') || safe.includes('\n')) {
    return `"${safe.replace(/"/g, '""')}"`
  }
  return safe
}

export function buildSafeCsvContent(
  headers: string[],
  rows: Array<Array<string | number | null | undefined>>
): string {
  const headerLine = headers.map((h) => formatCsvCell(h)).join(',')
  const bodyLines = rows.map((row) => row.map((cell) => formatCsvCell(cell)).join(','))
  return [headerLine, ...bodyLines].join('\r\n')
}

export function downloadCsvFile(
  filename: string,
  headers: string[],
  rows: Array<Array<string | number | null | undefined>>
): void {
  const csv = buildSafeCsvContent(headers, rows)
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename.endsWith('.csv') ? filename : `${filename}.csv`
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  URL.revokeObjectURL(url)
}

export interface ExcelSheetDefinition {
  name: string
  rows: Array<Record<string, string | number | null | undefined>>
}

/**
 * Downloads a multi-sheet .xlsx workbook with formula-safe string cells.
 */
export function downloadFinanceWorkbook(
  filename: string,
  sheets: ExcelSheetDefinition[]
): void {
  const workbook = XLSX.utils.book_new()

  for (const sheet of sheets) {
    const sanitizedRows = sheet.rows.map((row) => {
      const clean: Record<string, string | number> = {}
      for (const [k, v] of Object.entries(row)) {
        clean[k] = typeof v === 'number' ? v : sanitizeSpreadsheetText(v)
      }
      return clean
    })

    const worksheet = XLSX.utils.json_to_sheet(
      sanitizedRows.length > 0 ? sanitizedRows : [{ Info: 'No records available' }]
    )
    const safeSheetName = sheet.name.replace(/[\\/?*[\]:]/g, ' ').slice(0, 31) || 'Sheet1'
    XLSX.utils.book_append_sheet(workbook, worksheet, safeSheetName)
  }

  const finalName = filename.endsWith('.xlsx') ? filename : `${filename}.xlsx`
  XLSX.writeFile(workbook, finalName)
}
