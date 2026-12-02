import { useState, useEffect, useCallback } from 'react'
import {
  Sparkles,
  Send,
  ShieldCheck,
  CheckCircle2,
  Database,
  RefreshCw,
  AlertCircle,
} from 'lucide-react'
import { PageHeader } from '../components/PageHeader'
import {
  buildGroundedAiReply,
  type HassanAiGroundedContext,
  type ProposedAiAction,
} from '../lib/hassanAiEngine'
import {
  executeApprovedAiAction,
  fetchHassanAiGroundedContext,
} from '../services/intelligenceService'

interface ChatTurn {
  id: string
  role: 'user' | 'assistant'
  text: string
  citations?: string[]
  proposedActions?: ProposedAiAction[]
  timestamp: string
}

const QUICK_PROMPTS = [
  'Give me today’s executive summary',
  'Show client advances vs earned revenue & receivables',
  'Which projects are delayed or have overdue tasks?',
  'Which materials are below reorder stock?',
  'Propose follow-ups for unassigned leads',
  'Draft WhatsApp reminders for overdue invoices',
]

function createTurnId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.floor(Math.random() * 1000)}`
}

function nowIso(): string {
  return new Date().toISOString()
}

export function HassanAIPage() {
  const [context, setContext] = useState<HassanAiGroundedContext | null>(null)
  const [loadingContext, setLoadingContext] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [promptInput, setPromptInput] = useState('')
  const [turns, setTurns] = useState<ChatTurn[]>([])
  const [approvedIds, setApprovedIds] = useState<Record<string, string>>({})
  const [executingId, setExecutingId] = useState<string | null>(null)

  const refreshSnapshot = useCallback(async () => {
    setLoadingContext(true)
    const res = await fetchHassanAiGroundedContext()
    if (res.data) setContext(res.data)
    setError(res.error)
    setLoadingContext(false)
  }, [])

  useEffect(() => {
    let cancelled = false
    fetchHassanAiGroundedContext().then((res) => {
      if (cancelled) return
      if (res.data) setContext(res.data)
      setError(res.error)
      setLoadingContext(false)
    })
    return () => {
      cancelled = true
    }
  }, [])

  function handleAsk(question: string) {
    const clean = question.trim()
    if (!clean || !context) return

    const userTurn: ChatTurn = {
      id: createTurnId('u'),
      role: 'user',
      text: clean,
      timestamp: nowIso(),
    }

    const reply = buildGroundedAiReply(clean, context)
    const aiTurn: ChatTurn = {
      id: createTurnId('a'),
      role: 'assistant',
      text: reply.answer,
      citations: reply.citations,
      proposedActions: reply.proposedActions,
      timestamp: reply.snapshotTimestamp,
    }

    setTurns((prev) => [...prev, userTurn, aiTurn])
    setPromptInput('')
  }

  async function handleApproveAction(action: ProposedAiAction) {
    setExecutingId(action.id)
    setError(null)
    const res = await executeApprovedAiAction(action)
    setExecutingId(null)
    if (res.error) {
      setError(res.error)
      return
    }
    if (res.data) {
      setApprovedIds((prev) => ({ ...prev, [action.id]: res.data! }))
      await refreshSnapshot()
    }
  }

  return (
    <>
      <PageHeader
        title="Hassan AI — Database-Grounded Assistant"
        description="100% RLS-verified PostgreSQL answers with zero fabricated figures. Human approval required before any write or messaging action."
      >
        <button
          type="button"
          onClick={refreshSnapshot}
          disabled={loadingContext}
          className="px-3.5 py-2 text-xs font-semibold text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 inline-flex items-center gap-1.5"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loadingContext ? 'animate-spin' : ''}`} />
          Refresh Live DB Snapshot
        </button>
      </PageHeader>

      {error && (
        <div className="mb-4 p-3.5 bg-amber-50 border border-amber-200 rounded-lg text-xs text-amber-900 flex items-center gap-2">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left: Live Grounded Telemetry */}
        <div className="bg-white rounded-xl border border-gray-200 p-5 space-y-4 h-fit">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-gray-900 flex items-center gap-2">
              <Database className="h-4 w-4 text-primary-700" />
              Verified Live Context
            </h2>
            <span className="text-[10px] font-semibold bg-emerald-50 text-emerald-800 px-2 py-0.5 rounded-full">
              Zero Hallucination
            </span>
          </div>

          {context ? (
            <div className="space-y-2 text-xs">
              <div className="flex justify-between py-1 border-b border-gray-100">
                <span className="text-gray-500">Active Projects</span>
                <span className="font-mono font-bold">{context.counts.active_projects}</span>
              </div>
              <div className="flex justify-between py-1 border-b border-gray-100">
                <span className="text-gray-500">Delayed Projects</span>
                <span className="font-mono font-bold text-amber-700">
                  {context.counts.delayed_projects_count}
                </span>
              </div>
              <div className="flex justify-between py-1 border-b border-gray-100">
                <span className="text-gray-500">Overdue Tasks</span>
                <span className="font-mono font-bold text-rose-700">
                  {context.counts.overdue_tasks_count}
                </span>
              </div>
              <div className="flex justify-between py-1 border-b border-gray-100">
                <span className="text-gray-500">Low-Stock Alerts</span>
                <span className="font-mono font-bold text-amber-700">
                  {context.counts.low_stock_count}
                </span>
              </div>
              <div className="flex justify-between py-1 border-b border-gray-100">
                <span className="text-gray-500">Leads (Won / Total)</span>
                <span className="font-mono font-bold">
                  {context.counts.won_leads} / {context.counts.total_leads}
                </span>
              </div>
              {context.can_view_financials && context.financial_summary ? (
                <>
                  <div className="flex justify-between py-1 border-b border-gray-100">
                    <span className="text-gray-500">Client Advances (Liability)</span>
                    <span className="font-mono font-bold text-amber-800">
                      ₹{Number(context.financial_summary.client_advance_liability).toLocaleString('en-IN')}
                    </span>
                  </div>
                  <div className="flex justify-between py-1">
                    <span className="text-gray-500">Earned Revenue</span>
                    <span className="font-mono font-bold text-emerald-700">
                      ₹{Number(context.financial_summary.earned_revenue).toLocaleString('en-IN')}
                    </span>
                  </div>
                </>
              ) : (
                <div className="p-2.5 bg-gray-50 border border-gray-200 rounded-lg text-[11px] text-gray-500 flex items-center gap-1.5">
                  <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
                  Financial metrics gated by PostgreSQL RBAC.
                </div>
              )}
            </div>
          ) : (
            <p className="text-xs text-gray-400">Loading verified PostgreSQL snapshot...</p>
          )}

          <div className="pt-2 border-t border-gray-100 space-y-2">
            <p className="text-[11px] font-bold uppercase tracking-wider text-gray-500">
              Quick Verified Prompts
            </p>
            <div className="flex flex-col gap-1.5">
              {QUICK_PROMPTS.map((qp) => (
                <button
                  key={qp}
                  type="button"
                  disabled={!context}
                  onClick={() => handleAsk(qp)}
                  className="text-left text-xs px-3 py-2 rounded-lg bg-gray-50 hover:bg-primary-50 hover:text-primary-950 border border-gray-200 transition-colors disabled:opacity-50"
                >
                  {qp}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Right: Grounded Assistant Chat & Human Approval Proposals */}
        <div className="lg:col-span-2 bg-white rounded-xl border border-gray-200 flex flex-col min-h-[540px]">
          <div className="px-5 py-3.5 border-b border-gray-200 bg-gray-50 rounded-t-xl flex items-center justify-between">
            <span className="text-xs font-bold text-gray-800 flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-primary-700" />
              Hassan OS Intelligence Console
            </span>
            <span className="text-[11px] text-gray-500">Human Approval Enforced for Writes</span>
          </div>

          <div className="flex-1 p-5 space-y-4 overflow-y-auto max-h-[480px]">
            {turns.length === 0 ? (
              <div className="py-12 text-center space-y-2">
                <Sparkles className="h-8 w-8 text-primary-700 mx-auto" />
                <p className="text-sm font-semibold text-gray-800">Ask anything about Hassan Construction operations</p>
                <p className="text-xs text-gray-500 max-w-md mx-auto">
                  All figures come exclusively from your live PostgreSQL workspace via RLS (`get_hassan_ai_grounded_context`). Pick a prompt or type below.
                </p>
              </div>
            ) : (
              turns.map((turn) => (
                <div
                  key={turn.id}
                  className={`flex flex-col ${turn.role === 'user' ? 'items-end' : 'items-start'}`}
                >
                  <div
                    className={`max-w-[92%] rounded-xl px-4 py-3 text-xs whitespace-pre-wrap leading-relaxed ${
                      turn.role === 'user'
                        ? 'bg-primary-950 text-white'
                        : 'bg-gray-50 border border-gray-200 text-gray-800'
                    }`}
                  >
                    {turn.text}
                    {turn.citations && turn.citations.length > 0 && (
                      <div className="mt-2 pt-2 border-t border-gray-200 text-[10px] text-gray-500">
                        Verified Sources: {turn.citations.join(' · ')}
                      </div>
                    )}
                  </div>

                  {turn.proposedActions && turn.proposedActions.length > 0 && (
                    <div className="mt-2 space-y-2 w-full max-w-[92%]">
                      {turn.proposedActions.map((act) => {
                        const completedMsg = approvedIds[act.id]
                        return (
                          <div
                            key={act.id}
                            className="p-3 rounded-xl border border-amber-200 bg-amber-50/70 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
                          >
                            <div>
                              <div className="flex items-center gap-1.5 font-bold text-amber-950">
                                <ShieldCheck className="h-4 w-4 text-amber-700" />
                                {act.title}
                              </div>
                              <p className="text-amber-900 mt-0.5">{act.description}</p>
                              <p className="text-[11px] text-amber-700 mt-0.5">Target: {act.targetLabel}</p>
                            </div>
                            {completedMsg ? (
                              <span className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-100 text-emerald-800 font-semibold shrink-0">
                                <CheckCircle2 className="h-3.5 w-3.5" />
                                Executed
                              </span>
                            ) : (
                              <button
                                type="button"
                                disabled={executingId === act.id}
                                onClick={() => handleApproveAction(act)}
                                className="px-3.5 py-2 bg-primary-950 text-white rounded-lg font-semibold hover:bg-primary-900 shrink-0 disabled:opacity-50"
                              >
                                {executingId === act.id ? 'Executing...' : 'Approve & Execute'}
                              </button>
                            )}
                          </div>
                        )
                      })}
                    </div>
                  )}
                </div>
              ))
            )}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault()
              handleAsk(promptInput)
            }}
            className="p-3 border-t border-gray-200 flex items-center gap-2"
          >
            <input
              type="text"
              value={promptInput}
              onChange={(e) => setPromptInput(e.target.value)}
              placeholder="Ask about advances, delayed sites, low stock, or request action proposals..."
              className="flex-1 px-3.5 py-2.5 border border-gray-300 rounded-lg text-xs focus:outline-none focus:ring-2 focus:ring-primary-950"
            />
            <button
              type="submit"
              disabled={!context || !promptInput.trim()}
              className="px-4 py-2.5 bg-primary-950 text-white rounded-lg text-xs font-semibold hover:bg-primary-900 inline-flex items-center gap-1.5 disabled:opacity-40"
            >
              <Send className="h-3.5 w-3.5" />
              Query
            </button>
          </form>
        </div>
      </div>
    </>
  )
}
