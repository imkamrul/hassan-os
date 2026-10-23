import { useState, useEffect, useCallback, useMemo } from 'react'
import type { FollowUp, FollowUpInsert, FollowUpUpdate } from '../types/followUp'
import {
  fetchFollowUps,
  createFollowUp,
  updateFollowUp,
  deleteFollowUp,
  fetchFollowUpCounts,
} from '../services/followUpService'

export function useFollowUps(filters?: {
  tab?: 'all' | 'dueToday' | 'overdue' | 'upcoming' | 'completed' | 'cancelled'
  search?: string
}) {
  const [followUps, setFollowUps] = useState<FollowUp[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const stableFilters = useMemo(
    () => ({ tab: filters?.tab, search: filters?.search }),
    [filters?.tab, filters?.search],
  )

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    const result = await fetchFollowUps(stableFilters)
    setFollowUps(result.data ?? [])
    setError(result.error)
    setLoading(false)
  }, [stableFilters])

  useEffect(() => {
    let cancelled = false
    fetchFollowUps(stableFilters).then((result) => {
      if (cancelled) return
      setFollowUps(result.data ?? [])
      setError(result.error)
      setLoading(false)
    })
    return () => {
      cancelled = true
    }
  }, [stableFilters])

  return { followUps, loading, error, reload: load }
}

export function useFollowUpMutations() {
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const create = async (followUp: FollowUpInsert) => {
    setSaving(true)
    setError(null)
    const result = await createFollowUp(followUp)
    setSaving(false)
    if (result.error) {
      setError(result.error)
      return null
    }
    return result.data
  }

  const update = async (id: string, updates: FollowUpUpdate) => {
    setSaving(true)
    setError(null)
    const result = await updateFollowUp(id, updates)
    setSaving(false)
    if (result.error) {
      setError(result.error)
      return null
    }
    return result.data
  }

  const remove = async (id: string) => {
    setSaving(true)
    setError(null)
    const result = await deleteFollowUp(id)
    setSaving(false)
    if (result.error) {
      setError(result.error)
      return false
    }
    return true
  }

  return { create, update, remove, saving, error, clearError: () => setError(null) }
}

export function useFollowUpCounts() {
  const [counts, setCounts] = useState<{ totalPending: number; dueToday: number; overdue: number } | null>(null)
  const [loading, setLoading] = useState(true)

  const load = useCallback(async () => {
    setLoading(true)
    const res = await fetchFollowUpCounts()
    setCounts(res.data)
    setLoading(false)
  }, [])

  useEffect(() => {
    let cancelled = false
    fetchFollowUpCounts().then((res) => {
      if (cancelled) return
      setCounts(res.data)
      setLoading(false)
    })
    return () => {
      cancelled = true
    }
  }, [])

  return { counts, loading, reload: load }
}
