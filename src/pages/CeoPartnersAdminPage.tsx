import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { Award, CheckCircle2, IndianRupee, ShieldCheck, Users, XCircle } from 'lucide-react'
import { useAuth } from '../context/useAuth'
import {
  approveOrRejectAgentPropertyAdmin,
  createCommissionAdmin,
  fetchAllAgentProfilesAdmin,
  fetchAllCommissionsAdmin,
  fetchAllVerificationsAdmin,
  reviewProjectVerificationAdmin,
  updateAgentApprovalAdmin,
  updateCommissionStatusAdmin,
} from '../services/partnerService'
import { fetchAllPropertiesAdmin } from '../services/marketplaceService'
import type {
  AgentProfile,
  CommissionStatus,
  ProjectVerification,
  ReferralCommission,
} from '../types/partner'
import type { PropertyRecord } from '../types/property'

type CeoTab = 'agents' | 'queues' | 'commissions'

export function CeoPartnersAdminPage() {
  const { user } = useAuth()
  const [tab, setTab] = useState<CeoTab>('agents')
  const [agents, setAgents] = useState<AgentProfile[]>([])
  const [verifications, setVerifications] = useState<ProjectVerification[]>([])
  const [pendingProperties, setPendingProperties] = useState<PropertyRecord[]>([])
  const [commissions, setCommissions] = useState<ReferralCommission[]>([])
  const [loading, setLoading] = useState(true)
  const [feedback, setFeedback] = useState<string | null>(null)

  // New commission form
  const [commAgentId, setCommAgentId] = useState('')
  const [dealValue, setDealValue] = useState('')
  const [grossComm, setGrossComm] = useState('')
  const [commStatus, setCommStatus] = useState<CommissionStatus>('earned_unpaid')
  const [payoutRef, setPayoutRef] = useState('')

  const loadAll = useCallback(async () => {
    setLoading(true)
    const [aRes, vRes, pRes, cRes] = await Promise.all([
      fetchAllAgentProfilesAdmin(),
      fetchAllVerificationsAdmin(),
      fetchAllPropertiesAdmin(),
      fetchAllCommissionsAdmin(),
    ])
    setAgents(aRes.data)
    setVerifications(vRes.data)
    setPendingProperties(
      (pRes.data ?? []).filter(
        (p) => (p as PropertyRecord & { listing_approval_status?: string }).listing_approval_status === 'pending_review',
      ),
    )
    setCommissions(cRes.data)
    if (aRes.data.length > 0 && !commAgentId) {
      setCommAgentId(aRes.data[0].id)
    }
    setLoading(false)
  }, [commAgentId])

  useEffect(() => {
    loadAll()
  }, [loadAll])

  const selectedAgent = agents.find((a) => a.id === commAgentId)
  const calculatedAgentShare =
    selectedAgent && Number(grossComm) > 0
      ? Math.round((Number(grossComm) * Number(selectedAgent.commission_share_pct)) / 100)
      : 0

  const handleRecordCommission = async (e: FormEvent) => {
    e.preventDefault()
    if (!commAgentId) return
    const res = await createCommissionAdmin({
      agent_id: commAgentId,
      deal_value_inr: Number(dealValue) || 0,
      gross_commission_inr: Number(grossComm) || 0,
      agent_commission_inr: calculatedAgentShare,
      status: commStatus,
      payout_ref: payoutRef,
      created_by: user?.id,
    })
    if (res.error) {
      setFeedback(`Error: ${res.error}`)
      return
    }
    setDealValue('')
    setGrossComm('')
    setPayoutRef('')
    setFeedback('Commission recorded.')
    loadAll()
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-gray-900">
            Partners, Verifications & Commissions
          </h1>
          <p className="text-xs text-gray-500">
            CEO/MD control center for agent approvals, RERA badges, verification points, and
            referral payouts.
          </p>
        </div>
      </div>

      {feedback && (
        <div className="p-3 rounded-xl bg-blue-50 border border-blue-200 text-xs text-blue-800">
          {feedback}
        </div>
      )}

      <div className="flex flex-wrap gap-2 border-b border-gray-200 pb-3">
        {[
          { id: 'agents', label: `Partner Applications (${agents.length})`, icon: Users },
          {
            id: 'queues',
            label: `Approval Queues (${pendingProperties.length + verifications.filter((v) => v.status === 'pending_review').length})`,
            icon: Award,
          },
          { id: 'commissions', label: `Commission Ledger (${commissions.length})`, icon: IndianRupee },
        ].map((t) => {
          const Icon = t.icon
          return (
            <button
              key={t.id}
              onClick={() => setTab(t.id as CeoTab)}
              className={`px-4 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 ${
                tab === t.id
                  ? 'bg-primary-950 text-white'
                  : 'bg-white border border-gray-200 text-gray-700 hover:bg-gray-50'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {t.label}
            </button>
          )
        })}
      </div>

      {loading ? (
        <div className="py-12 text-center text-sm text-gray-500">Loading partner data...</div>
      ) : (
        <>
          {tab === 'agents' && (
            <div className="bg-white rounded-2xl border border-gray-200 divide-y divide-gray-100">
              {agents.length === 0 ? (
                <div className="p-8 text-center text-sm text-gray-500">
                  No partner applications yet.
                </div>
              ) : (
                agents.map((a) => (
                  <div key={a.id} className="p-4 flex flex-wrap items-center justify-between gap-4">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-sm text-gray-900">{a.full_name}</span>
                        <span className="text-xs font-mono text-gray-500">{a.agent_code}</span>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[11px] font-semibold capitalize ${
                            a.approval_status === 'approved'
                              ? 'bg-emerald-100 text-emerald-700'
                              : a.approval_status === 'pending'
                                ? 'bg-amber-100 text-amber-700'
                                : 'bg-red-100 text-red-700'
                          }`}
                        >
                          {a.approval_status}
                        </span>
                        {a.rera_verified && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-blue-100 text-blue-700 text-[11px] font-semibold">
                            <ShieldCheck className="h-3 w-3" /> RERA Verified
                          </span>
                        )}
                      </div>
                      <div className="text-xs text-gray-500 mt-1">
                        {a.phone} • {a.email} • Points: <strong>{a.total_points}</strong> • Share:{' '}
                        <strong>{a.commission_share_pct}%</strong>
                        {a.rera_number ? ` • RERA: ${a.rera_number}` : ''}
                        {a.rera_doc_url && (
                          <>
                            {' • '}
                            <a
                              href={a.rera_doc_url}
                              target="_blank"
                              rel="noreferrer"
                              className="text-primary-950 underline"
                            >
                              View RERA Doc
                            </a>
                          </>
                        )}
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      {a.approval_status !== 'approved' && (
                        <button
                          onClick={async () => {
                            await updateAgentApprovalAdmin(
                              a.id,
                              { approval_status: 'approved' },
                              user?.id,
                            )
                            loadAll()
                          }}
                          className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700"
                        >
                          Approve
                        </button>
                      )}
                      {a.approval_status === 'approved' && (
                        <button
                          onClick={async () => {
                            await updateAgentApprovalAdmin(
                              a.id,
                              { approval_status: 'suspended' },
                              user?.id,
                            )
                            loadAll()
                          }}
                          className="px-3 py-1.5 rounded-lg border border-red-300 text-red-700 text-xs font-semibold hover:bg-red-50"
                        >
                          Suspend
                        </button>
                      )}
                      <button
                        onClick={async () => {
                          await updateAgentApprovalAdmin(
                            a.id,
                            { rera_verified: !a.rera_verified },
                            user?.id,
                          )
                          loadAll()
                        }}
                        className="px-3 py-1.5 rounded-lg border border-blue-300 text-blue-700 text-xs font-semibold hover:bg-blue-50"
                      >
                        {a.rera_verified ? 'Revoke RERA' : 'Grant RERA Badge'}
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {tab === 'queues' && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="bg-white rounded-2xl border border-gray-200 p-5 space-y-3">
                <h2 className="text-sm font-bold text-gray-900">
                  Agent-Submitted Properties (+50 pts)
                </h2>
                {pendingProperties.length === 0 ? (
                  <p className="text-xs text-gray-500">No pending partner properties.</p>
                ) : (
                  pendingProperties.map((p) => {
                    const ext = p as PropertyRecord & { submitted_by_agent_id?: string | null }
                    return (
                      <div key={p.id} className="p-3 rounded-xl border border-gray-100 space-y-2">
                        <div className="text-sm font-semibold text-gray-900">{p.title}</div>
                        <div className="text-xs text-gray-500">
                          {p.locality}, {p.district} • ₹{Number(p.price_inr).toLocaleString('en-IN')}
                        </div>
                        <div className="flex gap-2">
                          <button
                            onClick={async () => {
                              await approveOrRejectAgentPropertyAdmin(
                                p.id,
                                ext.submitted_by_agent_id ?? null,
                                'approved',
                                user?.id,
                              )
                              loadAll()
                            }}
                            className="px-3 py-1 rounded-lg bg-emerald-600 text-white text-xs font-semibold inline-flex items-center gap-1"
                          >
                            <CheckCircle2 className="h-3 w-3" /> Approve (+50 pts)
                          </button>
                          <button
                            onClick={async () => {
                              await approveOrRejectAgentPropertyAdmin(
                                p.id,
                                ext.submitted_by_agent_id ?? null,
                                'rejected',
                                user?.id,
                              )
                              loadAll()
                            }}
                            className="px-3 py-1 rounded-lg border border-red-300 text-red-700 text-xs font-semibold inline-flex items-center gap-1"
                          >
                            <XCircle className="h-3 w-3" /> Reject
                          </button>
                        </div>
                      </div>
                    )
                  })
                )}
              </div>

              <div className="bg-white rounded-2xl border border-gray-200 p-5 space-y-3">
                <h2 className="text-sm font-bold text-gray-900">
                  Ground Verifications (+30 pts)
                </h2>
                {verifications.filter((v) => v.status === 'pending_review').length === 0 ? (
                  <p className="text-xs text-gray-500">No pending ground verifications.</p>
                ) : (
                  verifications
                    .filter((v) => v.status === 'pending_review')
                    .map((v) => (
                      <div key={v.id} className="p-3 rounded-xl border border-gray-100 space-y-2">
                        <div className="text-xs font-semibold text-gray-900">
                          Property ID: {v.property_id.slice(0, 8)}...
                        </div>
                        <div className="text-xs text-gray-600">
                          Notes: {v.checklist.notes || 'Checklist completed'}
                        </div>
                        <div className="flex gap-2">
                          <button
                            onClick={async () => {
                              await reviewProjectVerificationAdmin(v, 'approved', user?.id)
                              loadAll()
                            }}
                            className="px-3 py-1 rounded-lg bg-emerald-600 text-white text-xs font-semibold inline-flex items-center gap-1"
                          >
                            <CheckCircle2 className="h-3 w-3" /> Approve (+30 pts)
                          </button>
                          <button
                            onClick={async () => {
                              await reviewProjectVerificationAdmin(v, 'rejected', user?.id)
                              loadAll()
                            }}
                            className="px-3 py-1 rounded-lg border border-red-300 text-red-700 text-xs font-semibold inline-flex items-center gap-1"
                          >
                            <XCircle className="h-3 w-3" /> Reject
                          </button>
                        </div>
                      </div>
                    ))
                )}
              </div>
            </div>
          )}

          {tab === 'commissions' && (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              <form
                onSubmit={handleRecordCommission}
                className="bg-white rounded-2xl border border-gray-200 p-5 space-y-3"
              >
                <h2 className="text-sm font-bold text-gray-900">Record Deal Commission</h2>
                <select
                  value={commAgentId}
                  onChange={(e) => setCommAgentId(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-gray-300 text-xs"
                >
                  {agents.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.full_name} ({a.agent_code}) — {a.commission_share_pct}%
                    </option>
                  ))}
                </select>
                <input
                  type="number"
                  required
                  placeholder="Deal Value (INR)"
                  value={dealValue}
                  onChange={(e) => setDealValue(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-gray-300 text-xs"
                />
                <input
                  type="number"
                  required
                  placeholder="Gross Commission Earned (INR)"
                  value={grossComm}
                  onChange={(e) => setGrossComm(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-gray-300 text-xs"
                />
                <div className="text-xs text-emerald-700 font-semibold">
                  Auto Agent Share: ₹{calculatedAgentShare.toLocaleString('en-IN')}
                </div>
                <select
                  value={commStatus}
                  onChange={(e) => setCommStatus(e.target.value as CommissionStatus)}
                  className="w-full px-3 py-2 rounded-xl border border-gray-300 text-xs"
                >
                  <option value="earned_unpaid">Earned (Unpaid)</option>
                  <option value="paid">Paid</option>
                  <option value="pending_deal">Pending Deal</option>
                </select>
                <input
                  placeholder="Payout Reference (optional)"
                  value={payoutRef}
                  onChange={(e) => setPayoutRef(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-gray-300 text-xs"
                />
                <button
                  type="submit"
                  className="w-full py-2 rounded-xl bg-primary-950 text-white text-xs font-semibold"
                >
                  Save Commission
                </button>
              </form>

              <div className="lg:col-span-2 bg-white rounded-2xl border border-gray-200 p-5 space-y-3">
                <h2 className="text-sm font-bold text-gray-900">Commission Payout Ledger</h2>
                {commissions.length === 0 ? (
                  <p className="text-xs text-gray-500">No commissions recorded yet.</p>
                ) : (
                  <div className="divide-y divide-gray-100">
                    {commissions.map((c) => (
                      <div key={c.id} className="py-3 flex flex-wrap items-center justify-between gap-3 text-xs">
                        <div>
                          <div className="font-bold text-gray-900">
                            Agent Share: ₹{Number(c.agent_commission_inr).toLocaleString('en-IN')}
                          </div>
                          <div className="text-gray-500">
                            Deal: ₹{Number(c.deal_value_inr).toLocaleString('en-IN')} • Status:{' '}
                            <span className="capitalize font-semibold">{c.status.replace('_', ' ')}</span>
                            {c.payout_ref ? ` • Ref: ${c.payout_ref}` : ''}
                          </div>
                        </div>
                        {c.status !== 'paid' && (
                          <button
                            onClick={async () => {
                              await updateCommissionStatusAdmin(c.id, 'paid', `PAY-${Date.now()}`)
                              loadAll()
                            }}
                            className="px-3 py-1 rounded-lg bg-emerald-600 text-white font-semibold"
                          >
                            Mark Paid
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  )
}
