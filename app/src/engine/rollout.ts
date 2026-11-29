// Rollout desk: impact preview of a plan change, bill shock, rollout options, trust score, ship gate.
import { AS_OF, planAt, valueAt, type Overrides } from '../config/config'
import type { Account, Dataset, Plan, PlanId } from '../domain/types'
import { addDays, bill, grossMargin, type AccountEcon } from './margin'
import { currentEcon } from './radar'

export interface PlanChange {
  plan: PlanId
  from: Plan
  to: Plan
}

/** The PRD flow 3 change: a new Pro plan (illustrative). */
export const NEW_PRO: Plan = { id: 'pro', label: 'Pro', price: 60, perSeat: false, included: 2000, overage: 0.03 }
export const newProChange = (date = AS_OF): PlanChange => ({ plan: 'pro', from: planAt('pro', date), to: NEW_PRO })

export interface RolloutOptions {
  /** Days between the announcement (today) and the change taking effect. */
  noticeDays: number
  /** Existing customers keep the old bill for N months after the change takes effect. */
  grandfatherMonths: number
  /** Phase the increase in over N bills (1 = all at once). */
  phaseSteps: number
  /** Max increase of any one bill over the previous one (0.15 = 15%); null = no cap. */
  capPct: number | null
}
/** Naive baseline: flat price rise from the next bill, no rollout plan. */
export const NAIVE: RolloutOptions = { noticeDays: 3, grandfatherMonths: 0, phaseSteps: 1, capPct: null }
/** PRD flow 3: grandfather 3 months + cap the increase at 15% a bill. */
export const STAGED: RolloutOptions = { noticeDays: 3, grandfatherMonths: 3, phaseSteps: 1, capPct: 0.15 }

export const HORIZON = 12 // months of bills simulated

export interface ImpactRow {
  account: Account
  credits: number
  oldBill: number
  newBill: number
  /** Full change once the rollout completes. */
  change: number
  /** Monthly bills over the horizon under the rollout. */
  path: number[]
  /** Biggest single bill-to-bill jump. */
  maxStep: number
  /** Increase of the first bill that changes (0 if none). */
  firstStep: number
  /** Days from the announcement to the first higher bill (null if the bill never rises). */
  noticeDays: number | null
  shocked: boolean
}

/** Bills for one account over the horizon. Month 1 starts when the change takes effect. */
export function billPath(oldBill: number, newBill: number, o: RolloutOptions): number[] {
  const path: number[] = []
  let prev = oldBill
  for (let m = 1; m <= HORIZON; m++) {
    let target = oldBill
    if (m > o.grandfatherMonths) {
      const step = Math.min(o.phaseSteps, m - o.grandfatherMonths)
      target = oldBill + ((newBill - oldBill) * step) / o.phaseSteps
    }
    if (o.capPct !== null && target > prev * (1 + o.capPct)) target = prev * (1 + o.capPct)
    path.push(target)
    prev = target
  }
  return path
}

const shockLine = () => valueAt('policy:bill_shock', AS_OF)

export function impactRows(econ: AccountEcon[], change: PlanChange, o: RolloutOptions): ImpactRow[] {
  return econ.filter((e) => e.account.plan === change.plan).map((e) => {
    const oldBill = bill(change.from, e.seats, e.credits)
    const newBill = bill(change.to, e.seats, e.credits)
    const path = billPath(oldBill, newBill, o)
    let prev = oldBill, maxStep = 0, firstStep = 0
    let firstMonth = -1
    path.forEach((b, i) => {
      const step = b / prev - 1
      if (step > 1e-9 && firstMonth < 0) { firstMonth = i; firstStep = step }
      maxStep = Math.max(maxStep, step)
      prev = b
    })
    const noticeDays = firstMonth < 0 ? null : o.noticeDays + 30 * firstMonth
    return { account: e.account, credits: e.credits, oldBill, newBill, change: newBill / oldBill - 1, path, maxStep, firstStep, noticeDays, shocked: maxStep > shockLine() }
  })
}

export interface Impact {
  rows: ImpactRow[]
  payMore: number
  payLess: number
  same: number
  /** Accounts with any single bill jump above the bill-shock line. */
  shocked: ImpactRow[]
  /** Accounts whose bill ends > 20% higher; share of them given ≥ 30 days notice. */
  bigIncrease: ImpactRow[]
  noticeOk: number
  /** Plan margin before, on the first bill after the change, and once fully rolled out. */
  marginBefore: number
  marginFirst: number
  marginFinal: number
  /** Extra revenue over the horizon vs keeping the old plan. */
  revenueDelta: number
}

