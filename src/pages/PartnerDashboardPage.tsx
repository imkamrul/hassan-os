import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import {
  Award,
  CheckCircle2,
  Clock,
  Copy,
  ExternalLink,
  IndianRupee,
  LogOut,
  MapPin,
  PlusCircle,
  Share2,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react'
import { useAuth } from '../context/useAuth'
import {
  fetchAgentCommissions,
  fetchAgentPointsLedger,
  fetchAgentVerifications,
  fetchMyAgentProfile,
  submitAgentProperty,
  submitProjectVerification,
} from '../services/partnerService'
import { fetchPublicProperties } from '../services/marketplaceService'
import {
  PROJECT_VERIFICATION_POINTS,
  type AgentPointsLedgerEntry,
  type AgentProfile,
  type ProjectVerification,
  type ReferralCommission,
} from '../types/partner'
import { ASSAM_MARKETPLACE_LOCATIONS, type PublicProperty } from '../types/property'

type PartnerTab = 'links' | 'add_project' | 'verify_projects' | 'ledger'

export function PartnerDashboardPage() {
  const { user, loading: authLoading, signOut } = useAuth()
  const [agent, setAgent] = useState<AgentProfile | null>(null)
  const [properties, setProperties] = useState<PublicProperty[]>([])
  const [verifications, setVerifications] = useState<ProjectVerification[]>([])
  const [ledger, setLedger] = useState<AgentPointsLedgerEntry[]>([])
  const [commissions, setCommissions] = useState<ReferralCommission[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [tab, setTab] = useState<PartnerTab>('links')
  const [copiedId, setCopiedId] = useState<string | null>(null)

  // Add Project form state
  const [projTitle, setProjTitle] = useState('')
  const [projTxType, setProjTxType] = useState<'buy' | 'rent'>('buy')
  const [projType, setProjType] = useState<'plot' | 'house' | 'apartment' | 'commercial' | 'warehouse'>('plot')
  const [projDistrict, setProjDistrict] = useState('Morigaon')
  const [projLocality, setProjLocality] = useState('')
  const [projArea, setProjArea] = useState('')
  const [projPrice, setProjPrice] = useState('')
  const [projMsg, setProjMsg] = useState<string | null>(null)
  const [submittingProj, setSubmittingProj] = useState(false)

  // Verify Project state
  const [verifyPropId, setVerifyPropId] = useState('')
  const [roadVerified, setRoadVerified] = useState(true)
  const [boundaryVerified, setBoundaryVerified] = useState(true)
  const [pattaVerified, setPattaVerified] = useState(true)
  const [localityVerified, setLocalityVerified] = useState(true)
  const [verifyNotes, setVerifyNotes] = useState('')
  const [verifyPhotoUrl, setVerifyPhotoUrl] = useState('')
  const [verifyMsg, setVerifyMsg] = useState<string | null>(null)
  const [submittingVerify, setSubmittingVerify] = useState(false)

  const loadData = useCallback(async () => {
    if (!user) {
      setLoading(false)
      return
    }
    setLoading(true)
    setError(null)

    const profileRes = await fetchMyAgentProfile(user.id, user.email ?? undefined)
    if (profileRes.error) {
      setError(profileRes.error)
      setLoading(false)
      return
    }
    setAgent(profileRes.data)

    if (profileRes.data?.approval_status === 'approved') {
      const [propsRes, verRes, ledRes, comRes] = await Promise.all([
        fetchPublicProperties(),
        fetchAgentVerifications(profileRes.data.id),
        fetchAgentPointsLedger(profileRes.data.id),
        fetchAgentCommissions(profileRes.data.id),
      ])
      setProperties(propsRes.data ?? [])
      setVerifications(verRes.data)
      setLedger(ledRes.data)
      setCommissions(comRes.data)
      if ((propsRes.data?.length ?? 0) > 0 && !verifyPropId) {
        setVerifyPropId(propsRes.data![0].id)
      }
    }
    setLoading(false)
  }, [user, verifyPropId])

  useEffect(() => {
    if (!authLoading) {
      loadData()
    }
  }, [authLoading, loadData])

  const copyReferralLink = (propertyId?: string) => {
    if (!agent) return
    const base = window.location.origin
    const url = propertyId
      ? `${base}/?ref=${agent.agent_code}&property=${propertyId}`
      : `${base}/?ref=${agent.agent_code}`
    navigator.clipboard.writeText(url)
    setCopiedId(propertyId ?? 'general')
    setTimeout(() => setCopiedId(null), 2000)
  }

  const handleAddProject = async (e: FormEvent) => {
    e.preventDefault()
    if (!agent) return
    setSubmittingProj(true)
    setProjMsg(null)
    const res = await submitAgentProperty({
      agent_id: agent.id,
      title: projTitle,
      transaction_type: projTxType,
      property_type: projType,
      district: projDistrict,
      locality: projLocality,
      area_sqft: Number(projArea) || 0,
      price_inr: Number(projPrice) || 0,
      price_unit: projTxType === 'rent' ? 'per_month' : 'total',
    })
    setSubmittingProj(false)
    if (res.error) {
      setProjMsg(`Error: ${res.error}`)
      return
    }
    setProjTitle('')
    setProjLocality('')
    setProjArea('')
    setProjPrice('')
    setProjMsg('Project submitted for CEO/MD approval (+50 pts upon approval).')
  }

  const handleSubmitVerification = async (e: FormEvent) => {
    e.preventDefault()
    if (!agent || !verifyPropId) return
    setSubmittingVerify(true)
    setVerifyMsg(null)
    const res = await submitProjectVerification({
      property_id: verifyPropId,
      agent_id: agent.id,
      checklist: {
        road_access_verified: roadVerified,
        boundary_marked: boundaryVerified,
        patta_checked: pattaVerified,
        locality_confirmed: localityVerified,
        notes: verifyNotes,
      },
      photo_urls: verifyPhotoUrl.trim() ? [verifyPhotoUrl.trim()] : [],
    })
    setSubmittingVerify(false)
    if (res.error) {
      setVerifyMsg(`Error: ${res.error}`)
      return
    }
    setVerifyNotes('')
    setVerifyPhotoUrl('')
    setVerifyMsg(`Verification submitted for CEO/MD review (+${PROJECT_VERIFICATION_POINTS} pts upon approval).`)
    loadData()
  }

  if (authLoading || loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary-950" />
      </div>
    )
  }

  if (!user) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
        <div className="max-w-md w-full bg-white rounded-2xl border border-gray-200 p-8 text-center space-y-4">
          <h1 className="text-xl font-bold text-gray-900">Partner Portal Sign In</h1>
          <p className="text-sm text-gray-600">
            Sign in with your partner email to view your approval status, referral links, and
            commissions.
          </p>
          <div className="flex flex-col gap-2.5">
            <Link
              to="/login"
              className="w-full py-2.5 rounded-xl bg-primary-950 text-white text-sm font-semibold hover:bg-primary-900"
            >
              Sign In
            </Link>
            <Link
              to="/partner/apply"
              className="w-full py-2.5 rounded-xl border border-gray-300 text-gray-700 text-sm font-semibold hover:bg-gray-50"
            >
              Apply as New Partner
            </Link>
          </div>
        </div>
      </div>
    )
  }

  if (!agent) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
        <div className="max-w-md w-full bg-white rounded-2xl border border-gray-200 p-8 text-center space-y-4">
          <ShieldAlert className="h-10 w-10 text-amber-600 mx-auto" />
          <h1 className="text-xl font-bold text-gray-900">No Partner Profile Found</h1>
          <p className="text-sm text-gray-600">
            No partner application was found for <strong>{user.email}</strong>.
          </p>
          <Link
            to="/partner/apply"
            className="inline-block px-5 py-2.5 rounded-xl bg-primary-950 text-white text-sm font-semibold"
          >
            Apply as a Partner
          </Link>
        </div>
      </div>
    )
  }

  const pendingVerificationsCount = verifications.filter((v) => v.status === 'pending_review').length
  const earnedCommissionInr = commissions
    .filter((c) => c.status === 'earned_unpaid' || c.status === 'paid')
    .reduce((sum, c) => sum + Number(c.agent_commission_inr || 0), 0)

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="bg-primary-950 text-white border-b border-primary-900">
        <div className="max-w-6xl mx-auto px-4 py-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="text-xs text-primary-200">Hassan Real Estate Partner Portal</div>
            <div className="flex items-center gap-2.5 mt-0.5">
              <h1 className="text-lg font-bold">{agent.full_name}</h1>
              <span className="px-2.5 py-0.5 rounded-full bg-white/10 text-xs font-mono">
                {agent.agent_code}
              </span>
              {agent.rera_verified ? (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-500/20 border border-emerald-400/40 text-emerald-200 text-xs font-semibold">
                  <ShieldCheck className="h-3.5 w-3.5" />
                  RERA Verified {agent.rera_number ? `(${agent.rera_number})` : ''}
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-500/20 text-amber-200 text-xs">
                  RERA Unverified
                </span>
              )}
            </div>
          </div>
          <div className="flex items-center gap-3">
            <Link to="/" className="text-xs text-primary-100 hover:text-white inline-flex items-center gap-1">
              Marketplace <ExternalLink className="h-3.5 w-3.5" />
            </Link>
            <button
              onClick={() => signOut()}
              className="px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-semibold inline-flex items-center gap-1.5"
            >
              <LogOut className="h-3.5 w-3.5" />
              Sign Out
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 py-8 space-y-6">
        {error && (
          <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-sm text-red-700">
            {error}
          </div>
        )}

        {agent.approval_status !== 'approved' ? (
          <div className="bg-white rounded-2xl border border-amber-200 p-8 text-center space-y-3 shadow-sm">
            <Clock className="h-12 w-12 text-amber-600 mx-auto" />
            <h2 className="text-xl font-bold text-gray-900 capitalize">
              Partner Status: {agent.approval_status}
            </h2>
            <p className="text-sm text-gray-600 max-w-lg mx-auto">
              Your partner account is currently <strong>{agent.approval_status}</strong>. Operational
              tools (adding projects, ground verification points, and referral links) unlock
              automatically once the CEO/MD approves your application.
            </p>
          </div>
        ) : (
          <>
            {/* Summary Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="bg-white rounded-2xl border border-gray-200 p-5">
                <div className="flex items-center justify-between text-xs text-gray-500 font-medium">
                  <span>Total Points</span>
                  <Award className="h-4 w-4 text-amber-600" />
                </div>
                <div className="text-2xl font-bold text-gray-900 mt-1">{agent.total_points}</div>
              </div>
              <div className="bg-white rounded-2xl border border-gray-200 p-5">
                <div className="flex items-center justify-between text-xs text-gray-500 font-medium">
                  <span>Pending Verifications</span>
                  <Clock className="h-4 w-4 text-blue-600" />
                </div>
                <div className="text-2xl font-bold text-gray-900 mt-1">
                  {pendingVerificationsCount}
                </div>
              </div>
              <div className="bg-white rounded-2xl border border-gray-200 p-5">
                <div className="flex items-center justify-between text-xs text-gray-500 font-medium">
                  <span>Commission Share</span>
                  <Share2 className="h-4 w-4 text-indigo-600" />
                </div>
                <div className="text-2xl font-bold text-gray-900 mt-1">
                  {agent.commission_share_pct}%
                </div>
              </div>
              <div className="bg-white rounded-2xl border border-gray-200 p-5">
                <div className="flex items-center justify-between text-xs text-gray-500 font-medium">
                  <span>Earned Commissions</span>
                  <IndianRupee className="h-4 w-4 text-emerald-600" />
                </div>
                <div className="text-2xl font-bold text-emerald-700 mt-1">
                  ₹{earnedCommissionInr.toLocaleString('en-IN')}
                </div>
              </div>
            </div>

            {/* Tabs */}
            <div className="flex flex-wrap gap-2 border-b border-gray-200 pb-3">
              {[
                { id: 'links', label: 'Share Referral Links' },
                { id: 'add_project', label: 'Add New Project (+50 pts)' },
                { id: 'verify_projects', label: 'Verify Projects (+30 pts)' },
                { id: 'ledger', label: 'Points & Commissions' },
              ].map((t) => (
                <button
                  key={t.id}
                  onClick={() => setTab(t.id as PartnerTab)}
                  className={`px-4 py-2 rounded-xl text-xs font-semibold transition ${
                    tab === t.id
                      ? 'bg-primary-950 text-white'
                      : 'bg-white border border-gray-200 text-gray-700 hover:bg-gray-50'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            {/* Tab 1: Referral Links */}
            {tab === 'links' && (
              <div className="bg-white rounded-2xl border border-gray-200 p-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="text-base font-bold text-gray-900">Your Referral Links</h2>
                    <p className="text-xs text-gray-500">
                      Share any link below. Visitors are attributed to your code ({agent.agent_code})
                      for 30 days.
                    </p>
                  </div>
                  <button
                    onClick={() => copyReferralLink()}
                    className="px-4 py-2 rounded-xl bg-primary-950 text-white text-xs font-semibold inline-flex items-center gap-1.5"
                  >
                    <Copy className="h-3.5 w-3.5" />
                    {copiedId === 'general' ? 'Copied!' : 'Copy General Marketplace Link'}
                  </button>
                </div>

                <div className="divide-y divide-gray-100">
                  {properties.map((p) => {
                    const shareUrl = `${window.location.origin}/?ref=${agent.agent_code}&property=${p.id}`
                    const waUrl = `https://wa.me/?text=${encodeURIComponent(
                      `Check out ${p.title} (${p.locality}, ${p.district}) via Hassan Real Estate: ${shareUrl}`,
                    )}`
                    return (
                      <div key={p.id} className="py-3 flex flex-wrap items-center justify-between gap-3">
                        <div>
                          <div className="text-sm font-semibold text-gray-900">{p.title}</div>
                          <div className="text-xs text-gray-500 flex items-center gap-1">
                            <MapPin className="h-3 w-3" />
                            {p.locality}, {p.district} • ₹{Number(p.price_inr).toLocaleString('en-IN')}
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <button
                            onClick={() => copyReferralLink(p.id)}
                            className="px-3 py-1.5 rounded-lg border border-gray-300 text-xs font-semibold text-gray-700 hover:bg-gray-50 inline-flex items-center gap-1"
                          >
                            <Copy className="h-3 w-3" />
                            {copiedId === p.id ? 'Copied!' : 'Copy Link'}
                          </button>
                          <a
                            href={waUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700"
                          >
                            WhatsApp
                          </a>
                        </div>
                      </div>
                    )
                  })}
                </div>
              </div>
            )}

            {/* Tab 2: Add New Project */}
            {tab === 'add_project' && (
              <form
                onSubmit={handleAddProject}
                className="bg-white rounded-2xl border border-gray-200 p-6 space-y-4 max-w-2xl"
              >
                <div className="flex items-center gap-2 text-base font-bold text-gray-900">
                  <PlusCircle className="h-5 w-5 text-primary-950" />
                  Submit New Property / Project (Pending CEO/MD Review)
                </div>
                {projMsg && (
                  <div className="p-3 rounded-xl bg-blue-50 border border-blue-200 text-xs text-blue-800">
                    {projMsg}
                  </div>
                )}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <input
                    required
                    placeholder="Project / Plot Title"
                    value={projTitle}
                    onChange={(e) => setProjTitle(e.target.value)}
                    className="px-3.5 py-2.5 rounded-xl border border-gray-300 text-sm sm:col-span-2"
                  />
                  <select
                    value={projTxType}
                    onChange={(e) => setProjTxType(e.target.value as 'buy' | 'rent')}
                    className="px-3.5 py-2.5 rounded-xl border border-gray-300 text-sm"
                  >
                    <option value="buy">For Sale (Buy)</option>
                    <option value="rent">For Rent</option>
                  </select>
                  <select
                    value={projType}
                    onChange={(e) =>
                      setProjType(
                        e.target.value as 'plot' | 'house' | 'apartment' | 'commercial' | 'warehouse',
                      )
                    }
                    className="px-3.5 py-2.5 rounded-xl border border-gray-300 text-sm"
                  >
                    <option value="plot">Plot / Land</option>
                    <option value="house">House</option>
                    <option value="apartment">Apartment</option>
                    <option value="commercial">Commercial</option>
                    <option value="warehouse">Warehouse</option>
                  </select>
                  <select
                    value={projDistrict}
                    onChange={(e) => setProjDistrict(e.target.value)}
                    className="px-3.5 py-2.5 rounded-xl border border-gray-300 text-sm"
                  >
                    {Array.from(new Set(ASSAM_MARKETPLACE_LOCATIONS.map((l) => l.district))).map(
                      (d) => (
                        <option key={d} value={d}>
                          {d}
                        </option>
                      ),
                    )}
                  </select>
                  <input
                    required
                    placeholder="Locality (e.g. Jagiroad)"
                    value={projLocality}
                    onChange={(e) => setProjLocality(e.target.value)}
                    className="px-3.5 py-2.5 rounded-xl border border-gray-300 text-sm"
                  />
                  <input
                    required
                    type="number"
                    placeholder="Area (Sq. Ft.)"
                    value={projArea}
                    onChange={(e) => setProjArea(e.target.value)}
                    className="px-3.5 py-2.5 rounded-xl border border-gray-300 text-sm"
                  />
                  <input
                    required
                    type="number"
                    placeholder="Price (INR)"
                    value={projPrice}
                    onChange={(e) => setProjPrice(e.target.value)}
                    className="px-3.5 py-2.5 rounded-xl border border-gray-300 text-sm"
                  />
                </div>
                <button
                  type="submit"
                  disabled={submittingProj}
                  className="px-5 py-2.5 rounded-xl bg-primary-950 text-white text-sm font-semibold hover:bg-primary-900 disabled:opacity-60"
                >
                  {submittingProj ? 'Submitting...' : 'Submit for CEO/MD Approval'}
                </button>
              </form>
            )}

            {/* Tab 3: Verify Existing Projects */}
            {tab === 'verify_projects' && (
              <form
                onSubmit={handleSubmitVerification}
                className="bg-white rounded-2xl border border-gray-200 p-6 space-y-4 max-w-2xl"
              >
                <div className="flex items-center gap-2 text-base font-bold text-gray-900">
                  <CheckCircle2 className="h-5 w-5 text-emerald-600" />
                  Ground Verification for Points (+{PROJECT_VERIFICATION_POINTS} pts)
                </div>
                {verifyMsg && (
                  <div className="p-3 rounded-xl bg-blue-50 border border-blue-200 text-xs text-blue-800">
                    {verifyMsg}
                  </div>
                )}
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">
                    Select Property to Verify
                  </label>
                  <select
                    value={verifyPropId}
                    onChange={(e) => setVerifyPropId(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-gray-300 text-sm"
                  >
                    {properties.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.title} — {p.locality}, {p.district}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                  <label className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={roadVerified}
                      onChange={(e) => setRoadVerified(e.target.checked)}
                    />
                    Road Access Verified
                  </label>
                  <label className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={boundaryVerified}
                      onChange={(e) => setBoundaryVerified(e.target.checked)}
                    />
                    Boundary Pillars Marked
                  </label>
                  <label className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={pattaVerified}
                      onChange={(e) => setPattaVerified(e.target.checked)}
                    />
                    Patta / Ownership Checked
                  </label>
                  <label className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={localityVerified}
                      onChange={(e) => setLocalityVerified(e.target.checked)}
                    />
                    Locality & GPS Confirmed
                  </label>
                </div>
                <input
                  placeholder="Site Photo URL (optional)"
                  value={verifyPhotoUrl}
                  onChange={(e) => setVerifyPhotoUrl(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-gray-300 text-sm"
                />
                <textarea
                  rows={3}
                  placeholder="Field verification notes..."
                  value={verifyNotes}
                  onChange={(e) => setVerifyNotes(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-gray-300 text-sm"
                />
                <button
                  type="submit"
                  disabled={submittingVerify || !verifyPropId}
                  className="px-5 py-2.5 rounded-xl bg-primary-950 text-white text-sm font-semibold hover:bg-primary-900 disabled:opacity-60"
                >
                  {submittingVerify ? 'Submitting...' : 'Submit Verification'}
                </button>
              </form>
            )}

            {/* Tab 4: Points & Commissions */}
            {tab === 'ledger' && (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div className="bg-white rounded-2xl border border-gray-200 p-5 space-y-3">
                  <h3 className="text-sm font-bold text-gray-900">Points Ledger</h3>
                  {ledger.length === 0 ? (
                    <p className="text-xs text-gray-500">No points credited yet.</p>
                  ) : (
                    <div className="divide-y divide-gray-100">
                      {ledger.map((entry) => (
                        <div key={entry.id} className="py-2.5 flex items-center justify-between text-xs">
                          <div>
                            <div className="font-semibold text-gray-900 capitalize">
                              {entry.event_type.replace('_', ' ')}
                            </div>
                            <div className="text-gray-500">{entry.notes || 'Credited'}</div>
                          </div>
                          <span className="font-bold text-emerald-700">+{entry.points_delta} pts</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="bg-white rounded-2xl border border-gray-200 p-5 space-y-3">
                  <h3 className="text-sm font-bold text-gray-900">Referral Commissions</h3>
                  {commissions.length === 0 ? (
                    <p className="text-xs text-gray-500">No referral commissions recorded yet.</p>
                  ) : (
                    <div className="divide-y divide-gray-100">
                      {commissions.map((c) => (
                        <div key={c.id} className="py-2.5 flex items-center justify-between text-xs">
                          <div>
                            <div className="font-semibold text-gray-900">
                              ₹{Number(c.agent_commission_inr).toLocaleString('en-IN')}
                            </div>
                            <div className="text-gray-500 capitalize">
                              Status: {c.status.replace('_', ' ')}
                              {c.payout_ref ? ` • Ref: ${c.payout_ref}` : ''}
                            </div>
                          </div>
                          <span className="px-2 py-0.5 rounded-full bg-slate-100 text-gray-700 font-medium capitalize">
                            {c.status.replace('_', ' ')}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}
          </>
        )}
      </main>
    </div>
  )
}
