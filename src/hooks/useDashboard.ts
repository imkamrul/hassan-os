import { useState, useEffect, useCallback, useMemo } from 'react'
import { fetchDashboardMetrics, type DashboardMetrics } from '../services/dashboardService'
import { useAuth } from '../context/useAuth'

export type DateRangePreset = 'today' | 'week' | 'month' | 'year' | 'all' | 'custom'

export function resolveDateRange(
  preset: DateRangePreset,
  customStart: string,
  customEnd: string
): { startDate: string | null; endDate: string | null } {
  const now = new Date()
  const toIso = (d: Date) => {
    const y = d.getFullYear()
    const m = String(d.getMonth() + 1).padStart(2, '0')
    const day = String(d.getDate()).padStart(2, '0')
    return `${y}-${m}-${day}`
  }

  const todayStr = toIso(now)

  switch (preset) {
    case 'today':
      return { startDate: todayStr, endDate: todayStr }
    case 'week': {
      const start = new Date(now)
      const dayOfWeek = start.getDay()
      const diffToMonday = dayOfWeek === 0 ? 6 : dayOfWeek - 1
      start.setDate(start.getDate() - diffToMonday)
      return { startDate: toIso(start), endDate: todayStr }
    }
    case 'month': {
      const start = new Date(now.getFullYear(), now.getMonth(), 1)
      return { startDate: toIso(start), endDate: todayStr }
    }
    case 'year': {
      const start = new Date(now.getFullYear(), 0, 1)
      return { startDate: toIso(start), endDate: todayStr }
    }
    case 'custom':
      return {
        startDate: customStart || null,
        endDate: customEnd || null,
      }
    case 'all':
    default:
      return { startDate: null, endDate: null }
  }
}

export function useDashboard(
  preset: DateRangePreset,
  customStart: string,
  customEnd: string
) {
  const { canViewFinancials } = useAuth()
  const [metrics, setMetrics] = useState<DashboardMetrics | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const range = useMemo(
    () => resolveDateRange(preset, customStart, customEnd),
    [preset, customStart, customEnd]
  )

  const reload = useCallback(async () => {
    setLoading(true)
    setError(null)
    const res = await fetchDashboardMetrics({
      startDate: range.startDate,
      endDate: range.endDate,
      canViewFinancials,
    })
    setMetrics(res.data)
    setError(res.error)
    setLoading(false)
  }, [range.startDate, range.endDate, canViewFinancials])

  useEffect(() => {
    let cancelled = false
    fetchDashboardMetrics({
      startDate: range.startDate,
      endDate: range.endDate,
      canViewFinancials,
    }).then((res) => {
      if (cancelled) return
      setMetrics(res.data)
      setError(res.error)
      setLoading(false)
    })
    return () => {
      cancelled = true
    }
  }, [range.startDate, range.endDate, canViewFinancials])

  return { metrics, loading, error, reload }
}
