// The money core. Pure functions; every screen, test and the eval use these.
import { ACTIONS, actionById, floorAt, planAt, rateAt, routeAt, valueAt, type Overrides } from '../config/config'
import type { Account, ActionId, Dataset, ModelTier, Plan, PlanId, UsageEvent } from '../domain/types'

/**
 * THE definition of gross margin, used everywhere:
 *   gross margin = (revenue − inference cost) / revenue
 * Revenue is what the customer is billed (or, for an action's rate, credits × the plan's $ value per credit).
 * With no revenue, any cost is an unbounded loss.
 */
export function grossMargin(revenue: number, cost: number): number {
  if (revenue <= 0) return cost > 0 ? -Infinity : 0
  return (revenue - cost) / revenue
}

export type Size = 'avg' | 'short' | 'long'

/** Pricing context. `asIf` re-prices every event as if it ran on that date (for proposals). */
export interface Ctx {
  overrides?: Overrides
  asIf?: string
  /** Per-account changes: move plan, add an agent cap (credits / month). */
  accounts?: Record<number, AccountChange>
}
export interface AccountChange {
  plan?: PlanId
  seats?: number
  /** Agent credits allowed per month; agent runs beyond it are paused. */
  agentCap?: number
  /** A one-off plan for this account (e.g. its plan plus an included-credit limit and overage). */
  customPlan?: Plan
}

const memo = new Map<string, number>()
let memoOwner: Overrides | undefined
/** $ inference cost of one call of `a` on tier `m` on `date`. */
export function costPerCall(a: ActionId, m: ModelTier, date: string, size: Size = 'avg', o?: Overrides): number {
  if (o !== memoOwner) { memo.clear(); memoOwner = o }
  const key = `${a}|${m}|${date}|${size}`
  const hit = memo.get(key)
  if (hit !== undefined) return hit
  const sizeMult = size === 'avg' ? 1 : valueAt(`size:${size}`, date, o)
  const mult = valueAt(`tokenmult:${a}:${m}`, date, o) * sizeMult
  const tin = valueAt(`tokens:${a}:in`, date, o) * mult
  const tout = valueAt(`tokens:${a}:out`, date, o) * mult
  const c = (tin * valueAt(`price:${m}:in`, date, o) + tout * valueAt(`price:${m}:out`, date, o)) / 1e6
  memo.set(key, c)
  return c
}

/** $ value of one credit on a plan: fee ÷ included credits (Max: ÷ its fair-use reference). */
export function creditValue(p: PlanId, date: string, o?: Overrides): number {
  const plan = planAt(p, date, o)
  return plan.price / (plan.included ?? valueAt('max:fairuse', date, o))
}

/** What an account is billed for one cycle, given the credits it used. `share` prorates a partial cycle. */
export function bill(plan: Plan, seats: number, credits: number, share = 1): number {
  const fee = plan.price * (plan.perSeat ? seats : 1) * share
  if (plan.included === null || plan.overage === null) return fee
  const included = plan.included * (plan.perSeat ? seats : 1) * share
  return fee + Math.max(0, credits - included) * plan.overage
}

/** One served slice of an event: the tier that ran it, and how many short/long calls. */
export interface Part { model: ModelTier; short: number; long: number }

/** Where an event's calls ran. History keeps its recorded tier; `asIf` re-routes by the policy on that date. */
export function partsOf(ev: UsageEvent, ctx: Ctx = {}): Part[] {
  const long = ev.calls - ev.shortCalls
  if (!ctx.asIf) return [{ model: ev.model, short: ev.shortCalls, long }]
  const pol = routeAt(ev.action, ctx.asIf, ctx.overrides)
  const shortTo = pol.short ?? pol.default
  if (shortTo === pol.default) return [{ model: pol.default, short: ev.shortCalls, long }]
  return [{ model: pol.default, short: 0, long }, { model: shortTo, short: ev.shortCalls, long: 0 }].filter((p) => p.short + p.long > 0)
}

export const partCost = (a: ActionId, p: Part, date: string, o?: Overrides) =>
  a === 'research_report'
    ? p.short * costPerCall(a, p.model, date, 'short', o) + p.long * costPerCall(a, p.model, date, 'long', o)
    : (p.short + p.long) * costPerCall(a, p.model, date, 'avg', o)

export const partCredits = (a: ActionId, p: Part, date: string, o?: Overrides) => (p.short + p.long) * rateAt(a, p.model, date, o)

// ---------- Window economics ----------

export interface Usage { calls: number; credits: number; cost: number }
const zero = (): Usage => ({ calls: 0, credits: 0, cost: 0 })
const addU = (u: Usage, calls: number, credits: number, cost: number) => { u.calls += calls; u.credits += credits; u.cost += cost }

export interface AccountEcon {
  account: Account
  plan: PlanId
  seats: number
  revenue: number
  cost: number
  credits: number
  margin: number
  userCost: number
  agentCost: number
  /** Share of inference cost from background / agent actions. */
  agentShare: number
  byAction: Record<ActionId, Usage>
  byModel: Record<ModelTier, Usage>
  /** Agent credits removed by a cap (calls that would have been paused). */
  cappedCredits: number
}

