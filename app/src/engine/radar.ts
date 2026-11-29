// Margin radar: margin by account / action / model / plan, the subsidy map, and floor alerts.
import { ACTIONS, AS_OF, MODELS, PLAN_IDS, floorAt, valueAt, type Overrides } from '../config/config'
import type { ActionId, Dataset, ModelTier, PlanId } from '../domain/types'
import { addDays, creditValue, grossMargin, partCost, partCredits, partsOf, windowEcon, type AccountEcon, type Ctx } from './margin'

/** "Now" for the radar: the trailing 30 days of data. */
export const CURRENT = { from: addDays('2026-11-27', -29), to: '2026-11-27' }

export interface Slice { key: string; label: string; revenue: number; cost: number; margin: number; floor?: number }

/** Margin by plan (billed revenue). */
export function byPlan(econ: AccountEcon[], date = AS_OF, o?: Overrides): Slice[] {
  return PLAN_IDS.map((p) => {
    const es = econ.filter((e) => e.plan === p)
    const revenue = es.reduce((s, e) => s + e.revenue, 0)
    const cost = es.reduce((s, e) => s + e.cost, 0)
    return { key: p, label: p[0].toUpperCase() + p.slice(1), revenue, cost, margin: grossMargin(revenue, cost), floor: floorAt(p, date, o) }
  })
}

/**
 * Margin by action or model at the exchange rate: revenue = credits × the plan's $ value per credit.
 * (Billed revenue can't be split by feature without an allocation rule; the rate view needs none.)
 */
export function byFeature(ds: Dataset, from: string, to: string, dim: 'action' | 'model', ctx: Ctx = {}): Slice[] {
  const acc = new Map<string, { revenue: number; cost: number }>()
  const planOf = new Map(ds.accounts.map((a) => [a.id, ctx.accounts?.[a.id]?.plan ?? a.plan]))
  for (const ev of ds.events) {
    if (ev.date < from || ev.date > to) continue
    const d = ctx.asIf ?? ev.date
    const cv = creditValue(planOf.get(ev.accountId)!, d, ctx.overrides)
    for (const p of partsOf(ev, ctx)) {
      const k = dim === 'action' ? ev.action : p.model
      const x = acc.get(k) ?? { revenue: 0, cost: 0 }
      x.revenue += partCredits(ev.action, p, d, ctx.overrides) * cv
      x.cost += partCost(ev.action, p, d, ctx.overrides)
      acc.set(k, x)
    }
  }
  const keys: { id: string; label: string }[] = dim === 'action' ? ACTIONS : MODELS
  return keys.filter((k) => acc.has(k.id)).map((k) => {
    const x = acc.get(k.id)!
    return { key: k.id, label: k.label, revenue: x.revenue, cost: x.cost, margin: grossMargin(x.revenue, x.cost) }
  })
}

/** Monthly margin of one action at the exchange rate (the 64% → 41% line). */
export function actionTrend(ds: Dataset, action: ActionId): { month: string; margin: number }[] {
  const months = ['2026-06', '2026-07', '2026-08', '2026-09', '2026-10', '2026-11']
  return months.map((m) => {
    const s = byFeature({ ...ds, events: ds.events.filter((e) => e.action === action && e.date.startsWith(m)) }, `${m}-01`, `${m}-31`, 'action')
    return { month: m, margin: s[0]?.margin ?? 0 }
  })
}

export interface SubsidyMap {
  /** Loss-making accounts (inference cost > bill). */
  subsidised: AccountEcon[]
  /** Accounts whose margin is at or above the subsidiser line (they pay many times their cost). */
  subsidisers: AccountEcon[]
  x: number // share of accounts that are subsidised
  y: number // their share of inference cost
  z: number // share of accounts that subsidise them
}
export function subsidyMap(econ: AccountEcon[], date = AS_OF): SubsidyMap {
  const line = valueAt('policy:subsidiser_margin', date)
  const subsidised = econ.filter((e) => e.margin < 0)
  const subsidisers = econ.filter((e) => e.margin >= line)
  const totalCost = econ.reduce((s, e) => s + e.cost, 0)
  return {
    subsidised, subsidisers,
    x: subsidised.length / econ.length,
    y: subsidised.reduce((s, e) => s + e.cost, 0) / totalCost,
    z: subsidisers.length / econ.length,
  }
}

export type AlertLevel = 'below' | 'near'
export interface Alert { kind: 'account' | 'action'; id: string; label: string; margin: number; floor: number; level: AlertLevel; detail: string }

/** Alerts: accounts below their plan floor, and actions (at the Pro credit value) below or near the floor. */
export function alerts(ds: Dataset, econ: AccountEcon[], date = AS_OF, ctx: Ctx = {}): Alert[] {
  const near = valueAt('policy:near_floor', date)
  const out: Alert[] = []
  for (const e of econ) {
    const floor = floorAt(e.plan, date, ctx.overrides)
    if (e.margin < floor) out.push({ kind: 'account', id: String(e.account.id), label: e.account.name, margin: e.margin, floor, level: 'below', detail: `${e.plan} plan · agent ${Math.round(e.agentShare * 100)}% of cost` })
  }
  const floor = floorAt('pro', date, ctx.overrides)
  for (const s of byFeature(ds, CURRENT.from, CURRENT.to, 'action', ctx)) {
    if (s.margin < floor) out.push({ kind: 'action', id: s.key, label: s.label, margin: s.margin, floor, level: 'below', detail: 'at the exchange rate' })
    else if (s.margin < floor + near) out.push({ kind: 'action', id: s.key, label: s.label, margin: s.margin, floor, level: 'near', detail: 'within 5 pts of the floor' })
  }
  return out.sort((a, b) => a.margin - b.margin)
}

export const modelIds: ModelTier[] = ['small', 'medium', 'large']
export const planIds: PlanId[] = PLAN_IDS
export const currentEcon = (ds: Dataset, ctx: Ctx = {}) => windowEcon(ds, CURRENT.from, CURRENT.to, ctx)
