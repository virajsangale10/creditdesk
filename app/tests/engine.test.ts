import { describe, expect, it } from 'vitest'
import { AS_OF } from '../src/config/config'
import { calibrate } from '../src/data/calibration'
import { DEMO_ACCOUNT, HERO_ACCOUNT, draftly, generateDraftly } from '../src/data/generate'
import { rankFixes } from '../src/engine/fixes'
import { budgetLevel, cycleOf, dailyCredits, forecastCycle, naiveForecast, quote, type DailyCredits } from '../src/engine/forecast'
import { addDays, totals } from '../src/engine/margin'
import { PROPOSAL_DATE, recommend, reviewAction } from '../src/engine/proposals'
import { alerts, currentEcon, subsidyMap } from '../src/engine/radar'
import { compareScenarios } from '../src/engine/scenarios'

const ds = draftly()

describe('generator', () => {
  it('is repeatable (same seed → same data)', () => {
    const a = generateDraftly(), b = generateDraftly()
    expect(a.events.length).toBe(b.events.length)
    expect(a.events[1234]).toEqual(b.events[1234])
  })
  it('has the PRD shape: 300 accounts, 4 plans, 8 actions, 3 tiers, 6 months', () => {
    expect(ds.accounts.length).toBe(300)
    expect(new Set(ds.accounts.map((a) => a.plan)).size).toBe(4)
    expect(new Set(ds.events.map((e) => e.action)).size).toBe(8)
    expect(ds.start).toBe('2026-06-01')
    expect(ds.end).toBe('2026-11-27')
  })
})

describe('calibration targets (PRD public figures)', () => {
  for (const c of calibrate(ds)) {
    it(`${c.label}: ${(c.target * 100).toFixed(0)}% ± ${(c.tolerance * 100).toFixed(1)}`, () => {
      expect(Math.abs(c.actual - c.target)).toBeLessThanOrEqual(c.tolerance)
    })
  }
})

describe('radar', () => {
  const econ = currentEcon(ds)
  it('subsidy map: x% of accounts use y% of inference; z% subsidise them', () => {
    const s = subsidyMap(econ)
    expect(s.subsidised.every((e) => e.margin < 0)).toBe(true)
    expect(s.subsidisers.every((e) => e.margin >= 0.85)).toBe(true)
    expect(s.x).toBeCloseTo(0.08, 2)
  })
  it('alerts on the two actions below the floor, and only warns on draft documents', () => {
    const a = alerts(ds, econ).filter((x) => x.kind === 'action')
    expect(a.filter((x) => x.level === 'below').map((x) => x.id).sort()).toEqual(['agent_autodraft', 'research_report'])
    expect(a.find((x) => x.id === 'draft_doc')?.level).toBe('near')
  })
  it('totals tie out to the account rows', () => {
    const t = totals(econ)
    expect(t.revenue).toBeCloseTo(econ.reduce((s, e) => s + e.revenue, 0), 6)
  })
})

describe('rate proposals (PRD flow 1)', () => {
  const r = reviewAction(ds, 'research_report')
  it('rate-only restores the floor at 18 credits', () => {
    const o = r.options.find((x) => x.id === 'rate')!
    expect(o.rate).toBe(18)
    expect(o.margin).toBeGreaterThanOrEqual(r.floor)
  })
  it('routing alone is not enough; routing + 16 credits is', () => {
    expect(r.options.find((x) => x.id === 'route')!.restoresFloor).toBe(false)
    const combo = r.options.find((x) => x.id === 'route_rate')!
    expect(combo.rate).toBe(16)
    expect(combo.restoresFloor).toBe(true)
  })
  it('recommends the smaller price rise that keeps quality ≥ 85', () => {
    const rec = recommend(r)!
    expect(rec.id).toBe('route_rate')
    expect(rec.quality).toBeGreaterThanOrEqual(85)
  })
  it('proposes nothing for an action above its floor', () => {
    expect(reviewAction(ds, 'short_answer').options).toEqual([])
  })
})

