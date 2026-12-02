import { useState, useEffect, useCallback } from 'react'
import {
  fetchMaterials,
  fetchMaterialTransactions,
} from '../services/inventoryService'
import type { MaterialItem, MaterialTransaction } from '../types/inventory'

export function useInventory(projectId?: string) {
  const [materials, setMaterials] = useState<MaterialItem[]>([])
  const [transactions, setTransactions] = useState<MaterialTransaction[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const reload = useCallback(async () => {
    setLoading(true)
    const [mRes, txRes] = await Promise.all([
      fetchMaterials(),
      fetchMaterialTransactions(projectId),
    ])
    if (mRes.data) setMaterials(mRes.data)
    if (txRes.data) setTransactions(txRes.data)
    setError(mRes.error || txRes.error)
    setLoading(false)
  }, [projectId])

  useEffect(() => {
    let cancelled = false
    Promise.all([
      fetchMaterials(),
      fetchMaterialTransactions(projectId),
    ]).then(([mRes, txRes]) => {
      if (cancelled) return
      if (mRes.data) setMaterials(mRes.data)
      if (txRes.data) setTransactions(txRes.data)
      setError(mRes.error || txRes.error)
      setLoading(false)
    })
    return () => {
      cancelled = true
    }
  }, [projectId])

  const lowStockItems = materials.filter(
    (m) => m.is_active && Number(m.current_stock) <= Number(m.reorder_level)
  )

  return {
    materials,
    transactions,
    lowStockItems,
    loading,
    error,
    reload,
  }
}
