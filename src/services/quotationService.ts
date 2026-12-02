import { supabase, isSupabaseConfigured } from '../lib/supabase'
import type { Quotation, QuotationInsert, QuotationUpdate, QuotationItem, QuotationItemInsert } from '../types/quotation'
import type { PostgrestError } from '@supabase/supabase-js'
import { escapePostgrestSearch } from '../lib/postgrest'

export interface ServiceResult<T> {
  data: T | null
  error: string | null
}

function notConfigured<T>(fallback: T | null = null): ServiceResult<T> {
  return {
    data: fallback,
    error: 'Supabase is not configured. Add credentials to .env file and restart.',
  }
}

function sanitizeQuotationError(error: PostgrestError | { code?: string; message?: string } | null, action: string): string {
  if (!error) return 'An unexpected error occurred.'

  if (import.meta.env.DEV) {
    console.warn(`[QuotationService Diagnostic] Action: ${action}`, {
      code: error.code,
      message: error.message,
    })
  }

  switch (error.code) {
    case '23505':
      return 'A quotation with this number already exists. Please choose a different number.'
    case '23514':
      return 'Invalid quotation data. Check that dates and numbers are non-negative.'
    case '23503':
      return 'The linked customer or project was not found.'
    case '42501':
      return 'Permission denied: unauthorized operation.'
    default:
      return `Unable to ${action}. Please check your connection and try again.`
  }
}

export async function fetchQuotations(filters?: {
  search?: string
  status?: string
  customerId?: string
  projectId?: string
}): Promise<ServiceResult<Quotation[]>> {
  if (!isSupabaseConfigured || !supabase) return notConfigured<Quotation[]>([])

  let query = supabase
    .from('quotations')
    .select(`
      *,
      customer:customers(id, name, phone, email, address),
      project:projects(id, name, project_code, site_address)
    `)
    .order('created_at', { ascending: false })

  if (filters?.status && filters.status !== 'all') {
    query = query.eq('status', filters.status)
  }
  if (filters?.customerId) {
    query = query.eq('customer_id', filters.customerId)
  }
  if (filters?.projectId) {
    query = query.eq('project_id', filters.projectId)
  }
  if (filters?.search && filters.search.trim()) {
    const clean = escapePostgrestSearch(filters.search)
    if (clean) {
      const term = `%${clean}%`
      query = query.or(`title.ilike.${term},quotation_number.ilike.${term}`)
    }
  }

  const { data, error } = await query

  if (error) {
    return { data: null, error: sanitizeQuotationError(error, 'fetch quotations') }
  }
  return { data: (data as unknown as Quotation[]) ?? [], error: null }
}

export async function fetchQuotationById(id: string): Promise<ServiceResult<Quotation>> {
  if (!isSupabaseConfigured || !supabase) return notConfigured()

  const { data, error } = await supabase
    .from('quotations')
    .select(`
      *,
      customer:customers(id, name, phone, email, address),
      project:projects(id, name, project_code, site_address),
      items:quotation_items(*)
    `)
    .eq('id', id)
    .single()

  if (error) {
    return { data: null, error: sanitizeQuotationError(error, 'fetch quotation details') }
  }

  // Sort items by item_order
  if (data && Array.isArray((data as any).items)) {
    (data as any).items.sort((a: QuotationItem, b: QuotationItem) => a.item_order - b.item_order)
  }

  return { data: data as unknown as Quotation, error: null }
}

