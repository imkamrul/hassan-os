import { supabase, isSupabaseConfigured } from '../lib/supabase'
import type {
  Payment,
  PaymentInsert,
  Expense,
  ExpenseInsert,
  Invoice,
  InvoiceInsert,
  InvoiceItemInsert,
  InvoiceStatus,
  AdvanceAllocation,
} from '../types/payment'
import { sanitizeServiceError } from '../lib/postgrest'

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

function isMissingPhase3Relation(err: { code?: string; message?: string } | null): boolean {
  if (!err) return false
  return err.code === '42P01' || err.code === 'PGRST205' || err.code === 'PGRST200'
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
  if (error) return { data: null, error: sanitizeServiceError(error, 'load payments', 'PaymentService') }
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

  if (error) return { data: null, error: sanitizeServiceError(error, 'record payment', 'PaymentService') }
  return { data: data as Payment, error: null }
}

export async function deletePayment(id: string): Promise<ServiceResult<boolean>> {
  if (!isSupabaseConfigured || !supabase) return notConfigured(false)

  const { error } = await supabase
    .from('payments')
    .delete()
    .eq('id', id)

  if (error) return { data: false, error: sanitizeServiceError(error, 'delete payment', 'PaymentService') }
  return { data: true, error: null }
}

// ----------------------------------------------------------------------------
// GST Invoices & Advance-to-Invoice Allocations
// ----------------------------------------------------------------------------

export async function fetchInvoices(projectId?: string): Promise<ServiceResult<Invoice[]>> {
  if (!isSupabaseConfigured || !supabase) return notConfigured([])

  let query = supabase
    .from('invoices')
    .select(`
      *,
      project:projects ( id, name, project_code, site_address ),
      customer:customers ( id, name, phone, address ),
      items:invoice_items ( * )
    `)
    .order('issue_date', { ascending: false })

  if (projectId) {
    query = query.eq('project_id', projectId)
  }

  const { data, error } = await query
  if (error) {
    if (isMissingPhase3Relation(error)) {
      return {
        data: [],
        error: 'Finance Phase 3 tables not yet migrated. Run Migration 019 in Supabase SQL Editor.',
      }
    }
    return { data: null, error: sanitizeServiceError(error, 'load invoices', 'PaymentService') }
  }
  return { data: (data as Invoice[]) || [], error: null }
}

export async function createInvoice(
  payload: InvoiceInsert,
  items: InvoiceItemInsert[]
): Promise<ServiceResult<Invoice>> {
  if (!isSupabaseConfigured || !supabase) return notConfigured()

  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { data: null, error: 'User must be authenticated to issue invoices.' }

  if (items.length === 0) {
    return { data: null, error: 'An invoice must have at least one line item.' }
  }

  const { data: invoiceRow, error: invError } = await supabase
    .from('invoices')
    .insert([{ ...payload, user_id: user.id }])
    .select()
    .single()

  if (invError || !invoiceRow) {
    return {
      data: null,
      error: sanitizeServiceError(invError, 'create invoice', 'PaymentService'),
    }
  }

  const itemRows = items.map((item, idx) => ({
    ...item,
    invoice_id: invoiceRow.id,
    user_id: user.id,
    sort_order: item.sort_order ?? idx,
  }))

  const { error: itemsError } = await supabase
    .from('invoice_items')
    .insert(itemRows)

  if (itemsError) {
    await supabase.from('invoices').delete().eq('id', invoiceRow.id)
    return {
      data: null,
      error: sanitizeServiceError(itemsError, 'save invoice line items', 'PaymentService'),
    }
  }

  const { data: fullInvoice, error: refetchErr } = await supabase
    .from('invoices')
    .select(`
      *,
      project:projects ( id, name, project_code, site_address ),
      customer:customers ( id, name, phone, address ),
      items:invoice_items ( * )
    `)
    .eq('id', invoiceRow.id)
    .single()

  if (refetchErr) {
    return { data: invoiceRow as Invoice, error: null }
  }
  return { data: fullInvoice as Invoice, error: null }
}

export async function updateInvoiceStatus(
  id: string,
  status: InvoiceStatus
): Promise<ServiceResult<Invoice>> {
  if (!isSupabaseConfigured || !supabase) return notConfigured()

  const { data, error } = await supabase
    .from('invoices')
    .update({ status })
    .eq('id', id)
    .select()
    .single()

  if (error) {
    return { data: null, error: sanitizeServiceError(error, 'update invoice status', 'PaymentService') }
  }
  return { data: data as Invoice, error: null }
}

export async function deleteInvoice(id: string): Promise<ServiceResult<boolean>> {
  if (!isSupabaseConfigured || !supabase) return notConfigured(false)

  const { error } = await supabase.from('invoices').delete().eq('id', id)
  if (error) {
    return { data: false, error: sanitizeServiceError(error, 'delete invoice', 'PaymentService') }
  }
  return { data: true, error: null }
}

