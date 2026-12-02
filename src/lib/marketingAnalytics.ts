import type { Lead } from '../types/lead'
import type { MarketingCampaign } from '../types/marketing'

function round2(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100
}

export interface ChannelAttributionRow {
  channel: string
  leadsCount: number
  wonCount: number
  conversionRatePct: number
  spendAmount: number
  costPerLead: number | null
  attributedWonValue: number
  roiPct: number | null
}

/**
 * Computes real lead attribution, Cost Per Lead (CPL), and ROI per marketing channel.
 */
export function computeChannelAttribution(
  leads: Pick<Lead, 'lead_source' | 'status' | 'agreed_contract_value'>[],
  campaigns: Pick<MarketingCampaign, 'channel' | 'budget_spent'>[]
): ChannelAttributionRow[] {
  const channelSet = new Set<string>()
  leads.forEach((l) => channelSet.add(l.lead_source || 'Other'))
  campaigns.forEach((c) => channelSet.add(c.channel || 'Other'))

  const rows: ChannelAttributionRow[] = []

  for (const channel of channelSet) {
    const chLeads = leads.filter((l) => (l.lead_source || 'Other') === channel)
    const chWon = chLeads.filter((l) => l.status === 'Won')
    const chCampaigns = campaigns.filter((c) => (c.channel || 'Other') === channel)

    const leadsCount = chLeads.length
    const wonCount = chWon.length
    const conversionRatePct =
      leadsCount > 0 ? Math.round((wonCount / leadsCount) * 100) : 0

    const spendAmount = round2(
      chCampaigns.reduce((sum, c) => sum + Number(c.budget_spent || 0), 0)
    )

    const costPerLead =
      spendAmount > 0 && leadsCount > 0 ? round2(spendAmount / leadsCount) : null

    const attributedWonValue = round2(
      chWon.reduce((sum, l) => sum + Number(l.agreed_contract_value || 0), 0)
    )

    const roiPct =
      spendAmount > 0
        ? Math.round(((attributedWonValue - spendAmount) / spendAmount) * 100)
        : null

    rows.push({
      channel,
      leadsCount,
      wonCount,
      conversionRatePct,
      spendAmount,
      costPerLead,
      attributedWonValue,
      roiPct,
    })
  }

  return rows.sort((a, b) => {
    if (b.attributedWonValue !== a.attributedWonValue) {
      return b.attributedWonValue - a.attributedWonValue
    }
    return b.leadsCount - a.leadsCount
  })
}

export function computeReferralCommissionAmount(
  contractValue: number,
  commissionPct: number
): number {
  const base = Math.max(0, Number(contractValue) || 0)
  const pct = Math.max(0, Number(commissionPct) || 0)
  return round2((base * pct) / 100)
}
