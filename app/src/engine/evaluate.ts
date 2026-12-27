// Evaluation: the PRD §9 case studies, planted-case recall/precision, a naive baseline, and §6 metrics.
// Shared by `npm run eval` and the tests.
import { AS_OF, mergeOverrides, type Overrides } from '../config/config'
import { clarity, commsWriter, naiveComms } from '../ai/templates'
import type { Dataset } from '../domain/types'
import { addDays, totals, northStar, windowEcon, type AccountChange, type AccountEcon } from './margin'
import { dailyCredits, forecastCycle, naiveForecast } from './forecast'
import { rankFixes, recommendedFix, agentCap } from './fixes'
import { PROPOSAL_DATE, recommend, reviewAction } from './proposals'
import { alerts, CURRENT, currentEcon, subsidyMap } from './radar'
import { NAIVE, NEW_PRO, STAGED, canShip, newProChange, previewImpact, trustScore, type RolloutOptions } from './rollout'

export interface Detection { name: string; planted: number; caught: number; missed: string[]; falseAlarms: string[]; recall: number; precision: number }
const detection = (name: string, truth: Set<string>, flagged: Set<string>): Detection => {
  const caught = [...truth].filter((x) => flagged.has(x)).length
  return {
    name, planted: truth.size, caught,
    missed: [...truth].filter((x) => !flagged.has(x)),
    falseAlarms: [...flagged].filter((x) => !truth.has(x)),
    recall: truth.size ? caught / truth.size : 1,
    precision: flagged.size ? caught / flagged.size : 1,
  }
}

/** Engine rule for a margin destroyer: loses money, and agents drive most of the cost. */
export const isDestroyer = (e: AccountEcon) => e.margin < 0 && e.agentShare >= 0.5

export function detections(ds: Dataset): Detection[] {
  const econ = currentEcon(ds)
  const byArch = (a: string) => new Set(ds.accounts.filter((x) => x.archetype === a).map((x) => String(x.id)))
  const destroyers = detection('Margin destroyers (heavy agent users)', byArch('destroyer'), new Set(econ.filter(isDestroyer).map((e) => String(e.account.id))))
  const shock = detection('Bill shock under a naive Pro price rise', byArch('pro_shock'), new Set(previewImpact(econ, newProChange(), NAIVE).shocked.map((r) => String(r.account.id))))
  const belowActions = new Set(alerts(ds, econ).filter((a) => a.kind === 'action' && a.level === 'below').map((a) => a.id))
  const actions = detection('Actions below the floor after the shocks', new Set(['research_report', 'agent_autodraft']), belowActions)
  return [destroyers, shock, actions]
}

// ---------- The approved package (what a PM would ship after using CreditDesk) ----------

export interface Package { overrides: Overrides; accounts: Record<number, AccountChange>; steps: string[] }
export function approvedPackage(ds: Dataset): Package {
  const steps: string[] = []
  const rates: Overrides[] = []
  for (const a of ['research_report', 'agent_autodraft'] as const) {
    const rec = recommend(reviewAction(ds, a))
    if (rec) { rates.push(rec.overrides); steps.push(`${a}: ${rec.label}`) }
  }
  const rateOverrides = mergeOverrides(...rates)
  const accounts: Record<number, AccountChange> = {}
  for (const e of currentEcon(ds).filter(isDestroyer)) {
    const top = recommendedFix(rankFixes(ds, e.account, rateOverrides))
    if (top) accounts[e.account.id] = top.change
  }
  steps.push(`${Object.keys(accounts).length} of 24 loss-making accounts: agent drafts on the medium model, same bill. The rest need a conversation`)
  steps.push('New Pro plan, staged: grandfather 3 months + 15% cap per bill')
  const overrides = mergeOverrides(rateOverrides, { 'plan:pro': [{ effectiveFrom: PROPOSAL_DATE, value: NEW_PRO }] })
  return { overrides, accounts, steps }
}

// ---------- Case studies ----------

export interface CaseResult { id: number; title: string; pass: boolean; lines: string[]; baseline: string }

