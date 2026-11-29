// Scenario compare (the pricing simulator, part of Pillar 3): four pricing models on the same customers.
// All prices here are ILLUSTRATIVE.
import type { Account } from '../domain/types'
import { grossMargin, type AccountEcon } from './margin'

export type ModelId = 'seat' | 'hybrid' | 'usage' | 'tiers'
export interface PricingModel { id: ModelId; label: string; blurb: string; price: (e: AccountEcon) => number }

const TIERS = [
  { upTo: 1000, price: 20 },
  { upTo: 3000, price: 50 },
  { upTo: 10000, price: 150 },
  { upTo: 30000, price: 400 },
]
const TIER_OVERAGE = 0.02

export const PRICING_MODELS: PricingModel[] = [
  { id: 'hybrid', label: 'Seat + credits + overage', blurb: 'Today: plan fee with included credits, overage beyond (Max unlimited).', price: (e) => e.revenue },
  { id: 'seat', label: 'Per seat', blurb: '$30 per seat a month, unlimited use.', price: (e) => 30 * e.seats },
  { id: 'usage', label: 'Pure usage', blurb: '$0.025 per credit, no fee.', price: (e) => 0.025 * e.credits },
  {
    id: 'tiers', label: 'Tiers', blurb: '1k / 3k / 10k / 30k credit bundles at $20 / $50 / $150 / $400, then $0.02 a credit.',
    price: (e) => {
      const t = TIERS.find((x) => e.credits <= x.upTo)
      return t ? t.price : TIERS[TIERS.length - 1].price + (e.credits - TIERS[TIERS.length - 1].upTo) * TIER_OVERAGE
    },
  },
]

export type Segment = 'light' | 'regular' | 'heavy' | 'agent'
export const SEGMENTS: { id: Segment; label: string }[] = [
  { id: 'light', label: 'Light (< 1k credits)' },
  { id: 'regular', label: 'Regular (1k–5k)' },
  { id: 'heavy', label: 'Heavy (> 5k)' },
  { id: 'agent', label: 'Agent-heavy (agents ≥ 50% of cost)' },
]
export function segmentOf(e: AccountEcon): Segment {
  if (e.agentShare >= 0.5) return 'agent'
  return e.credits < 1000 ? 'light' : e.credits <= 5000 ? 'regular' : 'heavy'
}

export interface SegmentResult { segment: Segment; accounts: number; revenue: number; vsToday: number; winners: number; losers: number }
export interface ScenarioResult {
  model: PricingModel
  revenue: number
  cost: number
  margin: number
  /** Accounts paying ≥ 5% less / more than today. */
  winners: number
  losers: number
  segments: SegmentResult[]
  biggestLosers: { account: Account; today: number; then: number }[]
}

export function compareScenarios(econ: AccountEcon[]): ScenarioResult[] {
  const cost = econ.reduce((s, e) => s + e.cost, 0)
  return PRICING_MODELS.map((model) => {
    const priced = econ.map((e) => ({ e, today: e.revenue, then: model.price(e) }))
    const isWin = (p: { today: number; then: number }) => p.then < p.today * 0.95
    const isLose = (p: { today: number; then: number }) => p.then > p.today * 1.05
    const revenue = priced.reduce((s, p) => s + p.then, 0)
    return {
      model, revenue, cost, margin: grossMargin(revenue, cost),
      winners: priced.filter(isWin).length,
      losers: priced.filter(isLose).length,
      segments: SEGMENTS.map(({ id }) => {
        const ps = priced.filter((p) => segmentOf(p.e) === id)
        const today = ps.reduce((s, p) => s + p.today, 0)
        const rev = ps.reduce((s, p) => s + p.then, 0)
        return { segment: id, accounts: ps.length, revenue: rev, vsToday: today ? rev / today - 1 : 0, winners: ps.filter(isWin).length, losers: ps.filter(isLose).length }
      }),
      biggestLosers: priced.filter(isLose).sort((a, b) => b.then / b.today - a.then / a.today).slice(0, 5).map((p) => ({ account: p.e.account, today: p.today, then: p.then })),
    }
  })
}
