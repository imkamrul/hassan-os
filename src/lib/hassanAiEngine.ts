export interface GroundedOpenLead {
  id: string
  name: string
  phone: string
  service_category: string | null
  lead_source: string
  status: string
  assigned_to: string | null
  created_at: string
}

export interface GroundedDelayedProject {
  id: string
  project_code: string
  name: string
  status: string
  progress_pct: number
  planned_completion_date: string
}

export interface GroundedOverdueTask {
  id: string
  title: string
  due_date: string
  priority: string
  project_code: string
  project_name: string
}

export interface GroundedLowStockMaterial {
  id: string
  sku: string
  name: string
  current_stock: number
  reorder_level: number
  unit: string
}

export interface GroundedDueInvoice {
  id: string
  invoice_number: string
  due_date: string
  customer_id: string | null
  balance_due: number
  customer_name: string | null
  customer_phone: string | null
  project_code: string
}

export interface HassanAiGroundedContext {
  generated_at: string
  can_view_financials: boolean
  counts: {
    total_leads: number
    won_leads: number
    active_projects: number
    delayed_projects_count: number
    overdue_tasks_count: number
    low_stock_count: number
  }
  financial_summary: {
    gross_cash_collected: number
    client_advance_liability: number
    earned_revenue: number
    site_expenses: number
    billed_receivables: number
  } | null
  open_leads: GroundedOpenLead[]
  delayed_projects: GroundedDelayedProject[]
  overdue_tasks: GroundedOverdueTask[]
  low_stock_materials: GroundedLowStockMaterial[]
  due_invoices: GroundedDueInvoice[]
}

export type ProposedAiActionType =
  | 'CREATE_FOLLOWUP_FOR_LEAD'
  | 'QUEUE_WHATSAPP_INVOICE_REMINDER'

export interface ProposedAiAction {
  id: string
  actionType: ProposedAiActionType
  requiresHumanApproval: true
  title: string
  description: string
  targetLabel: string
  linkPath: string
  payload: Record<string, unknown>
}

export interface GroundedAiReply {
  answer: string
  citations: string[]
  proposedActions: ProposedAiAction[]
  snapshotTimestamp: string
}

function inr(n: number): string {
  return `₹${Number(n || 0).toLocaleString('en-IN')}`
}

/**
 * Generates strictly database-grounded responses from verified PostgreSQL snapshots.
 * Never fabricates numbers; any write/financial/messaging action requires explicit human approval.
 */
