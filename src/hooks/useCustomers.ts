import { useState, useEffect, useCallback, useMemo } from 'react'
import type { Customer, CustomerInsert, CustomerUpdate } from '../types/customer'
import {
  fetchCustomers,
  fetchCustomerById,
  createCustomer,
  updateCustomer,
  deleteCustomer,
  convertLeadToCustomer,
  fetchCustomerCount,
} from '../services/customerService'

// -----------------------------------------------------------
// useCustomers — list with search
// -----------------------------------------------------------
export function useCustomers(filters?: { search?: string }) {
  const [customers, setCustomers] = useState<Customer[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const stableFilters = useMemo(() => ({ search: filters?.search }), [filters?.search])

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    const result = await fetchCustomers(stableFilters)
    setCustomers(result.data ?? [])
    setError(result.error)
    setLoading(false)
  }, [stableFilters])

  useEffect(() => {
    let cancelled = false
    fetchCustomers(stableFilters).then((result) => {
      if (cancelled) return
      setCustomers(result.data ?? [])
      setError(result.error)
      setLoading(false)
    })
    return () => {
      cancelled = true
    }
  }, [stableFilters])

  return { customers, loading, error, reload: load }
}

// -----------------------------------------------------------
// useCustomer — single customer
// -----------------------------------------------------------
export function useCustomer(id: string | undefined) {
  const [customer, setCustomer] = useState<Customer | null>(null)
  const [loading, setLoading] = useState(Boolean(id))
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!id) return
    let cancelled = false
    fetchCustomerById(id).then((result) => {
      if (cancelled) return
      setCustomer(result.data)
      setError(result.error)
      setLoading(false)
    })
    return () => {
      cancelled = true
    }
  }, [id])

  return { customer, loading, error }
}

// -----------------------------------------------------------
// useCustomerMutations
// -----------------------------------------------------------
export function useCustomerMutations() {
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const create = async (customer: CustomerInsert) => {
    setSaving(true)
    setError(null)
    const result = await createCustomer(customer)
    setSaving(false)
    if (result.error) {
      setError(result.error)
      return null
    }
    return result.data
  }

  const update = async (id: string, updates: CustomerUpdate) => {
    setSaving(true)
    setError(null)
    const result = await updateCustomer(id, updates)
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
    const result = await deleteCustomer(id)
    setSaving(false)
    if (result.error) {
      setError(result.error)
      return false
    }
    return true
  }

  const convertLead = async (lead: {
    id: string
    name: string
    phone: string
    email: string | null
    address: string | null
    notes: string | null
  }) => {
    setSaving(true)
    setError(null)
    const result = await convertLeadToCustomer(lead)
    setSaving(false)
    if (result.error) {
      setError(result.error)
      return null
    }
    return result.data
  }

  return { create, update, remove, convertLead, saving, error, clearError: () => setError(null) }
}

// -----------------------------------------------------------
// useCustomerCount
// -----------------------------------------------------------
export function useCustomerCount() {
  const [count, setCount] = useState<number | null>(null)
  const [loading, setLoading] = useState(true)

  const load = useCallback(async () => {
    setLoading(true)
    const res = await fetchCustomerCount()
    setCount(res.data)
    setLoading(false)
  }, [])

  useEffect(() => {
    let cancelled = false
    fetchCustomerCount().then((res) => {
      if (cancelled) return
      setCount(res.data)
      setLoading(false)
    })
    return () => {
      cancelled = true
    }
  }, [])

  return { count, loading, reload: load }
}