export function caseHeavyAgents(ds: Dataset, rates?: Overrides): CaseResult {
  const flagged = currentEcon(ds).filter(isDestroyer)
  const ranked = flagged.map((e) => rankFixes(ds, e.account))
  const gentle = ranked.map(recommendedFix).filter((f) => f !== null)
  const harsh = flagged.map((e) => windowEcon({ ...ds, accounts: [e.account], events: ds.events.filter((x) => x.accountId === e.account.id) }, CURRENT.from, CURRENT.to, { asIf: PROPOSAL_DATE, overrides: rates, accounts: { [e.account.id]: { plan: 'team', seats: Math.max(3, e.account.seats), agentCap: agentCap() } } })[0])
  const rises = harsh.map((x, k) => x.revenue / flagged[k].revenue).sort((a, b) => a - b)
  const quality = gentle[0]?.qualityDrop ?? 0
  return {
    id: 1, title: 'Loss-making accounts stop losing money without a bill shock',
    pass: gentle.length === flagged.length - 1 && gentle.every((f) => f.after.margin >= 0 && f.billChange === 0 && f.pausedShare === 0),
    lines: [`${gentle.length}/${flagged.length} stop losing money with the same bill and nothing paused (quality −${quality})`, `${flagged.length - gentle.length} has no safe fix and needs a conversation`],
    baseline: `Team plan + agent cap: ${harsh.filter((x) => x.margin >= 0).length}/${flagged.length} profitable, but bills become ${rises[0].toFixed(1)}x to ${rises[rises.length - 1].toFixed(1)}x and most agent runs pause`,
  }
}

export function caseRouting(ds: Dataset): CaseResult {
  const r = reviewAction(ds, 'agent_autodraft')
  const route = r.options.find((o) => o.id === 'route')
  const rate = r.options.find((o) => o.id === 'rate')
  return {
    id: 2, title: 'Routing to a cheaper model keeps margin without a price rise',
    pass: !!route && route.restoresFloor && route.priceChange === 0 && route.quality >= 85,
    lines: [`Auto-draft (agent): margin ${pct(r.margin)} vs floor ${pct(r.floor)}`, route ? `route to medium: ${pct(route.margin)} at the same ${route.rate} credits, quality ${r.quality.toFixed(0)} → ${route.quality.toFixed(0)}` : 'no routing option'],
    baseline: rate ? `rate-only: ${rate.oldRate} → ${rate.rate} credits (+${pct(rate.priceChange)} for customers)` : 'no rate option',
  }
}

export function caseRollout(ds: Dataset, approved?: Overrides): CaseResult & { naiveTrust: number; stagedTrust: number; naiveShocked: number; stagedShocked: number } {
  const econ = currentEcon(ds)
  const change = newProChange()
  const run = (o: RolloutOptions, comms: 'draft' | 'naive') => {
    const im = previewImpact(econ, change, o)
    const c = comms === 'draft' ? clarity(commsWriter.draft(change, im, o, approved)) : clarity(naiveComms())
    return { im, trust: trustScore(im, c).score }
  }
  const n = run(NAIVE, 'naive'), s = run(STAGED, 'draft')
  const ok = s.im.shocked.length === 0 && s.im.noticeOk === 1 && s.trust >= 80 && n.trust < 80 && Math.abs(s.im.marginFinal - n.im.marginFinal) < 1e-9
  return {
    id: 3, title: 'A naive price rise vs a staged rollout',
    pass: ok,
    lines: [
      `naive: ${n.im.shocked.length} bill-shocked, notice ≥ 30 days for ${pct(n.im.noticeOk)}, first-bill margin ${pct(n.im.marginFirst)}, trust ${n.trust}`,
      `staged (grandfather 3 mo + 15% cap): ${s.im.shocked.length} bill-shocked, notice ≥ 30 days for ${pct(s.im.noticeOk)}, first-bill margin ${pct(s.im.marginFirst)}, trust ${s.trust}`,
      `both end at ${pct(s.im.marginFinal)} plan margin; staged gives up ${usdK(n.im.revenueDelta - s.im.revenueDelta)} over 12 months`,
    ],
    baseline: `naive = flat rise from the next bill, generic notice`,
    naiveTrust: n.trust, stagedTrust: s.trust, naiveShocked: n.im.shocked.length, stagedShocked: s.im.shocked.length,
  }
}

