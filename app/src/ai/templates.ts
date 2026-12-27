// Template / rule implementations of the AI seams. No API keys, no network.
import { ACTIONS, AS_OF, SHOCKS, actionById, valueAt, type Overrides } from '../config/config'
import type { ActionId } from '../domain/types'
import { recommend } from '../engine/proposals'
import { actionTrend } from '../engine/radar'
import { effectiveDate } from '../engine/rollout'
import { fmtDate, pct0, usd } from '../lib'
import type { CommsDraft, CommsWriter, FixRanker, Narrator, RateProposer } from './interfaces'

export const rateProposer: RateProposer = {
  propose(review) {
    const rec = recommend(review)
    if (!rec) return { recommended: null, reason: review.options.length ? 'No option restores the floor without dropping quality below 85.' : 'Above the floor: nothing to change.' }
    const others = review.options.filter((o) => o !== rec && o.restoresFloor)
    const vs = others.length ? ` The alternative, ${others[0].label.toLowerCase()}, is a ${pct0(others[0].priceChange)} price rise.` : ''
    return { recommended: rec, reason: `Smallest price change that restores the ${pct0(review.floor)} floor while keeping quality at ${rec.quality.toFixed(0)}/100.${vs}` }
  },
}

export const fixRanker: FixRanker = {
  // Rules version: keep the engine order (gentle fixes that stop the loss first).
  rank: (fixes) => fixes,
}

/** Plain-language exchange rate: "1 credit ≈ 1 short answer; a long report ≈ 16". */
export function exchangeLine(date: string, o?: Overrides): string {
  const rate = (a: ActionId) => valueAt(`rate:${a}:large`, date, o)
  return `1 credit ≈ 1 short answer; a long report ≈ ${rate('research_report')}`
}

export const commsWriter: CommsWriter = {
  draft(change, impact, r, approved) {
    const from = change.from, to = change.to
    const eff = effectiveDate(r)
    const firstBill = r.grandfatherMonths > 0 ? `your bill stays the same for ${r.grandfatherMonths} months` : 'the new price applies from your next bill'
    const capLine = r.capPct !== null ? ` No bill will go up by more than ${pct0(r.capPct)} from one month to the next.` : ''
    const plan = `${to.label}: ${usd(to.price)} a month with ${to.included?.toLocaleString('en-US')} credits, then ${usd(to.overage ?? 0, 3)} a credit.`
    const rate = exchangeLine(eff, approved)
    const changelog = `${fmtDate(eff)}: new ${to.label} plan. ${plan} ${rate}. Existing customers: ${firstBill}.${capLine}`
    const typical = impact.rows.length ? impact.rows.map((x) => x.newBill - x.oldBill).sort((a, b) => a - b)[Math.floor(impact.rows.length / 2)] : 0
    const email: CommsDraft['email'] = {
      shocked: {
        subject: `Your ${to.label} bill will change. Here is what you will pay.`,
        body: `You use more than ${to.included?.toLocaleString('en-US')} credits most months, so the new plan costs you more. Today you pay about ${usd(from.price)} plus overage. ${firstBill[0].toUpperCase() + firstBill.slice(1)}.${capLine} ${rate}. You can set a monthly budget cap in Settings, or reply to this email and we will help you pick a plan.`,
      },
      pay_more: {
        subject: `${to.label} is changing on ${fmtDate(eff)}`,
        body: `The ${to.label} plan moves from ${usd(from.price)} to ${usd(to.price)} a month. For most accounts like yours that is about ${usd(typical)} more a month. ${firstBill[0].toUpperCase() + firstBill.slice(1)}.${capLine} ${rate}.`,
      },
      pay_less_or_same: {
        subject: `${to.label} is changing. Your bill does not go up.`,
        body: `We are updating the ${to.label} plan on ${fmtDate(eff)}. Based on your usage, your bill stays the same or goes down. ${rate}.`,
      },
    }
    const inApp = `New ${to.label} plan from ${fmtDate(eff)}. ${firstBill[0].toUpperCase() + firstBill.slice(1)}. See what you will pay before each action.`
    const faq = [
      { q: 'What does a credit buy?', a: `${rate}. The app shows the cost before you run an action.` },
      { q: 'Why is the price changing?', a: 'Long reports now take more work to produce. We would rather change the plan openly than limit what you can do.' },
      { q: 'Can I stop surprise bills?', a: 'Yes. Set a monthly budget cap. We alert you at 50%, 80% and 100% of it.' },
    ]
    return { changelog, email, inApp, faq }
  },
}