export async function fetchAdvanceAllocations(
  projectId?: string
): Promise<ServiceResult<AdvanceAllocation[]>> {
  if (!isSupabaseConfigured || !supabase) return notConfigured([])

  let query = supabase
    .from('advance_allocations')
    .select('*')
    .order('allocated_date', { ascending: false })

  if (projectId) {
    query = query.eq('project_id', projectId)
  }

  const { data, error } = await query
  if (error) {
    if (isMissingPhase3Relation(error)) {
      return { data: [], error: null }
    }
    return { data: null, error: sanitizeServiceError(error, 'load advance allocations', 'PaymentService') }
  }
  return { data: (data as AdvanceAllocation[]) || [], error: null }
}

export async function applyAdvanceToInvoice(params: {
  paymentId: string
  invoiceId: string
  amount: number
  notes?: string
}): Promise<ServiceResult<boolean>> {
  if (!isSupabaseConfigured || !supabase) return notConfigured(false)

  const { error } = await supabase.rpc('apply_advance_to_invoice', {
    p_payment_id: params.paymentId,
    p_invoice_id: params.invoiceId,
    p_amount: params.amount,
    p_notes: params.notes || null,
  })

  if (error) {
    return {
      data: false,
      error: sanitizeServiceError(error, 'apply client advance to invoice', 'PaymentService'),
    }
  }
  return { data: true, error: null }
}

// ----------------------------------------------------------------------------
// Construction Site Expenses & Bill Attachments
// ----------------------------------------------------------------------------

const ALLOWED_BILL_TYPES = new Set([
  'application/pdf',
  'image/jpeg',
  'image/png',
  'image/webp',
])
const MAX_BILL_BYTES = 5 * 1024 * 1024

export async function uploadExpenseBill(
  projectId: string,
  file: File
): Promise<ServiceResult<{ path: string; fileName: string }>> {
  if (!isSupabaseConfigured || !supabase) return notConfigured()

  if (!ALLOWED_BILL_TYPES.has(file.type)) {
    return {
      data: null,
      error: 'Unsupported file type. Upload a PDF, JPG, PNG, or WEBP bill attachment.',
    }
  }
  if (file.size > MAX_BILL_BYTES) {
    return {
      data: null,
      error: 'Bill attachment exceeds 5 MB maximum size limit.',
    }
  }

  const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_')
  const storagePath = `${projectId}/${Date.now()}_${safeName}`

  const { error } = await supabase.storage
    .from('expense-bills')
    .upload(storagePath, file, { contentType: file.type, upsert: false })

  if (error) {
    return {
      data: null,
      error: sanitizeServiceError(error, 'upload expense bill attachment', 'PaymentService'),
    }
  }

  return {
    data: { path: storagePath, fileName: file.name },
    error: null,
  }
}

export async function getExpenseBillSignedUrl(
  storagePath: string
): Promise<ServiceResult<string>> {
  if (!isSupabaseConfigured || !supabase) return notConfigured()

  const { data, error } = await supabase.storage
    .from('expense-bills')
    .createSignedUrl(storagePath, 300)

  if (error || !data?.signedUrl) {
    return {
      data: null,
      error: sanitizeServiceError(error, 'open expense bill attachment', 'PaymentService'),
    }
  }
  return { data: data.signedUrl, error: null }
}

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
  if (error) return { data: null, error: sanitizeServiceError(error, 'load expenses', 'PaymentService') }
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

  if (error) return { data: null, error: sanitizeServiceError(error, 'record expense', 'PaymentService') }
  return { data: data as Expense, error: null }
}

export async function deleteExpense(
  id: string,
  billStoragePath?: string | null
): Promise<ServiceResult<boolean>> {
  if (!isSupabaseConfigured || !supabase) return notConfigured(false)

  const { error } = await supabase
    .from('expenses')
    .delete()
    .eq('id', id)

  if (error) return { data: false, error: sanitizeServiceError(error, 'delete expense', 'PaymentService') }

  if (billStoragePath) {
    await supabase.storage.from('expense-bills').remove([billStoragePath])
  }

  return { data: true, error: null }
}

// Helper code generators: REC-YYYYMM-XXXX, EXP-YYYYMM-XXXX, INV-HC-YYYYMM-XXX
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

export function generateInvoiceNumber(): string {
  const now = new Date()
  const year = now.getFullYear()
  const month = String(now.getMonth() + 1).padStart(2, '0')
  const randomSuffix = Math.floor(100 + Math.random() * 900)
  return `INV-HC-${year}${month}-${randomSuffix}`
}
