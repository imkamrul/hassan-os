import { useState, useEffect, useCallback, useMemo } from 'react'
import type { Project, ProjectInsert, ProjectUpdate } from '../types/project'
import {
  fetchProjects,
  fetchProjectById,
  createProject,
  updateProject,
  deleteProject,
  fetchProjectCount,
} from '../services/projectService'

export function useProjects(filters?: { search?: string; status?: string; customerId?: string }) {
  const [projects, setProjects] = useState<Project[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const stableFilters = useMemo(
    () => ({ search: filters?.search, status: filters?.status, customerId: filters?.customerId }),
    [filters?.search, filters?.status, filters?.customerId],
  )

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    const result = await fetchProjects(stableFilters)
    setProjects(result.data ?? [])
    setError(result.error)
    setLoading(false)
  }, [stableFilters])

  useEffect(() => {
    let cancelled = false
    fetchProjects(stableFilters).then((result) => {
      if (cancelled) return
      setProjects(result.data ?? [])
      setError(result.error)
      setLoading(false)
    })
    return () => {
      cancelled = true
    }
  }, [stableFilters])

  return { projects, loading, error, reload: load }
}

export function useProject(id: string | undefined) {
  const [project, setProject] = useState<Project | null>(null)
  const [loading, setLoading] = useState(Boolean(id))
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!id) return
    let cancelled = false
    fetchProjectById(id).then((result) => {
      if (cancelled) return
      setProject(result.data)
      setError(result.error)
      setLoading(false)
    })
    return () => {
      cancelled = true
    }
  }, [id])

  return { project, loading, error }
}

export function useProjectMutations() {
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const create = async (project: ProjectInsert) => {
    setSaving(true)
    setError(null)
    const result = await createProject(project)
    setSaving(false)
    if (result.error) {
      setError(result.error)
      return null
    }
    return result.data
  }

  const update = async (id: string, updates: ProjectUpdate) => {
    setSaving(true)
    setError(null)
    const result = await updateProject(id, updates)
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
    const result = await deleteProject(id)
    setSaving(false)
    if (result.error) {
      setError(result.error)
      return false
    }
    return true
  }

  return { create, update, remove, saving, error, clearError: () => setError(null) }
}

export function useProjectCount() {
  const [counts, setCounts] = useState<{ total: number; active: number } | null>(null)
  const [loading, setLoading] = useState(true)

  const load = useCallback(async () => {
    setLoading(true)
    const res = await fetchProjectCount()
    setCounts(res.data)
    setLoading(false)
  }, [])

  useEffect(() => {
    let cancelled = false
    fetchProjectCount().then((res) => {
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
