import { useState, useEffect, useCallback, useMemo } from 'react'
import type { Quotation, QuotationInsert, QuotationUpdate, QuotationItemInsert } from '../types/quotation'
import {
  fetchQuotations,
  fetchQuotationById,
  createQuotation,
  updateQuotation,
  deleteQuotation,
} from '../services/quotationService'

export function useQuotations(filters?: { search?: string; status?: string; customerId?: string; projectId?: string }) {
  const [quotations, setQuotations] = useState<Quotation[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const stableFilters = useMemo(
    () => ({
      search: filters?.search,
      status: filters?.status,
      customerId: filters?.customerId,
      projectId: filters?.projectId,
    }),
    [filters?.search, filters?.status, filters?.customerId, filters?.projectId],
  )

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    const result = await fetchQuotations(stableFilters)
    setQuotations(result.data ?? [])
    setError(result.error)
    setLoading(false)
  }, [stableFilters])

  useEffect(() => {
    let cancelled = false
    fetchQuotations(stableFilters).then((result) => {
      if (cancelled) return
      setQuotations(result.data ?? [])
      setError(result.error)
      setLoading(false)
    })
    return () => {
      cancelled = true
    }
  }, [stableFilters])

  return { quotations, loading, error, reload: load }
}

export function useQuotation(id: string | undefined) {
  const [quotation, setQuotation] = useState<Quotation | null>(null)
  const [loading, setLoading] = useState(Boolean(id))
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(async () => {
    if (!id) return
    setLoading(true)
    const result = await fetchQuotationById(id)
    setQuotation(result.data)
    setError(result.error)
    setLoading(false)
  }, [id])

  useEffect(() => {
    if (!id) return
    let cancelled = false
    fetchQuotationById(id).then((result) => {
      if (cancelled) return
      setQuotation(result.data)
      setError(result.error)
      setLoading(false)
    })
    return () => {
      cancelled = true
    }
  }, [id])

  return { quotation, loading, error, reload: load }
}

export function useQuotationMutations() {
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const create = async (quotation: QuotationInsert, items: QuotationItemInsert[] = []) => {
    setSaving(true)
    setError(null)
    const result = await createQuotation(quotation, items)
    setSaving(false)
    if (result.error) {
      setError(result.error)
      return null
    }
    return result.data
  }

  const update = async (id: string, updates: QuotationUpdate, items?: QuotationItemInsert[]) => {
    setSaving(true)
    setError(null)
    const result = await updateQuotation(id, updates, items)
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
    const result = await deleteQuotation(id)
    setSaving(false)
    if (result.error) {
      setError(result.error)
      return false
    }
    return true
  }

  return {
    create,
    update,
    remove,
    saving,
    error,
    clearError: () => setError(null),
  }
}
