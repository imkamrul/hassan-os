import { useState, useEffect, useCallback, useMemo } from 'react'
import type {
  Contractor,
  ContractorInsert,
  ContractorUpdate,
  ProjectContractor,
  ProjectContractorInsert,
  ProjectContractorUpdate,
} from '../types/contractor'
import {
  fetchContractors,
  fetchContractorById,
  createContractor,
  updateContractor,
  deleteContractor,
  fetchContractorCount,
  fetchProjectAssignments,
  fetchContractorAssignments,
  assignContractorToProject,
  updateProjectAssignment,
  removeProjectAssignment,
} from '../services/contractorService'

export function useContractors(filters?: { search?: string; trade?: string; district?: string; isActive?: boolean }) {
  const [contractors, setContractors] = useState<Contractor[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const stableFilters = useMemo(
    () => ({ search: filters?.search, trade: filters?.trade, district: filters?.district, isActive: filters?.isActive }),
    [filters?.search, filters?.trade, filters?.district, filters?.isActive],
  )

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    const result = await fetchContractors(stableFilters)
    setContractors(result.data ?? [])
    setError(result.error)
    setLoading(false)
  }, [stableFilters])

  useEffect(() => {
    let cancelled = false
    fetchContractors(stableFilters).then((result) => {
      if (cancelled) return
      setContractors(result.data ?? [])
      setError(result.error)
      setLoading(false)
    })
    return () => {
      cancelled = true
    }
  }, [stableFilters])

  return { contractors, loading, error, reload: load }
}

export function useContractor(id: string | undefined) {
  const [contractor, setContractor] = useState<Contractor | null>(null)
  const [loading, setLoading] = useState(Boolean(id))
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!id) return
    let cancelled = false
    fetchContractorById(id).then((result) => {
      if (cancelled) return
      setContractor(result.data)
      setError(result.error)
      setLoading(false)
    })
    return () => {
      cancelled = true
    }
  }, [id])

  return { contractor, loading, error }
}

export function useContractorMutations() {
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const create = async (contractor: ContractorInsert) => {
    setSaving(true)
    setError(null)
    const result = await createContractor(contractor)
    setSaving(false)
    if (result.error) {
      setError(result.error)
      return null
    }
    return result.data
  }

  const update = async (id: string, updates: ContractorUpdate) => {
    setSaving(true)
    setError(null)
    const result = await updateContractor(id, updates)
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
    const result = await deleteContractor(id)
    setSaving(false)
    if (result.error) {
      setError(result.error)
      return false
    }
    return true
  }

  return { create, update, remove, saving, error, clearError: () => setError(null) }
}

export function useProjectAssignments(projectId: string | undefined) {
  const [assignments, setAssignments] = useState<ProjectContractor[]>([])
  const [loading, setLoading] = useState(Boolean(projectId))
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(async () => {
    if (!projectId) return
    setLoading(true)
    const res = await fetchProjectAssignments(projectId)
    setAssignments(res.data ?? [])
    setError(res.error)
    setLoading(false)
  }, [projectId])

  useEffect(() => {
    if (!projectId) return
    let cancelled = false
    fetchProjectAssignments(projectId).then((res) => {
      if (cancelled) return
      setAssignments(res.data ?? [])
      setError(res.error)
      setLoading(false)
    })
    return () => {
      cancelled = true
    }
  }, [projectId])

  return { assignments, loading, error, reload: load }
}

export function useContractorAssignments(contractorId: string | undefined) {
  const [assignments, setAssignments] = useState<ProjectContractor[]>([])
  const [loading, setLoading] = useState(Boolean(contractorId))
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(async () => {
    if (!contractorId) return
    setLoading(true)
    const res = await fetchContractorAssignments(contractorId)
    setAssignments(res.data ?? [])
    setError(res.error)
    setLoading(false)
  }, [contractorId])

  useEffect(() => {
    if (!contractorId) return
    let cancelled = false
    fetchContractorAssignments(contractorId).then((res) => {
      if (cancelled) return
      setAssignments(res.data ?? [])
      setError(res.error)
      setLoading(false)
    })
    return () => {
      cancelled = true
    }
  }, [contractorId])

  return { assignments, loading, error, reload: load }
}

export function useAssignmentMutations() {
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const assign = async (data: ProjectContractorInsert) => {
    setSaving(true)
    setError(null)
    const res = await assignContractorToProject(data)
    setSaving(false)
    if (res.error) {
      setError(res.error)
      return null
    }
    return res.data
  }

  const update = async (id: string, updates: ProjectContractorUpdate) => {
    setSaving(true)
    setError(null)
    const res = await updateProjectAssignment(id, updates)
    setSaving(false)
    if (res.error) {
      setError(res.error)
      return null
    }
    return res.data
  }

  const remove = async (id: string) => {
    setSaving(true)
    setError(null)
    const res = await removeProjectAssignment(id)
    setSaving(false)
    if (res.error) {
      setError(res.error)
      return false
    }
    return true
  }

  return { assign, update, remove, saving, error, clearError: () => setError(null) }
}

export function useContractorCount() {
  const [count, setCount] = useState<number | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let cancelled = false
    fetchContractorCount().then((res) => {
      if (cancelled) return
      setCount(res.data)
      setLoading(false)
    })
    return () => {
      cancelled = true
    }
  }, [])

  return { count, loading }
}
