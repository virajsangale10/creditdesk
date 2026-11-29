// Customer cost preview: month-end forecast, budget alerts, and the "before you click" estimate.
import { actionById, rateAt, routeAt, valueAt, type Overrides } from '../config/config'
import type { ActionId, Dataset } from '../domain/types'
import { addDays, daysBetween } from './margin'

export interface DailyCredits { date: string; user: number; agent: number }

const byAccount = new WeakMap<Dataset, Map<number, Dataset['events']>>()
/** Events of one account (indexed once per dataset). */
function accountEvents(ds: Dataset, id: number) {
  let m = byAccount.get(ds)
  if (!m) {
    m = new Map()
    for (const ev of ds.events) { const xs = m.get(ev.accountId); if (xs) xs.push(ev); else m.set(ev.accountId, [ev]) }
    byAccount.set(ds, m)
  }
  return m.get(id) ?? []
}

/** Daily credits for one account (at the rates live on each day, unless `asIf` re-prices them). */
export function dailyCredits(ds: Dataset, accountId: number, from: string, to: string, o?: Overrides, asIf?: string): DailyCredits[] {
  const days = daysBetween(from, to)
  const out: DailyCredits[] = Array.from({ length: days }, (_, i) => ({ date: addDays(from, i), user: 0, agent: 0 }))
  for (const ev of accountEvents(ds, accountId)) {
    if (ev.date < from || ev.date > to) continue
    const i = daysBetween(from, ev.date) - 1
    const cr = ev.calls * rateAt(ev.action, ev.model, asIf ?? ev.date, o)
    if (actionById(ev.action).kind === 'agent') out[i].agent += cr
    else out[i].user += cr
  }
  return out
}

const isWeekend = (d: string) => { const w = new Date(d + 'T00:00:00Z').getUTCDay(); return w === 0 || w === 6 }

export interface Forecast {
  cycleStart: string
  cycleEnd: string
  used: number
  usedUser: number
  usedAgent: number
  forecast: number
  forecastUser: number
  forecastAgent: number
  /** Cumulative actual (to date) then forecast, one point per cycle day. */
  series: { date: string; actual: number | null; forecast: number }[]
}

/**
 * Month-end forecast. User actions follow a weekday / weekend pattern learned from the 28 days
 * before today, scaled by how this cycle is running so far; agent actions run at their 14-day average.
 * `history` must cover the 28 days before `today`; `today` itself is not yet known.
 */
export function forecastCycle(history: DailyCredits[], cycleStart: string, cycleEnd: string, today: string): Forecast {
  const before = history.filter((d) => d.date < today)
  const last28 = before.slice(-28)
  const mean = (xs: number[]) => (xs.length ? xs.reduce((s, x) => s + x, 0) / xs.length : 0)
  const wkday = mean(last28.filter((d) => !isWeekend(d.date)).map((d) => d.user))
  const wkend = mean(last28.filter((d) => isWeekend(d.date)).map((d) => d.user))
  const agentRate = mean(before.slice(-14).map((d) => d.agent))
  const cycle = before.filter((d) => d.date >= cycleStart)
  const usedUser = cycle.reduce((s, d) => s + d.user, 0)
  const usedAgent = cycle.reduce((s, d) => s + d.agent, 0)
  // How this cycle is running vs the learned pattern, shrunk towards 1 early in the cycle.
  const expectedSoFar = cycle.reduce((s, d) => s + (isWeekend(d.date) ? wkend : wkday), 0)
  const k = cycle.length / (cycle.length + 10)
  const level = expectedSoFar > 0 ? 1 + k * (Math.min(2, Math.max(0.5, usedUser / expectedSoFar)) - 1) : 1
  let fUser = usedUser, fAgent = usedAgent
  const series: Forecast['series'] = []
  let cum = 0
  for (let d = cycleStart; d <= cycleEnd; d = addDays(d, 1)) {
    if (d < today) {
      const x = cycle.find((c) => c.date === d)
      cum += x ? x.user + x.agent : 0
      series.push({ date: d, actual: cum, forecast: cum })
    } else {
      const u = (isWeekend(d) ? wkend : wkday) * level
      fUser += u
      fAgent += agentRate
      cum += u + agentRate
      series.push({ date: d, actual: null, forecast: cum })
    }
  }
  return { cycleStart, cycleEnd, used: usedUser + usedAgent, usedUser, usedAgent, forecast: fUser + fAgent, forecastUser: fUser, forecastAgent: fAgent, series }
}

/** Naive baseline: straight-line run-rate of the cycle so far. */
export function naiveForecast(history: DailyCredits[], cycleStart: string, cycleEnd: string, today: string): number {
  const cycle = history.filter((d) => d.date >= cycleStart && d.date < today)
  const used = cycle.reduce((s, d) => s + d.user + d.agent, 0)
  return cycle.length ? (used / cycle.length) * daysBetween(cycleStart, cycleEnd) : 0
}

/** Billing cycle containing `today` for an account whose cycle starts on `cycleDay`. */
export function cycleOf(today: string, cycleDay: number): { start: string; end: string } {
  const [y, m, d] = today.split('-').map(Number)
  const startMonth = d >= cycleDay ? m - 1 : m - 2 // 0-based month index
  const start = new Date(Date.UTC(y, startMonth, cycleDay)).toISOString().slice(0, 10)
  const end = addDays(new Date(Date.UTC(y, startMonth + 1, cycleDay)).toISOString().slice(0, 10), -1)
  return { start, end }
}

export type BudgetLevel = 0 | 50 | 80 | 100
/** Highest budget alert reached (50 / 80 / 100% of the cap). */
export function budgetLevel(credits: number, cap: number): BudgetLevel {
  const s = credits / cap
  return s >= 1 ? 100 : s >= 0.8 ? 80 : s >= 0.5 ? 50 : 0
}

export interface ActionQuote { action: ActionId; credits: number; inr: number; usd: number }
/** What one action will cost the customer, in credits and at the top-up price in ₹. */
export function quote(a: ActionId, date: string, o?: Overrides): ActionQuote {
  const credits = rateAt(a, routeAt(a, date, o).default, date, o)
  const usd = credits * valueAt('topup:usd_per_credit', date, o)
  return { action: a, credits, usd, inr: usd * valueAt('fx:usd_inr', date, o) }
}
