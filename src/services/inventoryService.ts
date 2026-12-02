import { supabase, isSupabaseConfigured } from '../lib/supabase'
import { sanitizeServiceError } from '../lib/postgrest'
import type {
  MaterialInsert,
  MaterialItem,
  MaterialTransaction,
  MaterialTxType,
} from '../types/inventory'

export interface ServiceResult<T> {
  data: T | null
  error: string | null
}

function notConfigured<T>(fallback: T | null = null): ServiceResult<T> {
  return {
    data: fallback,
    error: 'Supabase is not configured. Add credentials to .env and restart.',
  }
}

function isMissingPhase4Table(err: { code?: string } | null): boolean {
  return Boolean(err && (err.code === '42P01' || err.code === 'PGRST205'))
}

export async function fetchMaterials(): Promise<ServiceResult<MaterialItem[]>> {
  if (!isSupabaseConfigured || !supabase) return notConfigured([])

  const { data, error } = await supabase
    .from('materials')
    .select(`
      *,
      supplier:contractors ( id, name, phone )
    `)
    .order('name', { ascending: true })

  if (error) {
    if (isMissingPhase4Table(error)) {
      return { data: [], error: 'Inventory module requires Migration 020 in Supabase SQL Editor.' }
    }
    return { data: null, error: sanitizeServiceError(error, 'load materials', 'InventoryService') }
  }
  return { data: (data as MaterialItem[]) || [], error: null }
}

export async function createMaterial(payload: MaterialInsert): Promise<ServiceResult<MaterialItem>> {
  if (!isSupabaseConfigured || !supabase) return notConfigured()

  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { data: null, error: 'You must be signed in.' }

  const { data, error } = await supabase
    .from('materials')
    .insert({ ...payload, user_id: user.id })
    .select(`
      *,
      supplier:contractors ( id, name, phone )
    `)
    .single()

  if (error) {
    return { data: null, error: sanitizeServiceError(error, 'create material item', 'InventoryService') }
  }
  return { data: data as MaterialItem, error: null }
}

export async function deleteMaterial(id: string): Promise<ServiceResult<boolean>> {
  if (!isSupabaseConfigured || !supabase) return notConfigured(false)

  const { error } = await supabase.from('materials').delete().eq('id', id)
  if (error) {
    return { data: false, error: sanitizeServiceError(error, 'delete material', 'InventoryService') }
  }
  return { data: true, error: null }
}

export async function fetchMaterialTransactions(
  projectId?: string
): Promise<ServiceResult<MaterialTransaction[]>> {
  if (!isSupabaseConfigured || !supabase) return notConfigured([])

  let q = supabase
    .from('material_transactions')
    .select(`
      *,
      material:materials ( id, sku, name, unit ),
      project:projects ( id, name, project_code )
    `)
    .order('tx_date', { ascending: false })
    .order('created_at', { ascending: false })

  if (projectId) {
    q = q.eq('project_id', projectId)
  }

  const { data, error } = await q
  if (error) {
    if (isMissingPhase4Table(error)) {
      return { data: [], error: null }
    }
    return {
      data: null,
      error: sanitizeServiceError(error, 'load material transactions', 'InventoryService'),
    }
  }
  return { data: (data as MaterialTransaction[]) || [], error: null }
}

export async function recordMaterialMovement(params: {
  materialId: string
  txType: MaterialTxType
  quantity: number
  projectId?: string | null
  unitCost?: number | null
  txDate?: string
  referenceNo?: string
  notes?: string
}): Promise<ServiceResult<MaterialTransaction>> {
  if (!isSupabaseConfigured || !supabase) return notConfigured()

  const { data, error } = await supabase.rpc('record_material_transaction', {
    p_material_id: params.materialId,
    p_tx_type: params.txType,
    p_quantity: params.quantity,
    p_project_id: params.projectId || null,
    p_unit_cost: params.unitCost ?? null,
    p_tx_date: params.txDate || new Date().toISOString().split('T')[0],
    p_reference_no: params.referenceNo || null,
    p_notes: params.notes || null,
  })

  if (error) {
    return {
      data: null,
      error: sanitizeServiceError(error, 'record material movement', 'InventoryService'),
    }
  }
  return { data: data as MaterialTransaction, error: null }
}
