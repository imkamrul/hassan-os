import { useState, useEffect, useCallback } from 'react'
import { fetchDailySiteReports } from '../services/siteReportService'
import type { DailySiteReport } from '../types/siteReport'

export function useSiteReports(projectId?: string) {
  const [reports, setReports] = useState<DailySiteReport[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const reload = useCallback(async () => {
    setLoading(true)
    const res = await fetchDailySiteReports(projectId)
    if (res.data) setReports(res.data)
    setError(res.error)
    setLoading(false)
  }, [projectId])

  useEffect(() => {
    let cancelled = false
    fetchDailySiteReports(projectId).then((res) => {
      if (cancelled) return
      if (res.data) setReports(res.data)
      setError(res.error)
      setLoading(false)
    })
    return () => {
      cancelled = true
    }
  }, [projectId])

  return { reports, loading, error, reload }
}