export const daysBetween = (from: string, to: string) => Math.round((Date.parse(to) - Date.parse(from)) / 864e5) + 1
export const addDays = (d: string, n: number) => new Date(Date.parse(d + 'T00:00:00Z') + n * 864e5).toISOString().slice(0, 10)

/**
 * Economics of every account over [from, to] (inclusive), billed as one cycle prorated to 30 days.
 * With ctx.asIf, prices, routing and plans are read on that date instead of each event's date.
 */
export function windowEcon(ds: Dataset, from: string, to: string, ctx: Ctx = {}): AccountEcon[] {
  const share = daysBetween(from, to) / 30
  const raw = new Map<number, { byAction: Record<ActionId, Usage>; byModel: Record<ModelTier, Usage>; agentCredits: number; agentCost: number }>()
  for (const a of ds.accounts) raw.set(a.id, { byAction: Object.fromEntries(ACTIONS.map((x) => [x.id, zero()])) as Record<ActionId, Usage>, byModel: { small: zero(), medium: zero(), large: zero() }, agentCredits: 0, agentCost: 0 })
  for (const ev of ds.events) {
    if (ev.date < from || ev.date > to) continue
    const d = ctx.asIf ?? ev.date
    const r = raw.get(ev.accountId)!
    for (const p of partsOf(ev, ctx)) {
      const cr = partCredits(ev.action, p, d, ctx.overrides)
      const c = partCost(ev.action, p, d, ctx.overrides)
      addU(r.byAction[ev.action], p.short + p.long, cr, c)
      addU(r.byModel[p.model], p.short + p.long, cr, c)
    }
  }
  return ds.accounts.map((account) => {
    const r = raw.get(account.id)!
    const ch = ctx.accounts?.[account.id] ?? {}
    const planId = ch.plan ?? account.plan
    const seats = ch.seats ?? account.seats
    // Agent cap: agent calls beyond the cap are paused (scaled down proportionally).
    let agentCredits = 0
    for (const x of ACTIONS) if (x.kind === 'agent') agentCredits += r.byAction[x.id].credits
    const cap = ch.agentCap !== undefined ? ch.agentCap * share : Infinity
    const k = agentCredits > cap ? cap / agentCredits : 1
    let credits = 0, cost = 0, userCost = 0, agentCost = 0
    const byAction = {} as Record<ActionId, Usage>
    for (const x of ACTIONS) {
      const u = r.byAction[x.id]
      const f = x.kind === 'agent' ? k : 1
      byAction[x.id] = { calls: u.calls * f, credits: u.credits * f, cost: u.cost * f }
      credits += u.credits * f
      cost += u.cost * f
      if (x.kind === 'agent') agentCost += u.cost * f
      else userCost += u.cost * f
    }
    const plan = ch.customPlan ?? planAt(planId, ctx.asIf ?? to, ctx.overrides)
    const revenue = bill(plan, seats, credits, share)
    return {
      account, plan: planId, seats, revenue, cost, credits, margin: grossMargin(revenue, cost), userCost, agentCost,
      agentShare: cost > 0 ? agentCost / cost : 0, byAction, byModel: r.byModel, cappedCredits: agentCredits * (1 - k),
    }
  })
}

export interface Totals { revenue: number; cost: number; margin: number }
export const totals = (econ: AccountEcon[]): Totals => {
  const revenue = econ.reduce((s, e) => s + e.revenue, 0)
  const cost = econ.reduce((s, e) => s + e.cost, 0)
  return { revenue, cost, margin: grossMargin(revenue, cost) }
}

/**
 * North star: share of revenue that comes from actions above the margin floor.
 * Each account's bill is split over its actions by credits; an (account, action) cell
 * counts if its margin is at or above the account's plan floor.
 */
export function northStar(econ: AccountEcon[], date: string, o?: Overrides): number {
  let above = 0, all = 0
  for (const e of econ) {
    if (e.credits <= 0) { above += e.revenue; all += e.revenue; continue }
    const floor = floorAt(e.plan, date, o)
    for (const x of ACTIONS) {
      const u = e.byAction[x.id]
      if (u.credits <= 0) continue
      const rev = (e.revenue * u.credits) / e.credits
      all += rev
      if (grossMargin(rev, u.cost) >= floor) above += rev
    }
  }
  return all > 0 ? above / all : 0
}

/** Margin of one action at its rate: credits × plan credit value vs cost (what the exchange-rate table shows). */
export function rateMargin(a: ActionId, m: ModelTier, plan: PlanId, date: string, size: Size = 'avg', o?: Overrides): number {
  return grossMargin(rateAt(a, m, date, o) * creditValue(plan, date, o), costPerCall(a, m, date, size, o))
}

export const isAgent = (a: ActionId) => actionById(a).kind === 'agent'
