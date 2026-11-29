// Rate proposals: restore the margin floor for one action, and show the trade-off
// between a rate change and routing to a cheaper model (with a quality score).
import { CREDIT_LADDER, MODELS, PLAN_IDS, floorAt, rateAt, routeAt, valueAt, type Overrides, type RoutingPolicy } from '../config/config'
import type { ActionId, Dataset, ModelTier } from '../domain/types'
import { grossMargin, partCost, partCredits, partsOf, creditValue, type Ctx } from './margin'
import { CURRENT } from './radar'

/** Proposed changes take effect on this date (the next billing month). */
export const PROPOSAL_DATE = '2026-12-01'

export interface RateOption {
  id: 'rate' | 'route' | 'route_rate'
  label: string
  rate: number
  oldRate: number
  routing: RoutingPolicy
  margin: number
  quality: number
  oldQuality: number
  /** Price change for the customer, as a share (0.33 = +33%). */
  priceChange: number
  restoresFloor: boolean
  overrides: Overrides
}

export interface ActionReview {
  action: ActionId
  floor: number
  /** Margin today (current routing, current rate, current costs). */
  margin: number
  quality: number
  rate: number
  options: RateOption[]
}

const ver = (value: unknown, date = PROPOSAL_DATE) => [{ effectiveFrom: date, value, note: 'Proposed' }]

/** Overrides that set one credit rate for an action on every tier, and optionally a routing policy. */
export function actionOverrides(a: ActionId, rate: number, routing?: RoutingPolicy, date = PROPOSAL_DATE): Overrides {
  const o: Overrides = {}
  for (const m of MODELS) o[`rate:${a}:${m.id}`] = ver(rate, date)
  if (routing) o[`route:${a}`] = ver(routing, date)
  return o
}

/** Highest floor of any plan: an action's rate must clear every plan's floor. */
export const actionFloor = (date = PROPOSAL_DATE, o?: Overrides) => Math.max(...PLAN_IDS.map((p) => floorAt(p, date, o)))

const evCache = new WeakMap<Dataset, Map<ActionId, Dataset['events']>>()
/** The current window's events for one action (cached: proposals price them many times). */
function windowEvents(ds: Dataset, a: ActionId) {
  let m = evCache.get(ds)
  if (!m) evCache.set(ds, (m = new Map()))
  let evs = m.get(a)
  if (!evs) m.set(a, (evs = ds.events.filter((e) => e.action === a && e.date >= CURRENT.from && e.date <= CURRENT.to)))
  return evs
}

/** Blended margin and quality of one action over the current window, priced as if on `ctx.asIf`. */
export function actionEconomics(ds: Dataset, a: ActionId, ctx: Ctx): { margin: number; quality: number; calls: number; costPerCall: number } {
  let rev = 0, cost = 0, q = 0, calls = 0
  const d = ctx.asIf ?? PROPOSAL_DATE
  const planOf = new Map(ds.accounts.map((x) => [x.id, x.plan]))
  for (const ev of windowEvents(ds, a)) {
    const cv = creditValue(planOf.get(ev.accountId)!, d, ctx.overrides)
    for (const p of partsOf(ev, { ...ctx, asIf: d })) {
      rev += partCredits(a, p, d, ctx.overrides) * cv
      cost += partCost(a, p, d, ctx.overrides)
      q += p.short * qualityOf(a, p.model, 'short', d, ctx.overrides) + p.long * qualityOf(a, p.model, 'long', d, ctx.overrides)
      calls += p.short + p.long
    }
  }
  return { margin: grossMargin(rev, cost), quality: calls ? q / calls : qualityOf(a, routeAt(a, d, ctx.overrides).default, 'long', d), calls, costPerCall: calls ? cost / calls : 0 }
}

export function qualityOf(a: ActionId, m: ModelTier, size: 'short' | 'long', date: string, o?: Overrides): number {
  if (size === 'short' && a === 'research_report' && m === 'medium') return valueAt('quality:research_report:medium:short', date, o)
  return valueAt(`quality:${a}:${m}`, date, o)
}

