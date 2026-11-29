import { describe, expect, it } from 'vitest'
import { CONFIG, SHOCKS, planAt, rateAt, valueAt, versionAt } from '../src/config/config'
import { bill, costPerCall, creditValue, grossMargin, partsOf, rateMargin } from '../src/engine/margin'
import type { UsageEvent } from '../src/domain/types'

describe('gross margin: the one definition', () => {
  it('is (revenue − inference cost) / revenue', () => {
    expect(grossMargin(100, 47)).toBeCloseTo(0.53)
    expect(grossMargin(200, 1400)).toBeCloseTo(-6)
    expect(grossMargin(0, 0)).toBe(0)
    expect(grossMargin(0, 5)).toBe(-Infinity)
  })
})

describe('versioned config', () => {
  it('reads the value live on a date', () => {
    expect(valueAt('price:large:in', '2026-08-31')).toBe(3)
    expect(valueAt('price:large:in', SHOCKS.priceChange.date)).toBe(3.5)
    expect(valueAt('tokenmult:research_report:large', '2026-09-30')).toBe(1)
    expect(valueAt('tokenmult:research_report:large', SHOCKS.tokenJump.date)).toBe(1.4)
  })
  it('layers proposed versions without changing the live config', () => {
    const o = { 'rate:research_report:large': [{ effectiveFrom: '2026-12-01', value: 16 }] }
    expect(rateAt('research_report', 'large', '2026-11-30', o)).toBe(12)
    expect(rateAt('research_report', 'large', '2026-12-01', o)).toBe(16)
    expect(rateAt('research_report', 'large', '2026-12-01')).toBe(12)
  })
  it('labels every price illustrative and every policy internal', () => {
    for (const e of CONFIG) expect(['illustrative', 'internal']).toContain(e.source)
    expect(CONFIG.filter((e) => e.id.startsWith('price:')).every((e) => e.source === 'illustrative')).toBe(true)
    expect(versionAt('fx:usd_inr', '2026-11-28')).toBeDefined()
  })
})

describe('cost per call', () => {
  it('is tokens × $ per 1M tokens', () => {
    // 12,000 in × $3 + 3,360 out × $15 per 1M = $0.0864
    expect(costPerCall('research_report', 'large', '2026-08-15')).toBeCloseTo(0.0864, 6)
  })
  it('compounds the price change and the token jump (×1.167 × 1.4)', () => {
    expect(costPerCall('research_report', 'large', '2026-11-15')).toBeCloseTo(0.0864 * (3.5 / 3) * 1.4, 6)
  })
  it('sizes short and long research queries around the base', () => {
    const s = costPerCall('research_report', 'large', '2026-08-15', 'short')
    const l = costPerCall('research_report', 'large', '2026-08-15', 'long')
    expect((s + l) / 2).toBeCloseTo(costPerCall('research_report', 'large', '2026-08-15'), 9)
  })
})

describe('exchange-rate margins (PRD flow 1)', () => {
  it('research falls 64% → 41% at 12 credits on Pro', () => {
    expect(rateMargin('research_report', 'large', 'pro', '2026-08-15')).toBeCloseTo(0.64, 2)
    expect(rateMargin('research_report', 'large', 'pro', '2026-11-15')).toBeCloseTo(0.412, 2)
  })
  it('values a credit at fee ÷ included credits', () => {
    expect(creditValue('pro', '2026-11-28')).toBeCloseTo(0.02)
    expect(creditValue('max', '2026-11-28')).toBeCloseTo(200 / 10000)
  })
})

describe('bills', () => {
  it('adds overage beyond the included credits', () => {
    expect(bill(planAt('pro', '2026-11-28'), 1, 2000)).toBe(50)
    expect(bill(planAt('pro', '2026-11-28'), 1, 3000)).toBeCloseTo(62.5)
  })
  it('charges Team per seat and pools credits', () => {
    expect(bill(planAt('team', '2026-11-28'), 5, 10000)).toBe(200)
    expect(bill(planAt('team', '2026-11-28'), 5, 12000)).toBeCloseTo(250)
  })
  it('never charges overage on Max (unlimited)', () => {
    expect(bill(planAt('max', '2026-11-28'), 1, 500000)).toBe(200)
  })
  it('prorates partial cycles', () => {
    expect(bill(planAt('starter', '2026-11-28'), 1, 0, 0.5)).toBe(10)
  })
})

describe('routing', () => {
  const ev: UsageEvent = { accountId: 1, date: '2026-11-01', action: 'research_report', model: 'large', calls: 10, shortCalls: 4 }
  it('keeps the recorded tier for history', () => {
    expect(partsOf(ev)).toEqual([{ model: 'large', short: 4, long: 6 }])
  })
  it('re-routes short queries under a proposed policy', () => {
    const o = { 'route:research_report': [{ effectiveFrom: '2026-12-01', value: { default: 'large', short: 'medium' } }] }
    expect(partsOf(ev, { asIf: '2026-12-01', overrides: o })).toEqual([
      { model: 'large', short: 0, long: 6 },
      { model: 'medium', short: 4, long: 0 },
    ])
  })
})
