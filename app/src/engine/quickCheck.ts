// The first-screen check: does one AI action still make money at this credit price?
import { grossMargin } from './margin'

export interface QuickInput {
  credits: number // charged for one use
  creditPrice: number // $ a customer pays for one credit
  tokensIn: number
  tokensOut: number
  priceIn: number // $ per 1M tokens
  priceOut: number
  rise: number // model cost change, 0.2 = 20% more
  floor: number // lowest margin the team accepts, 0.6 = 60%
}
export interface QuickAnswer {
  ok: boolean
  revenue: number
  cost: number
  marginNow: number
  margin: number
  creditsNeeded: number
  increase: number // how much more a customer pays for the same use
  maxCost: number // the most one use may cost at today's credits
}

export function quickCheck(i: QuickInput): QuickAnswer | null {
  const base = (i.tokensIn * i.priceIn + i.tokensOut * i.priceOut) / 1e6
  const revenue = i.credits * i.creditPrice
  if (!(revenue > 0) || !(base > 0) || i.floor >= 1 || i.floor < 0) return null
  const cost = base * (1 + i.rise)
  const margin = grossMargin(revenue, cost)
  const creditsNeeded = Math.max(i.credits, Math.ceil(cost / (1 - i.floor) / i.creditPrice - 1e-9))
  return { ok: margin >= i.floor - 1e-9, revenue, cost, marginNow: grossMargin(revenue, base), margin, creditsNeeded, increase: creditsNeeded / i.credits - 1, maxCost: revenue * (1 - i.floor) }
}
