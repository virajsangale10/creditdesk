// npm run eval: calibration, PRD §9 case studies, planted-case recall/precision vs a naive baseline,
// §6 metrics, and the PRD §8 flows recomputed from the data.
import { AS_OF } from '../src/config/config'
import { calibrate } from '../src/data/calibration'
import { DEMO_ACCOUNT, HERO_ACCOUNT, draftly } from '../src/data/generate'
import { caseForecast, caseHeavyAgents, caseRollout, caseRouting, detections, metrics } from '../src/engine/evaluate'
import { rankFixes, recommendedFix } from '../src/engine/fixes'
import { cycleOf, dailyCredits, forecastCycle, quote } from '../src/engine/forecast'
import { addDays } from '../src/engine/margin'
import { PROPOSAL_DATE, recommend, reviewAction } from '../src/engine/proposals'
import { currentEcon } from '../src/engine/radar'

const t0 = Date.now()
const ds = draftly()
const p = (x: number, dp = 0) => `${(x * 100).toFixed(dp)}%`
let failures = 0
const check = (ok: boolean) => { if (!ok) failures++; return ok ? 'PASS' : 'FAIL' }

console.log(`\nCreditDesk eval · ${ds.name} (synthetic) · ${ds.accounts.length} accounts · ${ds.events.length.toLocaleString('en-US')} daily usage events · ${ds.start} → ${ds.end}`)
console.log('All prices are illustrative.\n')

console.log('## Data tuning (targets I chose; only the 53% comes from published articles)\n')
console.log('| Target | Source | Target | Actual | |\n|---|---|---|---|---|')
const cal = calibrate(ds)
for (const c of cal) console.log(`| ${c.label} | ${c.source} | ${p(c.target)} ± ${p(c.tolerance, 1)} | ${p(c.actual, 1)} | ${check(c.ok)} |`)

console.log('\n## Case studies (PRD §9)\n')
const research = recommend(reviewAction(ds, 'research_report'))
const c1 = caseHeavyAgents(ds, research?.overrides)
const c3 = caseRollout(ds, research?.overrides)
for (const c of [c1, caseRouting(ds), c3, caseForecast(ds)]) {
  console.log(`${c.id}. ${c.title} … ${check(c.pass)}`)
  for (const l of c.lines) console.log(`   ${l}`)
  console.log(`   baseline: ${c.baseline}`)
}

console.log('\n## Planted cases: recall / precision\n')
console.log('| Detector | Planted | Caught | Recall | Precision | Missed | False alarms |\n|---|---|---|---|---|---|---|')
for (const d of detections(ds)) {
  check(d.recall === 1 && d.precision === 1)
  console.log(`| ${d.name} | ${d.planted} | ${d.caught} | ${p(d.recall)} | ${p(d.precision)} | ${d.missed.join(', ') || '—'} | ${d.falseAlarms.join(', ') || '—'} |`)
}
console.log('Boundary cases that must not fire: heavy-but-profitable Max accounts; Pro accounts just under the bill-shock line; Draft document near (not below) the floor.')

console.log('\n## §6 metrics: before → after the approved package\n')
const m = metrics(ds)
console.log('Package: ' + m.pkg.steps.join(' · '))
console.log('\n| Type | Metric | Target | Before | After | |\n|---|---|---|---|---|---|')
for (const r of m.rows) {
  if (r.met === false && !r.tradeOff) failures++
  console.log(`| ${r.type} | ${r.name} | ${r.target} | ${r.before} | ${r.after} | ${r.met === null ? 'needs real users' : r.met ? 'PASS' : r.tradeOff ? `MISSED: ${r.tradeOff}` : 'FAIL'} |`)
}

console.log('\n## PRD §8 flows, recomputed from the data\n')
const rv = reviewAction(ds, 'research_report')
const before = cal.find((c) => c.id === 'research_before')!.actual
console.log(`1. Research margin ${p(before)} → ${p(rv.margin)}. Options: ${rv.options.map((o) => `${o.label} (${p(o.margin)})`).join(' · ')}. Recommended: ${research?.label}.`)
const hero = currentEcon(ds).find((e) => e.account.id === HERO_ACCOUNT)!
const fx = rankFixes(ds, hero.account, research?.overrides)
console.log(`2. ${hero.account.name}: $${hero.revenue} plan, $${Math.round(hero.cost).toLocaleString('en-US')} inference, agents ${p(hero.agentShare)} of cost → ${recommendedFix(fx)?.label ?? 'no safe fix, talk to the customer'}. Harshest that reaches the floor: bill $${Math.round(Math.max(...fx.map((f) => f.after.revenue))).toLocaleString('en-US')}.`)
console.log(`3. New Pro plan: ${c3.naiveShocked} bill-shocked accounts → grandfather 3 months + 15% cap → ${c3.stagedShocked} shocked, trust score ${c3.stagedTrust} (naive: ${c3.naiveTrust}).`)
const demo = ds.accounts.find((a) => a.id === DEMO_ACCOUNT)!
const cyc = cycleOf(AS_OF, demo.cycleDay)
const f = forecastCycle(dailyCredits(ds, demo.id, addDays(cyc.start, -40), ds.end), cyc.start, cyc.end, AS_OF)
const q = quote('research_report', PROPOSAL_DATE, research?.overrides)
console.log(`4. Customer (${demo.name}, Starter, 1,000 credits): "~${q.credits} credits (≈ ₹${Math.round(q.inr)}) · ${Math.round(1000 - f.used)} left · month-end forecast ${Math.round(f.forecast).toLocaleString('en-US')} of 1,000".`)

console.log(`\n${failures === 0 ? 'All checks passed.' : `${failures} check(s) failed.`} (${((Date.now() - t0) / 1000).toFixed(1)}s)`)
;(globalThis as unknown as { process: { exitCode: number } }).process.exitCode = failures ? 1 : 0
