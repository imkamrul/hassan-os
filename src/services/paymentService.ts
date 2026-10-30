import { supabase, isSupabaseConfigured } from '../lib/supabase'
import type { Payment, PaymentInsert, Expense, ExpenseInsert } from '../types/payment'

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

// ----------------------------------------------------------------------------
// Client Payments & Receipts
// ----------------------------------------------------------------------------

export async function fetchPayments(projectId?: string): Promise<ServiceResult<Payment[]>> {
  if (!isSupabaseConfigured || !supabase) return notConfigured([])

  let query = supabase
    .from('payments')
    .select(`
      *,
      project:projects ( id, name, project_code ),
      customer:customers ( id, name, phone )
    `)
    .order('payment_date', { ascending: false })

  if (projectId) {
    query = query.eq('project_id', projectId)
  }

  const { data, error } = await query
  if (error) return { data: null, error: error.message }
  return { data: (data as Payment[]) || [], error: null }
}

export async function createPayment(payload: PaymentInsert): Promise<ServiceResult<Payment>> {
  if (!isSupabaseConfigured || !supabase) return notConfigured()

  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { data: null, error: 'User must be authenticated to record payments.' }

  const { data, error } = await supabase
    .from('payments')
    .insert([{
      ...payload,
      user_id: user.id,
    }])
    .select(`
      *,
      project:projects ( id, name, project_code ),
      customer:customers ( id, name, phone )
    `)
    .single()

  if (error) return { data: null, error: error.message }
  return { data: data as Payment, error: null }
}

export async function deletePayment(id: string): Promise<ServiceResult<boolean>> {
  if (!isSupabaseConfigured || !supabase) return notConfigured(false)

  const { error } = await supabase
    .from('payments')
    .delete()
    .eq('id', id)

  if (error) return { data: false, error: error.message }
  return { data: true, error: null }
}

// ----------------------------------------------------------------------------
// Construction Site Expenses
// ----------------------------------------------------------------------------

export async function fetchExpenses(projectId?: string): Promise<ServiceResult<Expense[]>> {
  if (!isSupabaseConfigured || !supabase) return notConfigured([])

  let query = supabase
    .from('expenses')
    .select(`
      *,
      project:projects ( id, name, project_code ),
      contractor:contractors ( id, name, phone, trade )
    `)
    .order('expense_date', { ascending: false })

  if (projectId) {
    query = query.eq('project_id', projectId)
  }

  const { data, error } = await query
  if (error) return { data: null, error: error.message }
  return { data: (data as Expense[]) || [], error: null }
}

export async function createExpense(payload: ExpenseInsert): Promise<ServiceResult<Expense>> {
  if (!isSupabaseConfigured || !supabase) return notConfigured()

  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { data: null, error: 'User must be authenticated to record expenses.' }

  const { data, error } = await supabase
    .from('expenses')
    .insert([{
      ...payload,
      user_id: user.id,
    }])
    .select(`
      *,
      project:projects ( id, name, project_code ),
      contractor:contractors ( id, name, phone, trade )
    `)
    .single()

  if (error) return { data: null, error: error.message }
  return { data: data as Expense, error: null }
}

export async function deleteExpense(id: string): Promise<ServiceResult<boolean>> {
  if (!isSupabaseConfigured || !supabase) return notConfigured(false)

  const { error } = await supabase
    .from('expenses')
    .delete()
    .eq('id', id)

  if (error) return { data: false, error: error.message }
  return { data: true, error: null }
}

// Helper code generator: REC-YYYYMM-XXXX and EXP-YYYYMM-XXXX
export function generateReceiptNumber(): string {
  const now = new Date()
  const year = now.getFullYear()
  const month = String(now.getMonth() + 1).padStart(2, '0')
  const randomSuffix = Math.floor(1000 + Math.random() * 9000)
  return `REC-${year}${month}-${randomSuffix}`
}

export function generateVoucherNumber(): string {
  const now = new Date()
  const year = now.getFullYear()
  const month = String(now.getMonth() + 1).padStart(2, '0')
  const randomSuffix = Math.floor(1000 + Math.random() * 9000)
  return `EXP-${year}${month}-${randomSuffix}`
}