export async function createQuotation(
  quotation: QuotationInsert,
  items: QuotationItemInsert[] = [],
): Promise<ServiceResult<Quotation>> {
  if (!isSupabaseConfigured || !supabase) return notConfigured()

  const { data: { user } } = await supabase.auth.getUser()
  if (!user) {
    return { data: null, error: 'You must be signed in to create a quotation.' }
  }

  // Calculate totals
  const subtotal = items.reduce((sum, item) => sum + (item.quantity * item.unit_price), 0)
  const discount = Number(quotation.discount_amount) || 0
  const taxable = Math.max(0, subtotal - discount)
  const taxRate = Number(quotation.tax_rate) || 0
  const taxAmount = (taxable * taxRate) / 100
  const grandTotal = taxable + taxAmount

  const quotationPayload = {
    ...quotation,
    user_id: user.id,
    subtotal,
    discount_amount: discount,
    tax_rate: taxRate,
    tax_amount: taxAmount,
    grand_total: grandTotal,
  }

  const { data: quoteData, error: quoteError } = await supabase
    .from('quotations')
    .insert([quotationPayload])
    .select()
    .single()

  if (quoteError) {
    return { data: null, error: sanitizeQuotationError(quoteError, 'create quotation') }
  }

  // Insert items if provided
  if (items.length > 0) {
    const itemsPayload = items.map((item, idx) => ({
      user_id: user.id,
      quotation_id: quoteData.id,
      item_order: idx + 1,
      category: item.category || 'General',
      description: item.description,
      quantity: item.quantity,
      unit: item.unit,
      unit_price: item.unit_price,
      amount: item.quantity * item.unit_price,
    }))

    const { error: itemsError } = await supabase
      .from('quotation_items')
      .insert(itemsPayload)

    if (itemsError) {
      if (import.meta.env.DEV) {
        console.warn('[createQuotation] Line items failed to insert:', itemsError)
      }
    }
  }

  return fetchQuotationById(quoteData.id)
}

export async function updateQuotation(
  id: string,
  updates: QuotationUpdate,
  items?: QuotationItemInsert[],
): Promise<ServiceResult<Quotation>> {
  if (!isSupabaseConfigured || !supabase) return notConfigured()

  const { data: { user } } = await supabase.auth.getUser()
  if (!user) {
    return { data: null, error: 'You must be signed in to update a quotation.' }
  }

  let calculatedTotals = {}
  if (items) {
    const subtotal = items.reduce((sum, item) => sum + (item.quantity * item.unit_price), 0)
    const discount = updates.discount_amount !== undefined ? Number(updates.discount_amount) : 0
    const taxable = Math.max(0, subtotal - discount)
    const taxRate = updates.tax_rate !== undefined ? Number(updates.tax_rate) : 0
    const taxAmount = (taxable * taxRate) / 100
    const grandTotal = taxable + taxAmount

    calculatedTotals = {
      subtotal,
      discount_amount: discount,
      tax_rate: taxRate,
      tax_amount: taxAmount,
      grand_total: grandTotal,
    }
  }

  const { error: quoteError } = await supabase
    .from('quotations')
    .update({ ...updates, ...calculatedTotals })
    .eq('id', id)

  if (quoteError) {
    return { data: null, error: sanitizeQuotationError(quoteError, 'update quotation') }
  }

  // If new item set is provided, replace existing items
  if (items) {
    // Delete existing
    await supabase.from('quotation_items').delete().eq('quotation_id', id)

    // Insert updated
    if (items.length > 0) {
      const itemsPayload = items.map((item, idx) => ({
        user_id: user.id,
        quotation_id: id,
        item_order: idx + 1,
        category: item.category || 'General',
        description: item.description,
        quantity: item.quantity,
        unit: item.unit,
        unit_price: item.unit_price,
        amount: item.quantity * item.unit_price,
      }))

      await supabase.from('quotation_items').insert(itemsPayload)
    }
  }

  return fetchQuotationById(id)
}

export async function deleteQuotation(id: string): Promise<ServiceResult<null>> {
  if (!isSupabaseConfigured || !supabase) return notConfigured()

  const { error } = await supabase
    .from('quotations')
    .delete()
    .eq('id', id)

  if (error) {
    return { data: null, error: sanitizeQuotationError(error, 'delete quotation') }
  }
  return { data: null, error: null }
}

export async function generateQuotationNumber(): Promise<string> {
  const randomSuffix = Math.floor(1000 + Math.random() * 9000)
  const year = new Date().getFullYear()
  return `QT-${year}-${randomSuffix}`
}
