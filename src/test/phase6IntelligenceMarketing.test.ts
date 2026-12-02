import { describe, expect, it } from 'vitest'
import {
  computeChannelAttribution,
  computeReferralCommissionAmount,
} from '../lib/marketingAnalytics'
import {
  buildGroundedAiReply,
  type HassanAiGroundedContext,
} from '../lib/hassanAiEngine'

describe('Phase 6: Marketing Attribution, CPL & ROI', () => {
  it('computes real Cost Per Lead, conversion %, and ROI without synthetic numbers', () => {
    const rows = computeChannelAttribution(
      [
        { lead_source: 'Website', status: 'Won', agreed_contract_value: 2500000 },
        { lead_source: 'Website', status: 'New Enquiry', agreed_contract_value: null },
        { lead_source: 'Social Media', status: 'Won', agreed_contract_value: 1000000 },
        { lead_source: 'Social Media', status: 'Lost', agreed_contract_value: null },
      ],
      [{ channel: 'Social Media', budget_spent: 50000 }]
    )

    const webRow = rows.find((r) => r.channel === 'Website')
    expect(webRow?.leadsCount).toBe(2)
    expect(webRow?.wonCount).toBe(1)
    expect(webRow?.costPerLead).toBeNull()
    expect(webRow?.attributedWonValue).toBe(2500000)

    const socialRow = rows.find((r) => r.channel === 'Social Media')
    expect(socialRow?.spendAmount).toBe(50000)
    expect(socialRow?.costPerLead).toBe(25000)
    expect(socialRow?.roiPct).toBe(1900)
  })

  it('computes referral commissions accurately', () => {
    expect(computeReferralCommissionAmount(3000000, 2.5)).toBe(75000)
  })
})

describe('Phase 6: Grounded Hassan AI & Human Approval Enforcement', () => {
  const baseContext: HassanAiGroundedContext = {
    generated_at: '2026-12-01T13:15:00Z',
    can_view_financials: false,
    counts: {
      total_leads: 10,
      won_leads: 3,
      active_projects: 4,
      delayed_projects_count: 1,
      overdue_tasks_count: 2,
      low_stock_count: 1,
    },
    financial_summary: null,
    open_leads: [
      {
        id: 'lead-1',
        name: 'Arup Kalita',
        phone: '9864011122',
        service_category: 'Turnkey',
        lead_source: 'Website',
        status: 'New Enquiry',
        assigned_to: null,
        created_at: '2026-12-01T10:00:00Z',
      },
    ],
    delayed_projects: [
      {
        id: 'proj-1',
        project_code: 'HC-2026-001',
        name: 'Beltola Residence',
        status: 'In Progress',
        progress_pct: 40,
        planned_completion_date: '2026-11-15',
      },
    ],
    overdue_tasks: [
      {
        id: 'task-1',
        title: 'Plinth Inspection',
        due_date: '2026-11-28',
        priority: 'High',
        project_code: 'HC-2026-001',
        project_name: 'Beltola Residence',
      },
    ],
    low_stock_materials: [
      {
        id: 'mat-1',
        sku: 'MAT-001',
        name: 'OPC 53 Cement',
        current_stock: 15,
        reorder_level: 25,
        unit: 'bags',
      },
    ],
    due_invoices: [],
  }

  it('refuses financial figures when RBAC restricts financial visibility', () => {
    const reply = buildGroundedAiReply('Show our earned revenue and client advances', baseContext)
    expect(reply.answer).toContain('Financial Restriction')
    expect(reply.proposedActions).toHaveLength(0)
  })

  it('cites grounded database figures and requires human approval on every action proposal', () => {
    const finContext: HassanAiGroundedContext = {
      ...baseContext,
      can_view_financials: true,
      financial_summary: {
        gross_cash_collected: 1500000,
        client_advance_liability: 900000,
        earned_revenue: 600000,
        site_expenses: 450000,
        billed_receivables: 250000,
      },
      due_invoices: [
        {
          id: 'inv-9',
          invoice_number: 'INV-HC-202612-109',
          due_date: '2026-11-30',
          customer_id: 'cust-1',
          balance_due: 250000,
          customer_name: 'Bikash Sharma',
          customer_phone: '9864099887',
          project_code: 'HC-2026-001',
        },
      ],
    }

    const reply = buildGroundedAiReply('Give me today’s executive summary', finContext)
    expect(reply.answer).toContain('9,00,000')
    expect(reply.answer).toContain('6,00,000')
    expect(reply.answer).toContain('HC-2026-001')
    expect(reply.answer).toContain('OPC 53 Cement')
    expect(reply.proposedActions.length).toBeGreaterThanOrEqual(2)
    expect(reply.proposedActions.every((a) => a.requiresHumanApproval === true)).toBe(true)
  })
})