describe('fix ranking (PRD flow 2)', () => {
  const hero = ds.accounts.find((a) => a.id === HERO_ACCOUNT)!
  it('Account #117: $200 plan, ~$1,400 inference, agents ~70% of cost', () => {
    const e = currentEcon(ds).find((x) => x.account.id === HERO_ACCOUNT)!
    expect(e.revenue).toBe(200)
    expect(e.cost).toBeGreaterThan(1300)
    expect(e.cost).toBeLessThan(1500)
    expect(e.agentShare).toBeCloseTo(0.7, 1)
  })
  it('ranks floor-restoring fixes first, then by customer impact: Team + agent cap wins', () => {
    const fx = rankFixes(ds, hero)
    expect(fx[0].id).toBe('team_cap')
    expect(fx[0].billShock).toBe(true) // +819%: needs a named sign-off
    expect(fx.find((f) => f.id === 'cap_agents')!.billShock).toBe(false)
    const firstMiss = fx.findIndex((f) => !f.restoresFloor)
    expect(fx.slice(firstMiss).every((f) => !f.restoresFloor)).toBe(true)
    for (let i = 1; i < firstMiss; i++) expect(fx[i].customerImpact).toBeGreaterThanOrEqual(fx[i - 1].customerImpact)
  })
})

describe('forecast', () => {
  const flat = (from: string, days: number, user: number, agent: number): DailyCredits[] =>
    Array.from({ length: days }, (_, i) => ({ date: addDays(from, i), user, agent }))
  it('is exact on a flat series', () => {
    const h = flat('2026-10-01', 40, 10, 2)
    const f = forecastCycle(h, '2026-11-01', '2026-11-30', '2026-11-10')
    expect(f.used).toBeCloseTo(9 * 12)
    expect(f.forecast).toBeCloseTo(30 * 12)
    expect(naiveForecast(h, '2026-11-01', '2026-11-30', '2026-11-10')).toBeCloseTo(360)
  })
  it('keeps agent credits separate', () => {
    const f = forecastCycle(flat('2026-10-01', 40, 10, 2), '2026-11-01', '2026-11-30', '2026-11-10')
    expect(f.forecastAgent).toBeCloseTo(60)
  })
  it('finds the billing cycle', () => {
    expect(cycleOf('2026-11-28', 24)).toEqual({ start: '2026-11-24', end: '2026-12-23' })
    expect(cycleOf('2026-11-20', 24)).toEqual({ start: '2026-10-24', end: '2026-11-23' })
    expect(cycleOf('2026-11-28', 1)).toEqual({ start: '2026-11-01', end: '2026-11-30' })
  })
  it('raises budget alerts at 50 / 80 / 100%', () => {
    expect([400, 500, 800, 1000, 1020].map((x) => budgetLevel(x, 1000))).toEqual([0, 50, 80, 100, 100])
  })
  it('customer preview (PRD flow 4): ~16 credits ≈ ₹55, ~840 left, forecast ~1,020', () => {
    const rec = recommend(reviewAction(ds, 'research_report'))!
    const q = quote('research_report', PROPOSAL_DATE, rec.overrides)
    expect(q.credits).toBe(16)
    expect(Math.round(q.inr)).toBe(55)
    const demo = ds.accounts.find((a) => a.id === DEMO_ACCOUNT)!
    const c = cycleOf(AS_OF, demo.cycleDay)
    const f = forecastCycle(dailyCredits(ds, demo.id, addDays(c.start, -40), ds.end), c.start, c.end, AS_OF)
    expect(1000 - f.used).toBeGreaterThan(820)
    expect(1000 - f.used).toBeLessThan(860)
    expect(f.forecast).toBeGreaterThan(1000)
    expect(f.forecast).toBeLessThan(1050)
  })
})

describe('scenario compare', () => {
  const res = compareScenarios(currentEcon(ds))
  it('prices the same customers four ways; today ties out to billed revenue', () => {
    expect(res.map((r) => r.model.id).sort()).toEqual(['hybrid', 'seat', 'tiers', 'usage'])
    const today = res.find((r) => r.model.id === 'hybrid')!
    expect(today.revenue).toBeCloseTo(totals(currentEcon(ds)).revenue, 6)
    expect(today.winners + today.losers).toBe(0)
  })
  it('pure usage makes agent-heavy accounts the biggest losers', () => {
    const u = res.find((r) => r.model.id === 'usage')!
    const agent = u.segments.find((s) => s.segment === 'agent')!
    expect(agent.vsToday).toBeGreaterThan(1)
  })
})