/** Smallest rate on the credit ladder (≥ the current rate) whose margin clears the floor, or null. */
function ladderRate(ds: Dataset, a: ActionId, routing: RoutingPolicy | undefined, floor: number, base?: Overrides): { rate: number; margin: number } | null {
  const cur = rateAt(a, routeAt(a, PROPOSAL_DATE, base).default, PROPOSAL_DATE, base)
  for (const r of CREDIT_LADDER.filter((x) => x >= cur)) {
    const m = actionEconomics(ds, a, { asIf: PROPOSAL_DATE, overrides: { ...base, ...actionOverrides(a, r, routing) } }).margin
    if (m >= floor) return { rate: r, margin: m }
  }
  return null
}

/** Cheaper routings worth trying: send short queries (research) or all calls one tier down. */
function cheaperRoutings(a: ActionId, current: RoutingPolicy): RoutingPolicy[] {
  const tiers: ModelTier[] = ['small', 'medium', 'large']
  const i = tiers.indexOf(current.default)
  if (i === 0) return []
  const down = tiers[i - 1]
  return a === 'research_report' ? [{ default: current.default, short: down }] : [{ default: down }]
}

/** Review one action: today's margin vs the floor, plus rate-only, route-only and route + rate options. */
export function reviewAction(ds: Dataset, a: ActionId, base?: Overrides): ActionReview {
  const floor = actionFloor(PROPOSAL_DATE, base)
  const routing = routeAt(a, PROPOSAL_DATE, base)
  const rate = rateAt(a, routing.default, PROPOSAL_DATE, base)
  const now = actionEconomics(ds, a, { asIf: PROPOSAL_DATE, overrides: base })
  const options: RateOption[] = []
  const mk = (id: RateOption['id'], label: string, r: number, pol: RoutingPolicy): RateOption => {
    const overrides = actionOverrides(a, r, id === 'rate' ? undefined : pol)
    const e = actionEconomics(ds, a, { asIf: PROPOSAL_DATE, overrides: { ...base, ...overrides } })
    return { id, label, rate: r, oldRate: rate, routing: pol, margin: e.margin, quality: e.quality, oldQuality: now.quality, priceChange: r / rate - 1, restoresFloor: e.margin >= floor, overrides }
  }
  // Nothing to propose while the action clears its floor.
  if (now.margin >= floor) return { action: a, floor, margin: now.margin, quality: now.quality, rate, options }
  const rateOnly = ladderRate(ds, a, undefined, floor, base)
  if (rateOnly) options.push(mk('rate', `Raise ${rate} → ${rateOnly.rate} credits`, rateOnly.rate, routing))
  for (const pol of cheaperRoutings(a, routing)) {
    const what = pol.short ? `short queries to ${pol.short}` : `to ${pol.default}`
    options.push(mk('route', `Route ${what}`, rate, pol))
    const combo = ladderRate(ds, a, pol, floor, base)
    if (combo && combo.rate !== rate) options.push(mk('route_rate', `Route ${what} + ${rate} → ${combo.rate} credits`, combo.rate, pol))
  }
  return { action: a, floor, margin: now.margin, quality: now.quality, rate, options }
}

/** Minimum quality a routing option must keep to be recommended (internal policy). */
export const QUALITY_MIN = 85

/**
 * Recommendation rule (the engine decides; AI only explains):
 * among options that restore the floor and keep quality ≥ QUALITY_MIN, pick the smallest price change,
 * then the highest quality.
 */
export function recommend(r: ActionReview): RateOption | null {
  const ok = r.options.filter((o) => o.restoresFloor && o.quality >= QUALITY_MIN)
  ok.sort((x, y) => x.priceChange - y.priceChange || y.quality - x.quality)
  return ok[0] ?? null
}
