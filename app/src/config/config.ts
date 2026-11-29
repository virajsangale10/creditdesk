// Versioned config, read through valueAt(id, date) (the pattern from Upstream's rule packs).
// EVERY price here is ILLUSTRATIVE: invented round numbers for a synthetic company.
// None of them are any vendor's real prices.
import type { Action, ActionId, ModelTier, Plan, PlanId, Routing } from '../domain/types'

export type Source = 'illustrative' | 'internal'

export interface Version<T> {
  effectiveFrom: string
  value: T
  note?: string
}
export interface ConfigEntry<T = unknown> {
  id: string
  label: string
  unit: string
  source: Source
  versions: Version<T>[] // sorted by effectiveFrom
}

export const AS_OF = '2026-11-28'
export const DATA_START = '2026-06-01'
export const DATA_END = '2026-11-27'
/** The two shocks in the data. */
export const SHOCKS = {
  priceChange: { date: '2026-09-01', label: 'Large-model price rises ~17% (illustrative)' },
  tokenJump: { date: '2026-10-01', label: 'Research moves to large-v2: ~40% more tokens per report' },
} as const

export const MODELS: { id: ModelTier; label: string }[] = [
  { id: 'small', label: 'Small' },
  { id: 'medium', label: 'Medium' },
  { id: 'large', label: 'Large' },
]

export const ACTIONS: Action[] = [
  { id: 'short_answer', label: 'Short answer', kind: 'user', plain: 'a short answer' },
  { id: 'rewrite', label: 'Rewrite paragraph', kind: 'user', plain: 'a rewrite' },
  { id: 'translate', label: 'Translate page', kind: 'user', plain: 'a translated page' },
  { id: 'summarize', label: 'Summarise document', kind: 'user', plain: 'a document summary' },
  { id: 'draft_doc', label: 'Draft document', kind: 'user', plain: 'a full draft' },
  { id: 'research_report', label: 'Research report', kind: 'user', plain: 'a long report' },
  { id: 'agent_monitor', label: 'Source monitor (agent)', kind: 'agent', plain: 'one background source check' },
  { id: 'agent_autodraft', label: 'Auto-draft (agent)', kind: 'agent', plain: 'one background draft' },
]
export const actionById = (id: ActionId) => ACTIONS.find((a) => a.id === id)!

const one = <T,>(value: T, note?: string): Version<T>[] => [{ effectiveFrom: DATA_START, value, note }]
const entries: ConfigEntry[] = []
const add = <T,>(id: string, label: string, unit: string, versions: Version<T>[], source: Source = 'illustrative') =>
  entries.push({ id, label, unit, source, versions } as ConfigEntry)

// --- Model prices: $ per 1M tokens (illustrative) ---
add('price:small:in', 'Small model · input', '$ / 1M tokens', one(0.15))
add('price:small:out', 'Small model · output', '$ / 1M tokens', one(0.6))
add('price:medium:in', 'Medium model · input', '$ / 1M tokens', one(1.0))
add('price:medium:out', 'Medium model · output', '$ / 1M tokens', one(4.0))
add('price:large:in', 'Large model · input', '$ / 1M tokens', [
  { effectiveFrom: DATA_START, value: 3.0 },
  { effectiveFrom: SHOCKS.priceChange.date, value: 3.5, note: 'Vendor price change (illustrative)' },
])
add('price:large:out', 'Large model · output', '$ / 1M tokens', [
  { effectiveFrom: DATA_START, value: 15.0 },
  { effectiveFrom: SHOCKS.priceChange.date, value: 17.5, note: 'Vendor price change (illustrative)' },
])

// --- Tokens per call (average size), same on every tier unless a multiplier says otherwise ---
const TOKENS: Record<ActionId, [number, number]> = {
  short_answer: [1500, 400],
  rewrite: [2500, 1800],
  translate: [3000, 2500],
  summarize: [18000, 1500],
  draft_doc: [14000, 7200],
  research_report: [12000, 3360],
  agent_monitor: [3500, 400],
  agent_autodraft: [10000, 1950],
}
for (const a of ACTIONS) {
  add(`tokens:${a.id}:in`, `${a.label} · input tokens`, 'tokens / call', one(TOKENS[a.id][0]))
  add(`tokens:${a.id}:out`, `${a.label} · output tokens`, 'tokens / call', one(TOKENS[a.id][1]))
  for (const m of MODELS) {
    const jump = a.id === 'research_report' && m.id === 'large'
    add(`tokenmult:${a.id}:${m.id}`, `${a.label} on ${m.label} · token multiplier`, '×', jump
      ? [
          { effectiveFrom: DATA_START, value: 1 },
          { effectiveFrom: SHOCKS.tokenJump.date, value: 1.4, note: 'Moved to large-v2, which spends ~40% more tokens' },
        ]
      : one(1))
  }
}
/** Research queries come in two sizes; the average of the two is the base size. */
add('size:short', 'Short research query · size', '× base tokens', one(0.4))
add('size:long', 'Long research query · size', '× base tokens', one(1.6))

// --- Credit rates: credits charged per call, per action × model ---
const RATES: Record<ActionId, number> = {
  short_answer: 1, rewrite: 2, translate: 2, summarize: 4, draft_doc: 6, research_report: 12, agent_monitor: 1, agent_autodraft: 8,
}
for (const a of ACTIONS) for (const m of MODELS) add(`rate:${a.id}:${m.id}`, `${a.label} on ${m.label}`, 'credits / call', one(RATES[a.id]))