export interface ForecastEval { wape: number; naiveWape: number; medianApe: number; naiveMedianApe: number; n: number }
/** Forecast each account's month on day 10 (held-out days 10..end) for Jul-Oct and compare with what happened. */
export function forecastEval(ds: Dataset, day = 10): ForecastEval {
  let ae = 0, an = 0, act = 0
  const apes: number[] = [], napes: number[] = []
  for (const m of ['2026-07', '2026-08', '2026-09', '2026-10']) {
    const start = `${m}-01`
    const end = addDays(new Date(Date.UTC(+m.slice(0, 4), +m.slice(5), 1)).toISOString().slice(0, 10), -1)
    const today = addDays(start, day)
    for (const a of ds.accounts) {
      const h = dailyCredits(ds, a.id, addDays(start, -30), end)
      const actual = h.filter((d) => d.date >= start).reduce((s, d) => s + d.user + d.agent, 0)
      if (actual <= 0) continue
      const f = forecastCycle(h, start, end, today).forecast
      const nf = naiveForecast(h, start, end, today)
      ae += Math.abs(f - actual); an += Math.abs(nf - actual); act += actual
      apes.push(Math.abs(f - actual) / actual); napes.push(Math.abs(nf - actual) / actual)
    }
  }
  const med = (xs: number[]) => { const s = [...xs].sort((a, b) => a - b); return s[Math.floor(s.length / 2)] }
  return { wape: ae / act, naiveWape: an / act, medianApe: med(apes), naiveMedianApe: med(napes), n: apes.length }
}

export function caseForecast(ds: Dataset): CaseResult & { fe: ForecastEval } {
  const fe = forecastEval(ds)
  return {
    id: 4, title: 'Cost preview: month-end forecast error vs actual',
    pass: fe.wape < 0.1,
    lines: [`${fe.n} account-months, forecast on day 10, scored on the held-out rest of the month`, `error (WAPE) ${pct(fe.wape, 1)} · median per account ${pct(fe.medianApe, 1)} (target < 10%)`],
    baseline: `straight-line run-rate: WAPE ${pct(fe.naiveWape, 1)} · median ${pct(fe.naiveMedianApe, 1)}`,
    fe,
  }
}

// ---------- §6 metrics ----------

export interface Metric { type: string; name: string; target: string; before: string; after: string; met: boolean | null; tradeOff?: string }
export function metrics(ds: Dataset): { rows: Metric[]; pkg: Package } {
  const pkg = approvedPackage(ds)
  const before = currentEcon(ds)
  const after = windowEcon(ds, CURRENT.from, CURRENT.to, { asIf: PROPOSAL_DATE, overrides: pkg.overrides, accounts: pkg.accounts })
  const nsB = northStar(before, AS_OF), nsA = northStar(after, PROPOSAL_DATE, pkg.overrides)
  const gB = totals(before).margin, gA = totals(after).margin
  const r3 = previewImpact(before, newProChange(), STAGED)
  const n3 = previewImpact(before, newProChange(), NAIVE)
  // Guardrail: try to ship every way; count changes that shipped without preview + (if needed) sign-off.
  const attempts = [
    { previewed: false, trust: 90, signOff: null },
    { previewed: true, trust: 21, signOff: null },
    { previewed: true, trust: 21, signOff: 'Head of Pricing' },
    { previewed: true, trust: 86, signOff: null },
  ]
  const unsafe = attempts.filter((a) => canShip(a).ok && (!a.previewed || (a.trust < 80 && !a.signOff))).length
  return {
    pkg,
    rows: [
      { type: 'North star', name: '% of revenue from actions above the margin floor', target: '70% → 95%', before: pct(nsB), after: pct(nsA), met: nsA >= 0.95, tradeOff: 'Reaching 95% needs a bill shock for all 24 loss-making accounts, so the target is missed on purpose' },
      { type: 'Margin', name: 'Gross margin on AI features', target: '53% → 65%', before: pct(gB), after: pct(gA), met: gA >= 0.65 },
      { type: 'Trust', name: 'Surprise-bill tickets after a price change', target: '−80%', before: 'needs real users', after: 'needs real users', met: null },
      { type: 'Trust', name: 'Accounts with > 20% increase given ≥ 30 days notice', target: '100%', before: `${pct(n3.noticeOk)} (naive)`, after: pct(r3.noticeOk), met: r3.noticeOk === 1 },
      { type: 'Usage', name: 'Usage per active account after the cost preview ships', target: '≥ 0% change', before: 'needs real users', after: 'needs real users', met: null },
      { type: 'Guardrail', name: 'Changes shipped without preview + sign-off', target: '0', before: `${attempts.length} attempts`, after: String(unsafe), met: unsafe === 0 },
    ],
  }
}

export { subsidyMap }
const pct = (x: number, dp = 0) => `${(x * 100).toFixed(dp)}%`
const usdK = (x: number) => `$${Math.round(x).toLocaleString('en-US')}`
