import { useState, useEffect, useCallback, useMemo } from 'react'
import {
  fetchPayments,
  fetchExpenses,
  fetchInvoices,
  fetchAdvanceAllocations,
} from '../services/paymentService'
import type {
  AdvanceAllocation,
  Expense,
  Invoice,
  Payment,
} from '../types/payment'

export function useFinanceData(projectId?: string, enabled = true) {
  const [payments, setPayments] = useState<Payment[]>([])
  const [expenses, setExpenses] = useState<Expense[]>([])
  const [invoices, setInvoices] = useState<Invoice[]>([])
  const [allocations, setAllocations] = useState<AdvanceAllocation[]>([])
  const [loading, setLoading] = useState(enabled)
  const [error, setError] = useState<string | null>(null)
  const [migrationNotice, setMigrationNotice] = useState<string | null>(null)

  const loadAll = useCallback(async () => {
    if (!enabled) {
      setLoading(false)
      return
    }
    setLoading(true)
    setError(null)
    const [pRes, eRes, invRes, allocRes] = await Promise.all([
      fetchPayments(projectId),
      fetchExpenses(projectId),
      fetchInvoices(projectId),
      fetchAdvanceAllocations(projectId),
    ])

    if (pRes.data) setPayments(pRes.data)
    if (eRes.data) setExpenses(eRes.data)
    if (invRes.data) setInvoices(invRes.data)
    if (allocRes.data) setAllocations(allocRes.data)

    if (invRes.error && invRes.error.includes('Migration 019')) {
      setMigrationNotice(invRes.error)
      setError(pRes.error || eRes.error || allocRes.error)
    } else {
      setMigrationNotice(null)
      setError(pRes.error || eRes.error || invRes.error || allocRes.error)
    }

    setLoading(false)
  }, [projectId, enabled])

  useEffect(() => {
    if (!enabled) return
    let cancelled = false
    Promise.all([
      fetchPayments(projectId),
      fetchExpenses(projectId),
      fetchInvoices(projectId),
      fetchAdvanceAllocations(projectId),
    ]).then(([pRes, eRes, invRes, allocRes]) => {
      if (cancelled) return
      if (pRes.data) setPayments(pRes.data)
      if (eRes.data) setExpenses(eRes.data)
      if (invRes.data) setInvoices(invRes.data)
      if (allocRes.data) setAllocations(allocRes.data)

      if (invRes.error && invRes.error.includes('Migration 019')) {
        setMigrationNotice(invRes.error)
        setError(pRes.error || eRes.error || allocRes.error)
      } else {
        setMigrationNotice(null)
        setError(pRes.error || eRes.error || invRes.error || allocRes.error)
      }
      setLoading(false)
    })
    return () => {
      cancelled = true
    }
  }, [projectId, enabled])

  const enrichedPayments = useMemo(() => {
    if (invoices.length === 0) return payments
    const invMap = new Map(invoices.map((inv) => [inv.id, inv]))
    return payments.map((p) => {
      const linked = p.invoice_id ? invMap.get(p.invoice_id) : undefined
      return linked
        ? {
            ...p,
            invoice: {
              id: linked.id,
              invoice_number: linked.invoice_number,
              grand_total: linked.grand_total,
            },
          }
        : p
    })
  }, [payments, invoices])

  return {
    payments: enrichedPayments,
    expenses,
    invoices,
    allocations,
    loading: enabled ? loading : false,
    error,
    migrationNotice,
    reload: loadAll,
  }
}