export function previewImpact(econ: AccountEcon[], change: PlanChange, o: RolloutOptions): Impact {
  const rows = impactRows(econ, change, o)
  const cost = econ.filter((e) => e.account.plan === change.plan).reduce((s, e) => s + e.cost, 0)
  const sum = (f: (r: ImpactRow) => number) => rows.reduce((s, r) => s + f(r), 0)
  const minNotice = valueAt('policy:notice_days', AS_OF)
  const bigIncrease = rows.filter((r) => r.change > shockLine())
  return {
    rows,
    payMore: rows.filter((r) => r.change > 1e-9).length,
    payLess: rows.filter((r) => r.change < -1e-9).length,
    same: rows.filter((r) => Math.abs(r.change) <= 1e-9).length,
    shocked: rows.filter((r) => r.shocked).sort((a, b) => b.maxStep - a.maxStep),
    bigIncrease,
    noticeOk: bigIncrease.length ? bigIncrease.filter((r) => (r.noticeDays ?? 0) >= minNotice).length / bigIncrease.length : 1,
    marginBefore: grossMargin(sum((r) => r.oldBill), cost),
    marginFirst: grossMargin(sum((r) => r.path[0]), cost),
    marginFinal: grossMargin(sum((r) => r.path[HORIZON - 1]), cost),
    revenueDelta: sum((r) => r.path.reduce((s, b) => s + b, 0) - r.oldBill * HORIZON),
  }
}

// ---------- Trust score ----------

export interface TrustScore {
  score: number
  parts: { notice: number; shock: number; size: number; clarity: number }
  max: { notice: number; shock: number; size: number; clarity: number }
}
export const TRUST_WEIGHTS = { notice: 30, shock: 30, size: 20, clarity: 20 }

/**
 * Trust score (0-100) for a change:
 *  notice  30 · average over accounts that pay more of min(notice days ÷ 30, 1)
 *  shock   30 · 1 − (share of the plan's accounts shocked ÷ 10%), floored at 0
 *  size    20 · 1 − (average first increase ÷ 25%), floored at 0
 *  clarity 20 · share of plain-language checks the customer copy passes
 */
export function trustScore(impact: Impact, clarity: number): TrustScore {
  const W = TRUST_WEIGHTS
  const more = impact.rows.filter((r) => r.noticeDays !== null)
  const minNotice = valueAt('policy:notice_days', AS_OF)
  const notice = more.length ? more.reduce((s, r) => s + Math.min((r.noticeDays as number) / minNotice, 1), 0) / more.length : 1
  const shockShare = impact.rows.length ? impact.shocked.length / impact.rows.length : 0
  const avgFirst = more.length ? more.reduce((s, r) => s + r.firstStep, 0) / more.length : 0
  const parts = {
    notice: W.notice * notice,
    shock: W.shock * Math.max(0, 1 - shockShare / 0.1),
    size: W.size * Math.max(0, 1 - avgFirst / 0.25),
    clarity: W.clarity * clarity,
  }
  return { score: Math.round(parts.notice + parts.shock + parts.size + parts.clarity), parts, max: W }
}

// ---------- Ship gate ----------

export interface ShipGate { ok: boolean; reason: string }
/** A change ships only after an impact preview, and below the trust threshold only with a named sign-off. */
export function canShip(input: { previewed: boolean; trust: number; signOff?: string | null }): ShipGate {
  const threshold = valueAt('policy:trust_threshold', AS_OF)
  if (!input.previewed) return { ok: false, reason: 'Run the impact preview first.' }
  if (input.trust < threshold && !input.signOff) return { ok: false, reason: `Trust score ${input.trust} is below ${threshold}. A named sign-off is needed to ship.` }
  return { ok: true, reason: input.trust < threshold ? `Shipping below ${threshold} with sign-off from ${input.signOff}.` : 'Ready to ship.' }
}

export const effectiveDate = (o: RolloutOptions) => addDays(AS_OF, o.noticeDays)
export const proImpact = (ds: Dataset, o: RolloutOptions, overrides?: Overrides) =>
  previewImpact(currentEcon(ds, overrides ? { overrides } : {}), newProChange(), o)