// --- Routing: which tier serves each action. `short` routes short research queries separately ---
export interface RoutingPolicy { default: ModelTier; short?: ModelTier }
const ROUTES: Record<ActionId, ModelTier> = {
  short_answer: 'small', rewrite: 'small', translate: 'small', summarize: 'medium', draft_doc: 'medium',
  research_report: 'large', agent_monitor: 'small', agent_autodraft: 'large',
}
for (const a of ACTIONS) add<RoutingPolicy>(`route:${a.id}`, `${a.label} · routing`, 'policy', one({ default: ROUTES[a.id] }), 'internal')

// --- Quality: offline eval score per action × model, 0-100 (illustrative) ---
const QUALITY: Record<ActionId, [number, number, number]> = {
  short_answer: [91, 94, 95], rewrite: [88, 93, 95], translate: [86, 92, 95], summarize: [74, 90, 94],
  draft_doc: [70, 89, 94], research_report: [58, 84, 93], agent_monitor: [90, 93, 94], agent_autodraft: [62, 86, 92],
}
for (const a of ACTIONS) MODELS.forEach((m, i) => add(`quality:${a.id}:${m.id}`, `${a.label} on ${m.label} · quality`, 'score / 100', one(QUALITY[a.id][i])))
/** Quality of short research queries on the medium model (they need less reasoning). */
add('quality:research_report:medium:short', 'Short research on Medium · quality', 'score / 100', one(91))

// --- Plans ---
export const PLAN_IDS: PlanId[] = ['starter', 'pro', 'max', 'team']
const PLANS: Record<PlanId, Plan> = {
  starter: { id: 'starter', label: 'Starter', price: 20, perSeat: false, included: 1000, overage: 0.04 },
  pro: { id: 'pro', label: 'Pro', price: 50, perSeat: false, included: 2500, overage: 0.025 },
  max: { id: 'max', label: 'Max', price: 200, perSeat: false, included: null, overage: null },
  team: { id: 'team', label: 'Team', price: 40, perSeat: true, included: 2000, overage: 0.025 },
}
for (const p of PLAN_IDS) add<Plan>(`plan:${p}`, `${PLANS[p].label} plan`, 'plan', one(PLANS[p]))
/** Max is "unlimited (fair use)". For rate margins we value its credits at this reference allowance. */
add('max:fairuse', 'Max plan · fair-use reference allowance', 'credits / month', one(10000), 'internal')

// --- Policy (internal targets, not law, not vendor data) ---
for (const p of PLAN_IDS) add(`floor:${p}`, `${PLANS[p].label} · margin floor`, 'gross margin', one(p === 'team' ? 0.55 : 0.6), 'internal')
add('policy:near_floor', 'Amber band above the floor', 'margin points', one(0.05), 'internal')
add('policy:bill_shock', 'Bill shock: bill increase above', 'share', one(0.2), 'internal')
add('policy:notice_days', 'Minimum notice for bill-shocked accounts', 'days', one(30), 'internal')
add('policy:trust_threshold', 'Trust score needed to ship without sign-off', 'score / 100', one(80), 'internal')
add('policy:subsidiser_margin', 'Subsidiser: account margin at or above', 'gross margin', one(0.85), 'internal')
add('policy:agent_cap', 'Default agent cap when a fix adds one', 'credits / month', one(10000), 'internal')
add('fx:usd_inr', 'USD → INR for the customer widget', '₹ per $', one(86))
add('topup:usd_per_credit', 'Top-up price shown to customers', '$ / credit', one(0.04))

/** Credit ladder: proposals round up to a legible credit price. */
export const CREDIT_LADDER = [1, 2, 3, 4, 5, 6, 8, 10, 12, 14, 16, 18, 20, 24, 30, 40]

export const CONFIG: readonly ConfigEntry[] = entries

// --- Lookup ---
const byId = new Map(entries.map((e) => [e.id, e]))
export function entry(id: string): ConfigEntry {
  const e = byId.get(id)
  if (!e) throw new Error(`Unknown config id ${id}`)
  return e
}
export function versionAt<T = unknown>(id: string, date: string, overrides?: Overrides): Version<T> | undefined {
  const own = overrides?.[id] as Version<T>[] | undefined
  const all = [...(entry(id).versions as Version<T>[]), ...(own ?? [])].sort((a, b) => a.effectiveFrom.localeCompare(b.effectiveFrom))
  let hit: Version<T> | undefined
  for (const v of all) if (v.effectiveFrom <= date) hit = v
  return hit
}
export function valueAt(id: string, date: string, overrides?: Overrides): number {
  const v = versionAt(id, date, overrides)
  if (!v || typeof v.value !== 'number') throw new Error(`No numeric version of ${id} on ${date}`)
  return v.value
}
export function objectAt<T>(id: string, date: string, overrides?: Overrides): T {
  const v = versionAt<T>(id, date, overrides)
  if (!v) throw new Error(`No version of ${id} on ${date}`)
  return v.value
}

/**
 * Proposed (not yet live) versions, layered on top of the config without changing it.
 * A scenario such as "research → 16 credits from 1 Dec" is just an Overrides object.
 */
export type Overrides = Record<string, Version<unknown>[]>
export const mergeOverrides = (...os: (Overrides | undefined)[]): Overrides => {
  const out: Overrides = {}
  for (const o of os) if (o) for (const [k, v] of Object.entries(o)) out[k] = [...(out[k] ?? []), ...v]
  return out
}

export const planAt = (p: PlanId, date: string, o?: Overrides) => objectAt<Plan>(`plan:${p}`, date, o)
export const routeAt = (a: ActionId, date: string, o?: Overrides) => objectAt<RoutingPolicy>(`route:${a}`, date, o)
export const rateAt = (a: ActionId, m: ModelTier, date: string, o?: Overrides) => valueAt(`rate:${a}:${m}`, date, o)
export const floorAt = (p: PlanId, date: string, o?: Overrides) => valueAt(`floor:${p}`, date, o)
export type { Routing }
