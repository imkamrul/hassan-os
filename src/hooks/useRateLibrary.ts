import { useState, useEffect, useCallback } from 'react'
import { fetchRateLibrary } from '../services/rateLibraryService'
import type { RateLibraryItem } from '../types/rateLibrary'

export function useRateLibrary(activeOnly = true) {
  const [rates, setRates] = useState<RateLibraryItem[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const reload = useCallback(async () => {
    setLoading(true)
    const res = await fetchRateLibrary(activeOnly)
    if (res.data) setRates(res.data)
    setError(res.error)
    setLoading(false)
  }, [activeOnly])

  useEffect(() => {
    let cancelled = false
    fetchRateLibrary(activeOnly).then((res) => {
      if (cancelled) return
      if (res.data) setRates(res.data)
      setError(res.error)
      setLoading(false)
    })
    return () => {
      cancelled = true
    }
  }, [activeOnly])

  return { rates, loading, error, reload }
}
