// Seeded generator for "Draftly", a synthetic AI writing + research assistant.
// 300 accounts, 4 plans, 8 actions, 3 model tiers, 6 months of DAILY usage events.
// Same seed → same company, every time. All names are synthetic ("Account #117"); no real customers.
import { ACTIONS, DATA_END, DATA_START, rateAt, routeAt } from '../config/config'
import type { Account, ActionId, Archetype, Dataset, PlanId, UsageEvent } from '../domain/types'
import { addDays, daysBetween } from '../engine/margin'
import { between, mulberry32, type Rng } from './rng'

export const SEED = 20261128
export const HERO_ACCOUNT = 117 // the margin destroyer from PRD flow 2
export const DEMO_ACCOUNT = 42 // the customer in the cost-preview widget (PRD flow 4)

type Mix = Partial<Record<ActionId, number>> // share of USER credits per action
const MIX: Record<'regular' | 'writer' | 'researcher', Mix> = {
  regular: { short_answer: 0.2, rewrite: 0.2, translate: 0.05, summarize: 0.2, draft_doc: 0.2, research_report: 0.15 },
  writer: { short_answer: 0.25, rewrite: 0.25, translate: 0.1, summarize: 0.15, draft_doc: 0.2, research_report: 0.05 },
  researcher: { short_answer: 0.15, rewrite: 0.1, summarize: 0.2, draft_doc: 0.1, research_report: 0.45 },
}

/** What an account does in a month, in credits at today's rates. */
interface Profile {
  plan: PlanId
  archetype: Archetype
  seats: number
  userCredits: number // per month
  mix: Mix
  monitorCredits: number // agent: source monitor, per month
  autodraftCredits: number // agent: auto-draft, per month
  drift: number // monthly growth
}

const WEEKEND = 0.35
/** Average day factor over a week, so `credits / month` targets hold. */
const WEEK_AVG = (5 + 2 * WEEKEND) / 7

function poisson(r: Rng, mean: number): number {
  if (mean <= 0) return 0
  if (mean > 40) return Math.max(0, Math.round(mean + Math.sqrt(mean) * gauss(r)))
  const L = Math.exp(-mean)
  let k = 0, p = 1
  do { k++; p *= r() } while (p > L)
  return k - 1
}
const gauss = (r: Rng) => Math.sqrt(-2 * Math.log(r() || 1e-12)) * Math.cos(2 * Math.PI * r())
const int = (r: Rng, lo: number, hi: number) => Math.floor(between(r, lo, hi + 1))

/** Archetype recipes. Counts sum to 300. Ranges were tuned to hit the calibration targets. */
function profiles(seed: number): Profile[] {
  const out: Profile[] = []
  // Each group draws from its own stream, so tuning one group never reshuffles the others.
  let r: Rng = mulberry32(seed)
  let group = 0
  const push = (n: number, f: () => Profile) => { r = mulberry32(seed + 7919 * ++group); for (let i = 0; i < n; i++) out.push(f()) }
  const mixOf = (researchy = 0.2): Mix => { const x = r(); return x < researchy ? MIX.researcher : x < 0.6 ? MIX.regular : MIX.writer }
  const drift = () => between(r, -0.02, 0.04)
  // Starter: $20, 1,000 credits
  push(108, () => ({ plan: 'starter', archetype: r() < 0.5 ? 'light' : 'regular', seats: 1, userCredits: Math.exp(between(r, Math.log(380), Math.log(1400))), mix: mixOf(), monitorCredits: r() < 0.2 ? between(r, 20, 120) : 0, autodraftCredits: 0, drift: drift() }))
  // Pro: $50, 2,500 credits. 22 planted bill-shock accounts + 12 boundary accounts just under the line.
  push(74, () => ({ plan: 'pro', archetype: r() < 0.4 ? 'light' : 'regular', seats: 1, userCredits: Math.exp(between(r, Math.log(700), Math.log(1800))), mix: mixOf(0.5), monitorCredits: r() < 0.3 ? between(r, 30, 150) : 0, autodraftCredits: 0, drift: drift() }))
  push(22, () => ({ plan: 'pro', archetype: 'pro_shock', seats: 1, userCredits: between(r, 2300, 3900), mix: r() < 0.5 ? MIX.researcher : MIX.regular, monitorCredits: between(r, 40, 120), autodraftCredits: 0, drift: 0 }))
  push(12, () => ({ plan: 'pro', archetype: 'pro_edge', seats: 1, userCredits: between(r, 1650, 1800), mix: MIX.regular, monitorCredits: 0, autodraftCredits: 0, drift: 0 }))
  // Max: $200, unlimited (fair use), agents uncapped. 24 planted margin destroyers + boundary heavy-but-profitable.
  push(24, () => ({ plan: 'max', archetype: 'destroyer', seats: int(r, 2, 6), userCredits: between(r, 10000, 17000), mix: MIX.researcher, monitorCredits: between(r, 2000, 6000), autodraftCredits: between(r, 14000, 28000), drift: 0 }))
  push(6, () => ({ plan: 'max', archetype: 'heavy_ok', seats: int(r, 1, 4), userCredits: between(r, 9000, 13000), mix: MIX.researcher, monitorCredits: between(r, 1000, 3000), autodraftCredits: between(r, 3000, 6000), drift: 0 }))
  push(10, () => ({ plan: 'max', archetype: 'regular', seats: int(r, 1, 3), userCredits: between(r, 5000, 13000), mix: mixOf(0.5), monitorCredits: between(r, 200, 1500), autodraftCredits: r() < 0.4 ? between(r, 500, 2500) : 0, drift: drift() }))
  // Team: $40 / seat, 2,000 credits / seat pooled, overage.
  push(44, () => {
    const seats = int(r, 2, 9)
    return { plan: 'team', archetype: 'team', seats, userCredits: seats * 2000 * between(r, 0.5, 1.1), mix: mixOf(), monitorCredits: seats * between(r, 20, 150), autodraftCredits: r() < 0.5 ? seats * between(r, 100, 500) : 0, drift: drift() }
  })
  return out
}

