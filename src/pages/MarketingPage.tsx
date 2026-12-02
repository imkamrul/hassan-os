import { useState, useEffect, useCallback, useMemo } from 'react'
import {
  Megaphone,
  Users,
  Bot,
  MessageSquare,
  Plus,
  Trash2,
  Check,
  AlertCircle,
  Send,
  X,
} from 'lucide-react'
import { PageHeader } from '../components/PageHeader'
import { useAuth } from '../context/useAuth'
import { useLeads } from '../hooks/useLeads'
import { useProjects } from '../hooks/useProjects'
import { LEAD_SOURCES } from '../types/lead'
import {
  COMMISSION_STATUSES,
  REFERRAL_PARTNER_TYPES,
  type AutomationRule,
  type CommissionStatus,
  type MarketingCampaign,
  type ReferralCommission,
  type ReferralPartner,
  type ReferralPartnerType,
  type WhatsAppMessageLog,
} from '../types/marketing'
import {
  computeChannelAttribution,
  computeReferralCommissionAmount,
} from '../lib/marketingAnalytics'
import {
  approveWhatsAppMessage,
  createMarketingCampaign,
  createReferralCommission,
  createReferralPartner,
  deleteMarketingCampaign,
  fetchAutomationRules,
  fetchMarketingCampaigns,
  fetchReferralCommissions,
  fetchReferralPartners,
  fetchWhatsAppLogs,
  queueWhatsAppTemplate,
  toggleAutomationRule,
  updateCommissionStatus,
} from '../services/intelligenceService'

type MarketingTab = 'attribution' | 'referrals' | 'automations'