export function buildGroundedAiReply(
  query: string,
  ctx: HassanAiGroundedContext
): GroundedAiReply {
  const q = query.trim().toLowerCase()
  const citations: string[] = []
  const proposedActions: ProposedAiAction[] = []
  const sections: string[] = []

  const wantsFinance =
    q.includes('finance') ||
    q.includes('revenue') ||
    q.includes('advance') ||
    q.includes('profit') ||
    q.includes('expense') ||
    q.includes('invoice') ||
    q.includes('receivable') ||
    q.includes('due') ||
    q.includes('payment')

  const wantsProjects =
    q.includes('project') ||
    q.includes('delay') ||
    q.includes('task') ||
    q.includes('overdue') ||
    q.includes('site')

  const wantsStock =
    q.includes('stock') ||
    q.includes('inventory') ||
    q.includes('material') ||
    q.includes('cement') ||
    q.includes('reorder')

  const wantsLeads =
    q.includes('lead') ||
    q.includes('enquir') ||
    q.includes('follow') ||
    q.includes('sales') ||
    q.includes('assign')

  const wantsWhatsApp = q.includes('whatsapp') || q.includes('remind')

  const isGeneralBrief =
    !wantsFinance && !wantsProjects && !wantsStock && !wantsLeads && !wantsWhatsApp

  if (wantsFinance || isGeneralBrief) {
    if (!ctx.can_view_financials || !ctx.financial_summary) {
      if (wantsFinance) {
        sections.push(
          'Financial Restriction: Your current role does not have financial visibility in PostgreSQL RLS (`can_view_project_financials = false`). No financial totals are disclosed.'
        )
      }
    } else {
      const f = ctx.financial_summary
      const earnedProfit = f.earned_revenue - f.site_expenses
      sections.push(
        `Verified Accounting Position:\n• Client Advances Held (Liability): ${inr(f.client_advance_liability)}\n• Earned Revenue (Billed & Direct): ${inr(f.earned_revenue)} (Gross Cash In: ${inr(f.gross_cash_collected)})\n• Site Expenses: ${inr(f.site_expenses)}\n• Earned Net Margin: ${inr(earnedProfit)}\n• Unpaid Billed Receivables: ${inr(f.billed_receivables)}`
      )
      citations.push('Finance Ledger RPC (`invoices`, `payments`, `expenses`)')
    }
  }

  if (wantsFinance || wantsWhatsApp || isGeneralBrief) {
    if (ctx.can_view_financials && ctx.due_invoices.length > 0) {
      const lines = ctx.due_invoices
        .slice(0, 5)
        .map(
          (i) =>
            `• ${i.invoice_number} (${i.project_code}): ${inr(i.balance_due)} due ${i.due_date} — ${i.customer_name || 'Client'}`
        )
      sections.push(`Invoices Due / Overdue (${ctx.due_invoices.length}):\n${lines.join('\n')}`)
      citations.push('GST Invoices (`invoices`)')

      for (const inv of ctx.due_invoices.slice(0, 3)) {
        if (inv.customer_phone) {
          proposedActions.push({
            id: `wa-inv-${inv.id}`,
            actionType: 'QUEUE_WHATSAPP_INVOICE_REMINDER',
            requiresHumanApproval: true,
            title: `Draft WhatsApp Reminder for ${inv.invoice_number}`,
            description: `Queues a WhatsApp payment reminder for ${inr(inv.balance_due)} due on ${inv.due_date}. Requires your approval before queuing/dispatch.`,
            targetLabel: `${inv.customer_name || 'Client'} (${inv.customer_phone})`,
            linkPath: '/marketing',
            payload: {
              invoiceId: inv.id,
              invoiceNumber: inv.invoice_number,
              phone: inv.customer_phone,
              customerName: inv.customer_name || 'Client',
              balanceDue: inv.balance_due,
              dueDate: inv.due_date,
            },
          })
        }
      }
    } else if (wantsFinance && ctx.can_view_financials) {
      sections.push('Invoices Due: 0 unpaid invoices due within the next 3 days.')
    }
  }

  if (wantsProjects || isGeneralBrief) {
    sections.push(
      `Projects & Execution:\n• Active Sites: ${ctx.counts.active_projects}\n• Delayed Past Planned Date: ${ctx.counts.delayed_projects_count}\n• Overdue Tasks: ${ctx.counts.overdue_tasks_count}`
    )
    if (ctx.delayed_projects.length > 0) {
      sections.push(
        `Delayed Sites:\n${ctx.delayed_projects
          .slice(0, 4)
          .map(
            (p) =>
              `• ${p.project_code} (${p.name}) — ${p.progress_pct}% complete, planned ${p.planned_completion_date}`
          )
          .join('\n')}`
      )
    }
    if (ctx.overdue_tasks.length > 0) {
      sections.push(
        `Overdue Tasks:\n${ctx.overdue_tasks
          .slice(0, 4)
          .map((t) => `• ${t.project_code}: "${t.title}" (due ${t.due_date}, ${t.priority})`)
          .join('\n')}`
      )
    }
    citations.push('Projects & Tasks (`projects`, `project_tasks`)')
  }

  if (wantsStock || isGeneralBrief) {
    if (ctx.low_stock_materials.length === 0) {
      sections.push('Inventory Stock: All active materials are above reorder thresholds.')
    } else {
      sections.push(
        `Low-Stock Materials (${ctx.low_stock_materials.length}):\n${ctx.low_stock_materials
          .slice(0, 5)
          .map(
            (m) =>
              `• ${m.name} (${m.sku}): ${m.current_stock} ${m.unit} remaining (reorder at ${m.reorder_level} ${m.unit})`
          )
          .join('\n')}`
      )
    }
    citations.push('Inventory Store (`materials`)')
  }

  if (wantsLeads || isGeneralBrief) {
    const unassigned = ctx.open_leads.filter((l) => !l.assigned_to)
    sections.push(
      `CRM Lead Pipeline:\n• Total Leads Recorded: ${ctx.counts.total_leads} (${ctx.counts.won_leads} Won)\n• Recent Open Leads: ${ctx.open_leads.length} (${unassigned.length} unassigned)`
    )
    citations.push('CRM Leads (`leads`)')

    for (const lead of unassigned.slice(0, 3)) {
      proposedActions.push({
        id: `followup-${lead.id}`,
        actionType: 'CREATE_FOLLOWUP_FOR_LEAD',
        requiresHumanApproval: true,
        title: `Schedule Follow-up for ${lead.name}`,
        description: `Creates a Phone Call follow-up task for tomorrow (${lead.service_category || 'Construction'}) upon your explicit approval.`,
        targetLabel: `${lead.name} (${lead.phone})`,
        linkPath: '/follow-ups',
        payload: {
          leadId: lead.id,
          leadName: lead.name,
          phone: lead.phone,
        },
      })
    }
  }

  return {
    answer: sections.join('\n\n'),
    citations: Array.from(new Set(citations)),
    proposedActions,
    snapshotTimestamp: ctx.generated_at,
  }
}