/** The flagship cases, pinned to fixed IDs so the PRD flows can name them. */
const HERO: Omit<Profile, 'plan' | 'archetype' | 'drift'> = { seats: 5, userCredits: 56000, mix: MIX.researcher, monitorCredits: 6000, autodraftCredits: 112000 }
const DEMO: Omit<Profile, 'plan' | 'archetype' | 'drift'> = { seats: 1, userCredits: 1045, mix: MIX.regular, monitorCredits: 75, autodraftCredits: 0 }

export function generateDraftly(seed = SEED): Dataset {
  const r = mulberry32(seed)
  const ps = profiles(seed)
  // Shuffle (Fisher-Yates) so archetypes are spread over the IDs.
  for (let i = ps.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [ps[i], ps[j]] = [ps[j], ps[i]] }
  const swapTo = (id: number, pred: (p: Profile) => boolean) => { const k = ps.findIndex(pred); [ps[id - 1], ps[k]] = [ps[k], ps[id - 1]] }
  swapTo(HERO_ACCOUNT, (p) => p.archetype === 'destroyer')
  swapTo(DEMO_ACCOUNT, (p) => p.plan === 'starter')
  Object.assign(ps[HERO_ACCOUNT - 1], HERO, { drift: 0 })
  Object.assign(ps[DEMO_ACCOUNT - 1], DEMO, { archetype: 'demo', drift: 0.1 }) // growing: this cycle runs above last month

  const accounts: Account[] = ps.map((p, i) => ({ id: i + 1, name: `Account #${String(i + 1).padStart(3, '0')}`, plan: p.plan, seats: p.seats, cycleDay: i + 1 === DEMO_ACCOUNT ? 24 : 1, archetype: p.archetype }))
  const events: UsageEvent[] = []
  const days = daysBetween(DATA_START, DATA_END)
  for (let i = 0; i < ps.length; i++) {
    const p = ps[i]
    const r = mulberry32(seed * 3 + 104729 * (i + 1)) // one usage stream per account
    const shortShare = between(r, 0.47, 0.53)
    for (let d = 0; d < days; d++) {
      const date = addDays(DATA_START, d)
      const dow = new Date(date + 'T00:00:00Z').getUTCDay()
      const weekday = dow === 0 || dow === 6 ? WEEKEND : 1
      // Usage is set to today's level and drifts back in time.
      const growth = Math.pow(1 + p.drift, (d - days) / 30)
      for (const a of ACTIONS) {
        const route = routeAt(a.id, date).default
        const rate = rateAt(a.id, route, date)
        let perMonth = 0, dayFactor = 1
        if (a.kind === 'user') { perMonth = p.userCredits * (p.mix[a.id] ?? 0); dayFactor = weekday / WEEK_AVG }
        else perMonth = a.id === 'agent_monitor' ? p.monitorCredits : p.autodraftCredits
        const mean = (perMonth / rate / 30) * dayFactor * growth
        const calls = poisson(r, mean)
        if (!calls) continue
        const shortCalls = a.id === 'research_report' ? poisson(r, calls * shortShare) : 0
        events.push({ accountId: i + 1, date, action: a.id, model: route, calls, shortCalls: Math.min(calls, shortCalls) })
      }
    }
  }
  return { name: 'Draftly', accounts, events, start: DATA_START, end: DATA_END }
}

let cache: Dataset | null = null
/** The one shared dataset (generation is deterministic, so caching is safe). */
export const draftly = () => (cache ??= generateDraftly())
