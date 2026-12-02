import { useState } from 'react'
import { Navigate } from 'react-router-dom'
import { Building2, Lock, Mail, AlertCircle, ArrowRight, ShieldAlert, CheckCircle2 } from 'lucide-react'
import { useAuth } from '../context/useAuth'
import { isSupabaseConfigured } from '../lib/supabase'

export function LoginPage() {
  const { user, signIn, signUp } = useAuth()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [showInviteRequest, setShowInviteRequest] = useState(false)
  const [inviteName, setInviteName] = useState('')
  const [invitePhone, setInvitePhone] = useState('')

  if (user) {
    return <Navigate to="/dashboard" replace />
  }

  const handleSignIn = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    setNotice(null)
    setLoading(true)

    const res = await signIn(email, password)
    setLoading(false)
    if (res.error) {
      setError(res.error)
    }
  }

  const handleStaffRequest = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    setNotice(null)

    const trimmedName = inviteName.trim()
    const phoneDigits = invitePhone.replace(/\D/g, '')
    if (trimmedName.length < 2) {
      setError('Full name must be at least 2 characters.')
      return
    }
    if (phoneDigits.length < 10) {
      setError('Please enter a valid 10-digit mobile number.')
      return
    }

    setLoading(true)
    const res = await signUp(email.trim(), password, {
      full_name: trimmedName,
      phone: invitePhone.trim(),
    })
    setLoading(false)
    if (res.error) {
      setError(res.error)
    } else {
      setNotice(
        'Staff access request submitted! Your account is created in pending status and must be approved by the Super Admin (Er. Kamrul Hassan) before login.'
      )
      setShowInviteRequest(false)
      setInviteName('')
      setInvitePhone('')
      setPassword('')
    }
  }

  return (
    <div className="min-h-screen bg-surface flex flex-col justify-center py-12 sm:px-6 lg:px-8">
      <div className="sm:mx-auto sm:w-full sm:max-w-md text-center">
        <div className="inline-flex items-center justify-center h-14 w-14 rounded-2xl bg-primary-950 text-white shadow-md mb-4">
          <Building2 className="h-8 w-8 text-primary-300" />
        </div>
        <h2 className="text-2xl font-bold tracking-tight text-gray-900">
          Hassan OS
        </h2>
        <p className="mt-1 text-sm text-gray-500">
          Hassan Construction — Staff &amp; Client Portal
        </p>
      </div>

      <div className="mt-8 sm:mx-auto sm:w-full sm:max-w-md">
        <div className="bg-white py-8 px-4 shadow-sm border border-gray-200 rounded-2xl sm:px-10">
          {!isSupabaseConfigured && (
            <div className="mb-4 p-3 bg-amber-50 border border-amber-200 rounded-lg text-xs text-amber-800">
              Supabase credentials not configured in <code className="font-mono">.env</code>.
            </div>
          )}

          {error && (
            <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700 flex items-start gap-2">
              <AlertCircle className="h-4 w-4 mt-0.5 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {notice && (
            <div className="mb-4 p-3 bg-emerald-50 border border-emerald-200 rounded-lg text-sm text-emerald-800 flex items-start gap-2">
              <CheckCircle2 className="h-4 w-4 mt-0.5 shrink-0" />
              <span>{notice}</span>
            </div>
          )}

          {!showInviteRequest ? (
            <form onSubmit={handleSignIn} className="space-y-5">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Email Address
                </label>
                <div className="relative">
                  <Mail className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="name@hassanconstruction.in"
                    className="w-full pl-9 pr-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Password
                </label>
                <div className="relative">
                  <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
                  <input
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full pl-9 pr-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary-500"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={loading || !isSupabaseConfigured}
                className="w-full py-2.5 px-4 bg-primary-950 text-white rounded-lg text-sm font-medium hover:bg-primary-900 transition-colors flex items-center justify-center gap-2 disabled:opacity-50 shadow-sm"
              >
                <span>{loading ? 'Authenticating...' : 'Sign In to Hassan CRM'}</span>
                <ArrowRight className="h-4 w-4" />
              </button>

              <div className="pt-3 border-t border-gray-100 flex items-center justify-between text-xs text-gray-500">
                <span className="flex items-center gap-1">
                  <ShieldAlert className="h-3.5 w-3.5 text-primary-900" /> Invite-only access
                </span>
                <button
                  type="button"
                  onClick={() => { setShowInviteRequest(true); setError(null) }}
                  className="text-primary-800 font-semibold hover:underline"
                >
                  Request employee access
                </button>
              </div>
            </form>
          ) : (
            <form onSubmit={handleStaffRequest} className="space-y-4">
              <div className="p-3 bg-blue-50 border border-blue-200 rounded-lg text-xs text-blue-800">
                <strong>Employee Verification:</strong> New accounts are created in <em>pending</em> status and require Master Admin approval before granting access to company projects or client records.
              </div>

              <div>
                <label className="block text-xs font-medium text-gray-700 mb-1">Full Name</label>
                <input
                  type="text"
                  required
                  value={inviteName}
                  onChange={(e) => setInviteName(e.target.value)}
                  placeholder="e.g. Rahul Barman"
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-gray-700 mb-1">Phone Number</label>
                <input
                  type="tel"
                  required
                  value={invitePhone}
                  onChange={(e) => setInvitePhone(e.target.value)}
                  placeholder="e.g. 9864012345"
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-gray-700 mb-1">Company / Personal Email</label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="e.g. rahul@gmail.com"
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-gray-700 mb-1">Set Account Password</label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm"
                />
              </div>

              <div className="flex items-center gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => { setShowInviteRequest(false); setError(null) }}
                  className="flex-1 py-2 px-3 border border-gray-300 rounded-lg text-xs font-medium text-gray-700 hover:bg-gray-50"
                >
                  Back to Sign In
                </button>
                <button
                  type="submit"
                  disabled={loading}
                  className="flex-1 py-2 px-3 bg-primary-950 text-white rounded-lg text-xs font-medium hover:bg-primary-900 disabled:opacity-50"
                >
                  {loading ? 'Submitting...' : 'Submit Request'}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  )
}