/** Naive comms for the baseline: what a team ships without CreditDesk. */
export const naiveComms = (): CommsDraft => {
  const t = 'Pricing update: Pro plan pricing and credit allowances are being updated to reflect increased inference costs.'
  return { changelog: t, email: { shocked: { subject: 'Pricing update', body: t }, pay_more: { subject: 'Pricing update', body: t }, pay_less_or_same: { subject: 'Pricing update', body: t } }, inApp: t, faq: [] }
}

// ---------- Copy clarity ----------

const JARGON = /\b(tokens?|inference|cogs|llm|margin|model|reflect)\b/i
export interface ClarityCheck { id: string; label: string; pass: boolean }
/** Plain-language checks on customer copy (the clarity part of the trust score). */
export function clarityChecks(d: CommsDraft): ClarityCheck[] {
  const texts = [d.changelog, d.inApp, ...Object.values(d.email).map((e) => e.body), ...d.faq.map((f) => f.a)]
  const all = texts.join(' ')
  const sentences = all.split(/(?<=[.!?])\s+/).filter((s) => s.trim().length > 0)
  const words = sentences.map((s) => s.split(/\s+/).length)
  return [
    { id: 'short', label: 'Sentences average ≤ 20 words', pass: words.reduce((s, x) => s + x, 0) / Math.max(1, words.length) <= 20 },
    { id: 'jargon', label: 'No jargon (tokens, inference, margin, model)', pass: !JARGON.test(all) },
    { id: 'rate', label: 'Explains what a credit buys', pass: /1 credit ≈/.test(all) },
    { id: 'date', label: 'Names the date it starts', pass: /\b\d{1,2} \w{3} \d{4}\b/.test(all) },
    { id: 'money', label: 'Says what the customer will pay in money', pass: /\$\d/.test(d.email.pay_more.body) && /\$\d/.test(d.email.shocked.body) },
    { id: 'control', label: 'Tells customers how to stay in control', pass: /budget cap/i.test(all) && d.faq.length > 0 },
    { id: 'every_segment', label: 'Every affected segment has its own message', pass: new Set(Object.values(d.email).map((e) => e.body)).size === 3 },
    { id: 'no_hedge', label: 'No vague wording ("being updated", "may change")', pass: !/being updated|may change|subject to change/i.test(all) },
  ]
}
export const clarity = (d: CommsDraft) => { const c = clarityChecks(d); return c.filter((x) => x.pass).length / c.length }

// ---------- Narrator ----------

export const narrator: Narrator = {
  actionDrop(ds, action, review) {
    const t = actionTrend(ds, action)
    const a = actionById(action)
    const before = t.find((x) => x.month === '2026-08')!.margin
    const now = review.margin
    const rec = recommend(review)
    const fix = rec ? ` Proposed: ${rec.label.toLowerCase()}, which brings it to ${pct0(rec.margin)}.` : ''
    const why = action === 'research_report'
      ? `the large model got more expensive on ${fmtDate(SHOCKS.priceChange.date)}, and on ${fmtDate(SHOCKS.tokenJump.date)} research moved to large-v2, which spends about 40% more tokens per report. The credit price stayed at ${review.rate}`
      : `the large model got more expensive on ${fmtDate(SHOCKS.priceChange.date)} while the credit price stayed at ${review.rate}`
    return `${a.label} margin fell from ${pct0(before)} to ${pct0(now)} because ${why}.${fix}`
  },
  account(e, top) {
    const fix = top
      ? ` Suggested: ${top.label.toLowerCase()}. Margin goes to ${pct0(top.after.margin)} and the bill stays at ${usd(top.after.revenue)}.`
      : ` No fix is safe to suggest: each one either keeps losing money or changes the bill or the service sharply. Talk to this customer first. If they leave, you lose ${usd(e.revenue)} of revenue and ${usd(e.cost)} of cost a month.`
    return `${e.account.name} pays ${usd(e.revenue)} a month on ${e.plan[0].toUpperCase() + e.plan.slice(1)} but used ${usd(e.cost)} of inference; agent actions are ${pct0(e.agentShare)} of that cost.${fix}`
  },
  rollout(impact, r, trust) {
    const threshold = valueAt('policy:trust_threshold', AS_OF)
    const plan = r.grandfatherMonths || r.capPct !== null
      ? `With ${[r.grandfatherMonths ? `${r.grandfatherMonths} months of grandfathering` : '', r.capPct !== null ? `a ${pct0(r.capPct)} cap per bill` : ''].filter(Boolean).join(' and ')}, ${impact.shocked.length} accounts see a jump above 20%`
      : `Shipped as is, ${impact.shocked.length} accounts see their bill jump more than 20%`
    return `${impact.payMore} of ${impact.rows.length} accounts pay more. ${plan}. Plan margin goes from ${pct0(impact.marginBefore)} to ${pct0(impact.marginFinal)} once fully rolled out. Trust score ${trust} (${trust >= threshold ? 'can ship' : `below ${threshold}: needs sign-off`}).`
  },
}

