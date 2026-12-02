import type { PostgrestError } from '@supabase/supabase-js'

/**
 * Escapes PostgREST filter syntax special characters so user search queries
 * cannot break `.or()` expressions or inject arbitrary filter predicates.
 */
export function escapePostgrestSearch(raw: string): string {
  return raw
    .trim()
    .replace(/[%_\\]/g, '')
    .replace(/[,()."':]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

/**
 * Standardized database error sanitizer to avoid leaking internal Postgres schema
 * names or raw constraints to client UI.
 */
export function sanitizeServiceError(
  error: PostgrestError | { code?: string; message?: string } | null,
  actionContext: string,
  serviceTag = 'Service'
): string {
  if (!error) return 'An unexpected error occurred. Please try again.'

  if (import.meta.env.DEV) {
    console.warn(`[${serviceTag} Diagnostic] Action: ${actionContext}`, {
      code: error.code,
      message: error.message,
    })
  }

  switch (error.code) {
    case '23502':
      return 'A required field is missing. Please check all required inputs.'
    case '23505':
      return 'A record with these details already exists.'
    case '23514':
      return 'The entered values do not meet validation constraints.'
    case '23503':
      return 'Unable to complete operation: a linked record was not found or is still referenced.'
    case '42501':
      return 'Permission denied: your role is not authorized to perform this operation.'
    case 'PGRST116':
      return 'The requested record could not be found.'
    default:
      return `Unable to ${actionContext}. Please check your connection and try again.`
  }
}