export function MarketingPage() {
  const { role, isSuperAdmin } = useAuth()
  const { leads } = useLeads()
  const { projects } = useProjects()

  const canManageMarketing = Boolean(
    isSuperAdmin || role === 'operations_manager' || role === 'sales_executive'
  )
  const canManageCommissions = Boolean(
    isSuperAdmin || role === 'operations_manager' || role === 'accountant'
  )
  const canToggleAutomations = Boolean(isSuperAdmin || role === 'operations_manager')

  const [activeTab, setActiveTab] = useState<MarketingTab>('attribution')
  const [campaigns, setCampaigns] = useState<MarketingCampaign[]>([])
  const [partners, setPartners] = useState<ReferralPartner[]>([])
  const [commissions, setCommissions] = useState<ReferralCommission[]>([])
  const [rules, setRules] = useState<AutomationRule[]>([])
  const [waLogs, setWaLogs] = useState<WhatsAppMessageLog[]>([])
  const [error, setError] = useState<string | null>(null)
  const [statusMsg, setStatusMsg] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  // Modals
  const [showCampaignModal, setShowCampaignModal] = useState(false)
  const [cName, setCName] = useState('')
  const [cChannel, setCChannel] = useState<string>('Social Media')
  const [cSpend, setCSpend] = useState('0')
  const [cTarget, setCTarget] = useState('25')
  const [cStart, setCStart] = useState(() => new Date().toISOString().split('T')[0])

  const [showPartnerModal, setShowPartnerModal] = useState(false)
  const [rpName, setRpName] = useState('')
  const [rpPhone, setRpPhone] = useState('')
  const [rpType, setRpType] = useState<ReferralPartnerType>('Architect/Engineer')
  const [rpPct, setRpPct] = useState('2')
  const [rpUpi, setRpUpi] = useState('')

  const [showCommModal, setShowCommModal] = useState(false)
  const [cmPartnerId, setCmPartnerId] = useState('')
  const [cmProjectId, setCmProjectId] = useState('')
  const [cmPct, setCmPct] = useState('2')
  const [cmNotes, setCmNotes] = useState('')

  const [waPhone, setWaPhone] = useState('')
  const [waName, setWaName] = useState('')
  const [waBody, setWaBody] = useState('')

  const reloadAll = useCallback(async () => {
    setError(null)
    const [cRes, pRes, cmRes, rRes, wRes] = await Promise.all([
      fetchMarketingCampaigns(),
      fetchReferralPartners(),
      fetchReferralCommissions(),
      fetchAutomationRules(),
      fetchWhatsAppLogs(),
    ])
    if (cRes.data) setCampaigns(cRes.data)
    if (pRes.data) setPartners(pRes.data)
    if (cmRes.data) setCommissions(cmRes.data)
    if (rRes.data) setRules(rRes.data)
    if (wRes.data) setWaLogs(wRes.data)
    setError(cRes.error || pRes.error || cmRes.error || rRes.error || wRes.error)
  }, [])

  useEffect(() => {
    let cancelled = false
    Promise.all([
      fetchMarketingCampaigns(),
      fetchReferralPartners(),
      fetchReferralCommissions(),
      fetchAutomationRules(),
      fetchWhatsAppLogs(),
    ]).then(([cRes, pRes, cmRes, rRes, wRes]) => {
      if (cancelled) return
      if (cRes.data) setCampaigns(cRes.data)
      if (pRes.data) setPartners(pRes.data)
      if (cmRes.data) setCommissions(cmRes.data)
      if (rRes.data) setRules(rRes.data)
      if (wRes.data) setWaLogs(wRes.data)
      setError(cRes.error || pRes.error || cmRes.error || rRes.error || wRes.error)
    })
    return () => {
      cancelled = true
    }
  }, [])

  const attributionRows = useMemo(
    () => computeChannelAttribution(leads, campaigns),
    [leads, campaigns]
  )

  const totalSpend = campaigns.reduce((s, c) => s + Number(c.budget_spent || 0), 0)
  const totalCommissions = commissions.reduce((s, c) => s + Number(c.commission_amount || 0), 0)

  const selectedCommProject = projects.find((p) => p.id === cmProjectId)
  const computedCommissionPreview = computeReferralCommissionAmount(
    selectedCommProject?.contract_value || 0,
    Number(cmPct) || 0
  )

  async function handleCreateCampaign(e: React.FormEvent) {
    e.preventDefault()
    setBusy(true)
    const res = await createMarketingCampaign({
      name: cName.trim(),
      channel: cChannel,
      period_start: cStart,
      period_end: null,
      budget_spent: Number(cSpend) || 0,
      leads_target: Number(cTarget) || 0,
      utm_source: null,
      notes: null,
      is_active: true,
    })
    setBusy(false)
    if (res.error) {
      setError(res.error)
      return
    }
    setCName('')
    setShowCampaignModal(false)
    await reloadAll()
  }

  async function handleCreatePartner(e: React.FormEvent) {
    e.preventDefault()
    setBusy(true)
    const res = await createReferralPartner({
      partner_name: rpName.trim(),
      phone: rpPhone.trim(),
      partner_type: rpType,
      default_commission_pct: Number(rpPct) || 0,
      upi_or_bank: rpUpi.trim() || null,
      notes: null,
      is_active: true,
    })
    setBusy(false)
    if (res.error) {
      setError(res.error)
      return
    }
    setRpName('')
    setRpPhone('')
    setShowPartnerModal(false)
    await reloadAll()
  }

  async function handleCreateCommission(e: React.FormEvent) {
    e.preventDefault()
    if (!cmPartnerId) return
    setBusy(true)
    const res = await createReferralCommission({
      partnerId: cmPartnerId,
      projectId: cmProjectId || null,
      commissionPct: Number(cmPct) || 0,
      commissionAmount: computedCommissionPreview,
      notes: cmNotes,
    })
    setBusy(false)
    if (res.error) {
      setError(res.error)
      return
    }
    setShowCommModal(false)
    setCmNotes('')
    await reloadAll()
  }

  async function handleQueueWhatsApp(e: React.FormEvent) {
    e.preventDefault()
    if (!waPhone.trim() || !waBody.trim()) return
    setBusy(true)
    const res = await queueWhatsAppTemplate({
      recipientPhone: waPhone,
      recipientName: waName,
      templateName: 'hassan_custom_update',
      messageBody: waBody,
    })
    setBusy(false)
    if (res.error) {
      setError(res.error)
      return
    }
    setWaPhone('')
    setWaName('')
    setWaBody('')
    setStatusMsg('Queued WhatsApp draft. Click "Approve & Dispatch" below to send.')
    await reloadAll()
  }

  async function handleApproveWhatsApp(id: string) {
    setBusy(true)
    setError(null)
    const res = await approveWhatsAppMessage(id)
    setBusy(false)
    if (res.error) setError(res.error)
    else if (res.data) setStatusMsg(res.data.detail)
    await reloadAll()
  }

  return (
    <>
      <PageHeader
        title="Marketing, Referrals & WhatsApp Automations"
        description="Channel attribution, CPL/ROI analytics, referral partner commissions, and human-approved WhatsApp Cloud API dispatch."
      >
        <div className="flex flex-wrap gap-2">
          {canManageMarketing && activeTab === 'attribution' && (
            <button
              type="button"
              onClick={() => setShowCampaignModal(true)}
              className="px-3.5 py-2 text-xs font-semibold text-white bg-primary-950 rounded-lg hover:bg-primary-900 inline-flex items-center gap-1.5"
            >
              <Plus className="h-4 w-4" />
              New Campaign
            </button>
          )}
          {canManageMarketing && activeTab === 'referrals' && (
            <button
              type="button"
              onClick={() => setShowPartnerModal(true)}
              className="px-3.5 py-2 text-xs font-semibold text-white bg-primary-950 rounded-lg hover:bg-primary-900 inline-flex items-center gap-1.5"
            >
              <Plus className="h-4 w-4" />
              Add Referral Partner
            </button>
          )}
        </div>
      </PageHeader>

      {error && (
        <div className="mb-4 p-3.5 bg-amber-50 border border-amber-200 rounded-lg text-xs text-amber-900 flex items-center gap-2">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}
      {statusMsg && (
        <div className="mb-4 p-3.5 bg-emerald-50 border border-emerald-200 rounded-lg text-xs text-emerald-900 flex items-center justify-between gap-2">
          <span>{statusMsg}</span>
          <button type="button" onClick={() => setStatusMsg(null)} className="text-emerald-700 font-bold">
            ×
          </button>
        </div>
      )}

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-5">
        <div className="bg-white rounded-xl border border-gray-200 p-4">
          <span className="text-[11px] uppercase font-semibold text-gray-500">Tracked Leads</span>
          <p className="text-2xl font-bold font-mono text-gray-900 mt-1">{leads.length}</p>
        </div>
        <div className="bg-white rounded-xl border border-gray-200 p-4">
          <span className="text-[11px] uppercase font-semibold text-gray-500">Campaign Spend</span>
          <p className="text-2xl font-bold font-mono text-primary-950 mt-1">
            ₹{totalSpend.toLocaleString('en-IN')}
          </p>
        </div>
        <div className="bg-white rounded-xl border border-gray-200 p-4">
          <span className="text-[11px] uppercase font-semibold text-gray-500">Referral Partners</span>
          <p className="text-2xl font-bold font-mono text-gray-900 mt-1">{partners.length}</p>
        </div>
        <div className="bg-white rounded-xl border border-gray-200 p-4">
          <span className="text-[11px] uppercase font-semibold text-gray-500">Commissions Logged</span>
          <p className="text-2xl font-bold font-mono text-amber-800 mt-1">
            ₹{totalCommissions.toLocaleString('en-IN')}
          </p>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap items-center gap-1 bg-gray-100 p-1 rounded-lg mb-5 w-fit">
        <button
          type="button"
          onClick={() => setActiveTab('attribution')}
          className={`px-3.5 py-2 text-xs font-semibold rounded-md inline-flex items-center gap-1.5 ${
            activeTab === 'attribution' ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-600'
          }`}
        >
          <Megaphone className="h-3.5 w-3.5" />
          Lead Source ROI & Campaigns
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('referrals')}
          className={`px-3.5 py-2 text-xs font-semibold rounded-md inline-flex items-center gap-1.5 ${
            activeTab === 'referrals' ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-600'
          }`}
        >
          <Users className="h-3.5 w-3.5" />
          Referral Partners ({partners.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('automations')}
          className={`px-3.5 py-2 text-xs font-semibold rounded-md inline-flex items-center gap-1.5 ${
            activeTab === 'automations' ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-600'
          }`}
        >
          <Bot className="h-3.5 w-3.5" />
          Automations & WhatsApp API
        </button>
      </div>

      {/* 1. Attribution & Campaigns */}
      {activeTab === 'attribution' && (
        <div className="space-y-6">
          <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
            <div className="px-4 py-3 border-b border-gray-200">
              <h3 className="text-sm font-bold text-gray-900">Lead Source Attribution & ROI</h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-gray-50 text-[11px] uppercase text-gray-500 border-b">
                  <tr>
                    <th className="py-2.5 px-3">Source Channel</th>
                    <th className="py-2.5 px-3 text-right">Leads</th>
                    <th className="py-2.5 px-3 text-right">Won</th>
                    <th className="py-2.5 px-3 text-right">Conv %</th>
                    <th className="py-2.5 px-3 text-right">Spend (₹)</th>
                    <th className="py-2.5 px-3 text-right">CPL</th>
                    <th className="py-2.5 px-3 text-right">Won Contract Value</th>
                    <th className="py-2.5 px-3 text-right">ROI %</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {attributionRows.map((row) => (
                    <tr key={row.channel} className="hover:bg-gray-50/50">
                      <td className="py-2.5 px-3 font-semibold text-gray-900">{row.channel}</td>
                      <td className="py-2.5 px-3 text-right font-mono">{row.leadsCount}</td>
                      <td className="py-2.5 px-3 text-right font-mono font-semibold text-emerald-700">{row.wonCount}</td>
                      <td className="py-2.5 px-3 text-right font-mono">{row.conversionRatePct}%</td>
                      <td className="py-2.5 px-3 text-right font-mono">
                        ₹{row.spendAmount.toLocaleString('en-IN')}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono text-gray-600">
                        {row.costPerLead !== null ? `₹${row.costPerLead.toLocaleString('en-IN')}` : 'Organic'}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono font-bold text-primary-950">
                        ₹{row.attributedWonValue.toLocaleString('en-IN')}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono font-bold">
                        {row.roiPct !== null ? `${row.roiPct}%` : '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
            <div className="px-4 py-3 border-b border-gray-200 flex items-center justify-between">
              <h3 className="text-sm font-bold text-gray-900">Marketing Campaigns ({campaigns.length})</h3>
            </div>
            {campaigns.length === 0 ? (
              <div className="p-6 text-center text-xs text-gray-400">
                No paid campaigns logged yet. All leads without paid spend are tracked as organic.
              </div>
            ) : (
              <div className="divide-y divide-gray-100 text-xs">
                {campaigns.map((c) => (
                  <div key={c.id} className="p-3.5 flex items-center justify-between">
                    <div>
                      <p className="font-bold text-gray-900">{c.name}</p>
                      <p className="text-gray-500">
                        {c.channel} · Started {new Date(c.period_start).toLocaleDateString('en-IN')} · Target: {c.leads_target} leads
                      </p>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="font-mono font-bold text-gray-900">
                        ₹{Number(c.budget_spent).toLocaleString('en-IN')}
                      </span>
                      {canToggleAutomations && (
                        <button
                          type="button"
                          onClick={async () => {
                            await deleteMarketingCampaign(c.id)
                            await reloadAll()
                          }}
                          className="p-1 text-gray-400 hover:text-red-600"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* 2. Referrals & Commissions */}
      {activeTab === 'referrals' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
            <div className="px-4 py-3 border-b border-gray-200">
              <h3 className="text-sm font-bold text-gray-900">Referral Partners ({partners.length})</h3>
            </div>
            {partners.length === 0 ? (
              <div className="p-8 text-center text-xs text-gray-400">No referral partners added yet.</div>
            ) : (
              <div className="divide-y divide-gray-100 text-xs">
                {partners.map((p) => (
                  <div key={p.id} className="p-3.5 flex items-center justify-between">
                    <div>
                      <p className="font-bold text-gray-900">{p.partner_name}</p>
                      <p className="text-gray-500">
                        {p.partner_type} · {p.phone} · Default {p.default_commission_pct}%
                      </p>
                    </div>
                    {canManageCommissions && (
                      <button
                        type="button"
                        onClick={() => {
                          setCmPartnerId(p.id)
                          setCmPct(String(p.default_commission_pct))
                          setShowCommModal(true)
                        }}
                        className="px-2.5 py-1 rounded bg-amber-50 text-amber-900 border border-amber-200 font-semibold hover:bg-amber-100"
                      >
                        Log Commission
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
            <div className="px-4 py-3 border-b border-gray-200">
              <h3 className="text-sm font-bold text-gray-900">Partner Commission Payouts ({commissions.length})</h3>
            </div>
            {commissions.length === 0 ? (
              <div className="p-8 text-center text-xs text-gray-400">No referral commissions logged yet.</div>
            ) : (
              <div className="divide-y divide-gray-100 text-xs">
                {commissions.map((cm) => (
                  <div key={cm.id} className="p-3.5 flex items-center justify-between gap-2">
                    <div>
                      <p className="font-bold text-gray-900">
                        {cm.partner?.partner_name || 'Partner'} ·{' '}
                        <span className="font-mono">₹{Number(cm.commission_amount).toLocaleString('en-IN')}</span>
                      </p>
                      <p className="text-gray-500">
                        {cm.commission_pct}% {cm.project ? `on ${cm.project.project_code}` : ''}
                      </p>
                    </div>
                    {canManageCommissions ? (
                      <select
                        value={cm.status}
                        onChange={async (e) => {
                          await updateCommissionStatus(cm.id, e.target.value as CommissionStatus)
                          await reloadAll()
                        }}
                        className="rounded border border-gray-300 px-2 py-1 text-xs bg-white"
                      >
                        {COMMISSION_STATUSES.map((st) => (
                          <option key={st} value={st}>
                            {st}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <span className="px-2 py-0.5 rounded-full bg-gray-100">{cm.status}</span>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* 3. Automations & WhatsApp Readiness */}
      {activeTab === 'automations' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
            <div className="px-4 py-3 border-b border-gray-200">
              <h3 className="text-sm font-bold text-gray-900">Workflow Automation Rules</h3>
            </div>
            <div className="divide-y divide-gray-100 text-xs">
              {rules.map((r) => (
                <div key={r.id} className="p-4 flex items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-gray-900">{r.name}</span>
                      {r.requires_human_approval && (
                        <span className="text-[10px] font-semibold bg-amber-50 text-amber-800 border border-amber-200 px-2 py-0.5 rounded-full">
                          Human Approval Required
                        </span>
                      )}
                    </div>
                    <p className="text-gray-600 mt-1">{r.action_description}</p>
                    <p className="text-[11px] text-gray-400 font-mono mt-0.5">Trigger: {r.trigger_event}</p>
                  </div>
                  <button
                    type="button"
                    disabled={!canToggleAutomations}
                    onClick={async () => {
                      await toggleAutomationRule(r.id, !r.is_enabled)
                      await reloadAll()
                    }}
                    className={`px-3 py-1 rounded-full text-[11px] font-semibold border shrink-0 ${
                      r.is_enabled
                        ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                        : 'bg-gray-100 text-gray-500 border-gray-200'
                    }`}
                  >
                    {r.is_enabled ? 'Enabled' : 'Paused'}
                  </button>
                </div>
              ))}
            </div>
          </div>

          <div className="bg-white rounded-xl border border-gray-200 p-5 space-y-4">
            <div>
              <h3 className="text-sm font-bold text-gray-900 flex items-center gap-2">
                <MessageSquare className="h-4 w-4 text-emerald-700" />
                WhatsApp Cloud API Approval Queue
              </h3>
              <p className="text-xs text-gray-500">
                Draft outbound client messages or review AI-proposed reminders. Explicit human click required to dispatch.
              </p>
            </div>

            {canManageMarketing && (
              <form onSubmit={handleQueueWhatsApp} className="space-y-2.5 bg-gray-50 p-3.5 rounded-lg border border-gray-200 text-xs">
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    required
                    value={waPhone}
                    onChange={(e) => setWaPhone(e.target.value)}
                    placeholder="Phone (10 digits / +91) *"
                    className="px-2.5 py-1.5 bg-white border border-gray-300 rounded"
                  />
                  <input
                    type="text"
                    value={waName}
                    onChange={(e) => setWaName(e.target.value)}
                    placeholder="Recipient Name"
                    className="px-2.5 py-1.5 bg-white border border-gray-300 rounded"
                  />
                </div>
                <textarea
                  rows={2}
                  required
                  value={waBody}
                  onChange={(e) => setWaBody(e.target.value)}
                  placeholder="Draft WhatsApp message body..."
                  className="w-full px-2.5 py-1.5 bg-white border border-gray-300 rounded"
                />
                <button
                  type="submit"
                  disabled={busy}
                  className="px-3 py-1.5 bg-primary-950 text-white rounded font-semibold inline-flex items-center gap-1"
                >
                  <Send className="h-3.5 w-3.5" />
                  Queue for Approval
                </button>
              </form>
            )}

            <div className="divide-y divide-gray-100 max-h-72 overflow-y-auto text-xs">
              {waLogs.length === 0 ? (
                <p className="text-gray-400 text-center py-6">No WhatsApp messages queued or received yet.</p>
              ) : (
                waLogs.map((w) => (
                  <div key={w.id} className="py-2.5 flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-gray-900">
                          {w.recipient_name || w.recipient_phone}
                        </span>
                        <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-gray-100 text-gray-700">
                          {w.status}
                        </span>
                      </div>
                      <p className="text-gray-600 mt-0.5">{w.message_body}</p>
                    </div>
                    {w.status === 'queued_pending_approval' && canManageMarketing && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => handleApproveWhatsApp(w.id)}
                        className="px-2.5 py-1 bg-emerald-600 text-white rounded font-semibold inline-flex items-center gap-1 shrink-0 hover:bg-emerald-700"
                      >
                        <Check className="h-3 w-3" />
                        Approve & Dispatch
                      </button>
                    )}
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* Campaign Modal */}
      {showCampaignModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50">
          <div className="bg-white rounded-xl shadow-xl max-w-md w-full p-6 space-y-4">
            <div className="flex items-center justify-between border-b pb-3">
              <h3 className="text-base font-bold text-gray-900">Add Marketing Campaign</h3>
              <button type="button" onClick={() => setShowCampaignModal(false)}>
                <X className="h-5 w-5 text-gray-400" />
              </button>
            </div>
            <form onSubmit={handleCreateCampaign} className="space-y-3 text-xs">
              <div>
                <label className="block font-medium text-gray-700 mb-1">Campaign Name *</label>
                <input type="text" required value={cName} onChange={(e) => setCName(e.target.value)} placeholder="e.g. Guwahati Turnkey Meta Ads Q4" className="w-full px-3 py-2 border border-gray-300 rounded-lg" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium text-gray-700 mb-1">Lead Source Channel</label>
                  <select value={cChannel} onChange={(e) => setCChannel(e.target.value)} className="w-full px-3 py-2 border border-gray-300 rounded-lg">
                    {LEAD_SOURCES.map((s) => <option key={s} value={s}>{s}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block font-medium text-gray-700 mb-1">Start Date</label>
                  <input type="date" value={cStart} onChange={(e) => setCStart(e.target.value)} className="w-full px-3 py-2 border border-gray-300 rounded-lg" />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium text-gray-700 mb-1">Spend Budget (₹)</label>
                  <input type="number" min="0" value={cSpend} onChange={(e) => setCSpend(e.target.value)} className="w-full px-3 py-2 border border-gray-300 rounded-lg font-mono" />
                </div>
                <div>
                  <label className="block font-medium text-gray-700 mb-1">Target Leads</label>
                  <input type="number" min="0" value={cTarget} onChange={(e) => setCTarget(e.target.value)} className="w-full px-3 py-2 border border-gray-300 rounded-lg font-mono" />
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-3 border-t">
                <button type="button" onClick={() => setShowCampaignModal(false)} className="px-3 py-2 border border-gray-300 rounded-lg">Cancel</button>
                <button type="submit" disabled={busy} className="px-4 py-2 bg-primary-950 text-white rounded-lg font-semibold">Save Campaign</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Partner Modal */}
      {showPartnerModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50">
          <div className="bg-white rounded-xl shadow-xl max-w-md w-full p-6 space-y-4">
            <div className="flex items-center justify-between border-b pb-3">
              <h3 className="text-base font-bold text-gray-900">Add Referral Partner</h3>
              <button type="button" onClick={() => setShowPartnerModal(false)}>
                <X className="h-5 w-5 text-gray-400" />
              </button>
            </div>
            <form onSubmit={handleCreatePartner} className="space-y-3 text-xs">
              <div>
                <label className="block font-medium text-gray-700 mb-1">Partner Name *</label>
                <input type="text" required value={rpName} onChange={(e) => setRpName(e.target.value)} className="w-full px-3 py-2 border border-gray-300 rounded-lg" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium text-gray-700 mb-1">Phone *</label>
                  <input type="text" required value={rpPhone} onChange={(e) => setRpPhone(e.target.value)} className="w-full px-3 py-2 border border-gray-300 rounded-lg" />
                </div>
                <div>
                  <label className="block font-medium text-gray-700 mb-1">Partner Type</label>
                  <select value={rpType} onChange={(e) => setRpType(e.target.value as ReferralPartnerType)} className="w-full px-3 py-2 border border-gray-300 rounded-lg">
                    {REFERRAL_PARTNER_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium text-gray-700 mb-1">Default Commission (%)</label>
                  <input type="number" min="0" max="50" step="0.25" value={rpPct} onChange={(e) => setRpPct(e.target.value)} className="w-full px-3 py-2 border border-gray-300 rounded-lg font-mono" />
                </div>
                <div>
                  <label className="block font-medium text-gray-700 mb-1">UPI / Bank Details</label>
                  <input type="text" value={rpUpi} onChange={(e) => setRpUpi(e.target.value)} className="w-full px-3 py-2 border border-gray-300 rounded-lg" />
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-3 border-t">
                <button type="button" onClick={() => setShowPartnerModal(false)} className="px-3 py-2 border border-gray-300 rounded-lg">Cancel</button>
                <button type="submit" disabled={busy} className="px-4 py-2 bg-primary-950 text-white rounded-lg font-semibold">Save Partner</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Commission Modal */}
      {showCommModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50">
          <div className="bg-white rounded-xl shadow-xl max-w-md w-full p-6 space-y-4">
            <div className="flex items-center justify-between border-b pb-3">
              <h3 className="text-base font-bold text-gray-900">Record Referral Commission</h3>
              <button type="button" onClick={() => setShowCommModal(false)}>
                <X className="h-5 w-5 text-gray-400" />
              </button>
            </div>
            <form onSubmit={handleCreateCommission} className="space-y-3 text-xs">
              <div>
                <label className="block font-medium text-gray-700 mb-1">Referred Project *</label>
                <select required value={cmProjectId} onChange={(e) => setCmProjectId(e.target.value)} className="w-full px-3 py-2 border border-gray-300 rounded-lg">
                  <option value="">Select converted project...</option>
                  {projects.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.project_code} — {p.name} (₹{Number(p.contract_value).toLocaleString('en-IN')})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-medium text-gray-700 mb-1">Commission %</label>
                <input type="number" min="0" max="50" step="0.25" value={cmPct} onChange={(e) => setCmPct(e.target.value)} className="w-full px-3 py-2 border border-gray-300 rounded-lg font-mono" />
              </div>
              <div className="p-3 bg-amber-50 border border-amber-200 rounded-lg">
                Calculated Commission: <strong className="font-mono">₹{computedCommissionPreview.toLocaleString('en-IN')}</strong>
              </div>
              <div>
                <label className="block font-medium text-gray-700 mb-1">Notes</label>
                <input type="text" value={cmNotes} onChange={(e) => setCmNotes(e.target.value)} className="w-full px-3 py-2 border border-gray-300 rounded-lg" />
              </div>
              <div className="flex justify-end gap-2 pt-3 border-t">
                <button type="button" onClick={() => setShowCommModal(false)} className="px-3 py-2 border border-gray-300 rounded-lg">Cancel</button>
                <button type="submit" disabled={busy} className="px-4 py-2 bg-primary-950 text-white rounded-lg font-semibold">Record Commission</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  )
}
