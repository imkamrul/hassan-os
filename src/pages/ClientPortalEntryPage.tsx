import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Building2, Lock, Mail, AlertCircle, ArrowLeft, ArrowRight } from 'lucide-react'
import { useAuth } from '../context/useAuth'
import { ClientPortalPage } from './ClientPortalPage'

export function ClientPortalEntryPage() {
  const { user, profile, role, loading, signIn, signOut } = useAuth()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-surface">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary-950" />
      </div>
    )
  }

  if (user && role === 'client' && profile?.status === 'active') {
    return <ClientPortalPage />
  }

  if (user && role !== 'client') {
    return (
      <div className="min-h-screen bg-surface flex items-center justify-center p-4">
        <div className="max-w-md w-full bg-white rounded-2xl border border-gray-200 p-8 text-center space-y-4 shadow-sm">
          <Building2 className="h-10 w-10 text-primary-700 mx-auto" />
          <h2 className="text-lg font-bold text-gray-900">Signed in as Internal Staff</h2>
          <p className="text-xs text-gray-600">
            You are currently logged in with a staff account ({profile?.full_name || user.email}).
          </p>
          <div className="flex flex-col gap-2">
            <Link
              to="/dashboard"
              className="w-full py-2.5 bg-primary-950 text-white rounded-lg text-xs font-semibold hover:bg-primary-900"
            >
              Open Hassan OS Dashboard
            </Link>
            <button
              type="button"
              onClick={() => signOut()}
              className="w-full py-2 border border-gray-300 rounded-lg text-xs font-medium text-gray-700 hover:bg-gray-50"
            >
              Sign Out to Switch to Client Account
            </button>
          </div>
        </div>
      </div>
    )
  }

  async function handleClientSignIn(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    setSubmitting(true)
    const res = await signIn(email.trim(), password)
    setSubmitting(false)
    if (res.error) setError(res.error)
  }

  return (
    <div className="min-h-screen bg-surface flex flex-col justify-center py-12 px-4 sm:px-6">
      <div className="sm:mx-auto sm:w-full sm:max-w-md text-center">
        <div className="inline-flex items-center justify-center h-14 w-14 rounded-2xl bg-primary-950 text-white shadow-md mb-4">
          <Building2 className="h-8 w-8 text-primary-300" />
        </div>
        <h1 className="text-2xl font-bold tracking-tight text-gray-900">
          Hassan Construction · Client Portal
        </h1>
        <p className="mt-1 text-sm text-gray-500">
          Track live site milestones, progress photos, payments &amp; approved drawings
        </p>
      </div>

      <div className="mt-8 sm:mx-auto sm:w-full sm:max-w-md">
        <div className="bg-white py-8 px-6 shadow-sm border border-gray-200 rounded-2xl space-y-5">
          {error && (
            <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-xs text-red-700 flex items-start gap-2">
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleClientSignIn} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1">
                Registered Client Email
              </label>
              <div className="relative">
                <Mail className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="client@example.com"
                  className="w-full pl-9 pr-3 py-2.5 border border-gray-300 rounded-lg text-sm"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1">Password</label>
              <div className="relative">
                <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full pl-9 pr-3 py-2.5 border border-gray-300 rounded-lg text-sm"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-2.5 bg-primary-950 hover:bg-primary-900 text-white rounded-lg text-sm font-semibold inline-flex items-center justify-center gap-2 disabled:opacity-50"
            >
              {submitting ? 'Signing in...' : 'Access My Project Portal'}
              <ArrowRight className="h-4 w-4" />
            </button>
          </form>

          <div className="pt-3 border-t border-gray-100 flex items-center justify-between text-xs text-gray-500">
            <Link to="/" className="inline-flex items-center gap-1 hover:text-primary-900 font-medium">
              <ArrowLeft className="h-3.5 w-3.5" />
              Back to Marketplace
            </Link>
            <Link to="/login" className="hover:text-primary-900 font-medium">
              Staff / CEO Login →
            </Link>
          </div>
        </div>
      </div>
    </div>
  )
}
