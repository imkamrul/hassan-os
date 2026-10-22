import { useState, useEffect, useCallback, useMemo } from 'react'
import type { Lead, LeadInsert, LeadUpdate } from '../types/lead'
import {
  fetchLeads,
  fetchLeadById,
  createLead,
  updateLead,
  deleteLead,
  fetchDashboardStats,
  fetchUpcomingFollowUps,
} from '../services/leadService'
import type { DashboardStats } from '../services/leadService'

// -----------------------------------------------------------
// useLeads — list with search & filter
// -----------------------------------------------------------
export function useLeads(filters?: { search?: string; status?: string }) {
  const [leads, setLeads] = useState<Lead[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  // Memoize filters to stabilize the dependency
  const stableFilters = useMemo(
    () => ({ search: filters?.search, status: filters?.status }),
    [filters?.search, filters?.status],
  )

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    const result = await fetchLeads(stableFilters)
    setLeads(result.data ?? [])
    setError(result.error)
    setLoading(false)
  }, [stableFilters])

  useEffect(() => {
    let cancelled = false
    fetchLeads(stableFilters).then((result) => {
      if (cancelled) return
      setLeads(result.data ?? [])
      setError(result.error)
      setLoading(false)
    })
    return () => { cancelled = true }
  }, [stableFilters])

  return { leads, loading, error, reload: load }
}

// -----------------------------------------------------------
// useLead — single lead by ID
// -----------------------------------------------------------
export function useLead(id: string | undefined) {
  const [lead, setLead] = useState<Lead | null>(null)
  const [loading, setLoading] = useState(Boolean(id))
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!id) return
    let cancelled = false
    fetchLeadById(id).then((result) => {
      if (cancelled) return
      setLead(result.data)
      setError(result.error)
      setLoading(false)
    })
    return () => { cancelled = true }
  }, [id])

  return { lead, loading, error }
}

// -----------------------------------------------------------
// useLeadMutations — create, update, delete
// -----------------------------------------------------------
export function useLeadMutations() {
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const create = async (lead: LeadInsert) => {
    setSaving(true)
    setError(null)
    const result = await createLead(lead)
    setSaving(false)
    if (result.error) { setError(result.error); return null }
    return result.data
  }

  const update = async (id: string, updates: LeadUpdate) => {
    setSaving(true)
    setError(null)
    const result = await updateLead(id, updates)
    setSaving(false)
    if (result.error) { setError(result.error); return null }
    return result.data
  }

  const remove = async (id: string) => {
    setSaving(true)
    setError(null)
    const result = await deleteLead(id)
    setSaving(false)
    if (result.error) { setError(result.error); return false }
    return true
  }

  return { create, update, remove, saving, error, clearError: () => setError(null) }
}

// -----------------------------------------------------------
// useDashboardStats
// -----------------------------------------------------------
export function useDashboardStats() {
  const [stats, setStats] = useState<DashboardStats | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    const result = await fetchDashboardStats()
    setStats(result.data)
    setError(result.error)
    setLoading(false)
  }, [])

  useEffect(() => {
    let cancelled = false
    fetchDashboardStats().then((result) => {
      if (cancelled) return
      setStats(result.data)
      setError(result.error)
      setLoading(false)
    })
    return () => { cancelled = true }
  }, [])

  return { stats, loading, error, reload: load }
}

// -----------------------------------------------------------
// useUpcomingFollowUps
// -----------------------------------------------------------
export function useUpcomingFollowUps() {
  const [followUps, setFollowUps] = useState<Lead[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    const result = await fetchUpcomingFollowUps()
    setFollowUps(result.data ?? [])
    setError(result.error)
    setLoading(false)
  }, [])

  useEffect(() => {
    let cancelled = false
    fetchUpcomingFollowUps().then((result) => {
      if (cancelled) return
      setFollowUps(result.data ?? [])
      setError(result.error)
      setLoading(false)
    })
    return () => { cancelled = true }
  }, [])

  return { followUps, loading, error, reload: load }
}
