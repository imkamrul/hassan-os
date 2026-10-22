import { AlertTriangle, Database } from 'lucide-react'
import { isSupabaseConfigured } from '../lib/supabase'

/**
 * Shows a persistent banner when Supabase is not configured.
 * Helps beginners understand that data features need a backend.
 */
export function SupabaseBanner() {
  if (isSupabaseConfigured) return null

  return (
    <div className="bg-amber-50 border-b border-amber-200 px-4 py-2.5 flex items-center gap-2 text-sm text-amber-800">
      <AlertTriangle className="h-4 w-4 shrink-0" />
      <span>
        <strong>Database not connected.</strong>{' '}
        Add your Supabase credentials to the <code className="bg-amber-100 px-1 rounded">.env</code> file
        and restart the dev server.
      </span>
      <Database className="h-4 w-4 shrink-0 ml-auto text-amber-400" />
    </div>
  )
}