export const ACTION_IDS = ACTIONS.map((a) => a.id)

/** Headline for a rate proposal, e.g. "Routing short research queries to the medium model and raising 12 → 16 credits restores margin to 62%." */
export function proposalHeadline(o: import('../engine/proposals').RateOption, action: ActionId): string {
  const label = actionById(action).label.toLowerCase().replace(/ report$/, '')
  const where = o.routing.short ? `short ${label} queries to the ${o.routing.short} model` : `${label} to the ${o.routing.default} model`
  if (o.id === 'rate') return `Raising ${o.oldRate} → ${o.rate} credits restores margin to ${pct0(o.margin)}.`
  if (o.id === 'route') return `Routing ${where} keeps margin at ${pct0(o.margin)} with no price change.`
  return `Routing ${where} and raising ${o.oldRate} → ${o.rate} credits restores margin to ${pct0(o.margin)}.`
}

/** Customer Success message for an account fix (drafted, reviewed by a human, never sent automatically). */
export function csMessage(e: import('../engine/margin').AccountEcon, fix: import('../engine/fixes').Fix): string {
  const cap = fix.change.agentCap ? ` Background agents will pause after ${fix.change.agentCap.toLocaleString('en-US')} credits a month, and you can raise that cap any time.` : ''
  if (!fix.change.plan && !fix.change.customPlan) {
    const what = fix.id === 'cap_agents' ? `background agents will pause after ${fix.change.agentCap!.toLocaleString('en-US')} credits a month, and you can ask us to raise that` : 'automatic drafts will run on a lighter AI model. In our made-up scores, quality goes from 92 to 86 out of 100'
    return `Hi, a change to your ${e.plan[0].toUpperCase() + e.plan.slice(1)} plan from ${fmtDate('2026-12-01')}: ${what}. Your bill stays at ${usd(fix.after.revenue)} a month. If this affects your work, reply and we will look at it with you.`
  }
  const plan = fix.change.plan ? `the ${fix.change.plan[0].toUpperCase() + fix.change.plan.slice(1)} plan${fix.change.seats ? ` (${fix.change.seats} seats)` : ''}` : 'a plan with included credits and overage'
  return `Hi, your team runs far more Draftly work than the ${e.plan[0].toUpperCase() + e.plan.slice(1)} plan was built for: about ${Math.round(e.credits).toLocaleString('en-US')} credits last month. From ${fmtDate('2026-12-01')} we'd like to move you to ${plan}. At your current usage that is about ${usd(fix.after.revenue)} a month instead of ${usd(e.revenue)}.${cap} 1 credit ≈ 1 short answer. Can we book 20 minutes to walk through it?`
}

/** One-line takeaway for scenario compare, from the computed segment results. */
export function scenarioTakeaway(rs: import('../engine/scenarios').ScenarioResult[]): string {
  const others = rs.filter((r) => r.model.id !== 'hybrid')
  const agent = (r: (typeof rs)[number]) => r.segments.find((s) => s.segment === 'agent')!.vsToday
  const hi = [...others].sort((a, b) => agent(b) - agent(a))[0]
  const lo = [...others].sort((a, b) => agent(a) - agent(b))[0]
  const best = [...rs].sort((a, b) => b.margin - a.margin)[0]
  const signed = (x: number) => `${x > 0 ? '+' : ''}${pct0(x)}`
  return `${hi.model.label} makes agent-heavy accounts pay for what they use (${signed(agent(hi))}); ${lo.model.label.toLowerCase()} lets them ride free (${signed(agent(lo))}). Highest margin: ${best.model.label.toLowerCase()} at ${pct0(best.margin)}.`
}
