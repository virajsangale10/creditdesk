import { describe, expect, it } from 'vitest'
import { clarity, clarityChecks, commsWriter, naiveComms } from '../src/ai/templates'
import { draftly } from '../src/data/generate'
import { currentEcon } from '../src/engine/radar'
import { NAIVE, STAGED, billPath, canShip, newProChange, previewImpact, trustScore, type Impact } from '../src/engine/rollout'

describe('bill path', () => {
  it('naive: the full new bill from month 1', () => {
    expect(billPath(50, 75, NAIVE).slice(0, 2)).toEqual([75, 75])
  })
  it('grandfathers N months, then caps each step', () => {
    const p = billPath(50, 75, STAGED)
    expect(p.slice(0, 3)).toEqual([50, 50, 50])
    expect(p[3]).toBeCloseTo(57.5) // +15%
    expect(p[4]).toBeCloseTo(66.125)
    expect(p[5]).toBeCloseTo(75) // reached, then flat
    expect(p[11]).toBeCloseTo(75)
  })
  it('phases in over N bills', () => {
    expect(billPath(100, 130, { noticeDays: 30, grandfatherMonths: 0, phaseSteps: 3, capPct: null }).slice(0, 4)).toEqual([110, 120, 130, 130])
  })
  it('passes decreases straight through', () => {
    expect(billPath(60, 50, STAGED)[3]).toBe(50)
  })
})

describe('impact preview of the new Pro plan (PRD flow 3)', () => {
  const ds = draftly()
  const econ = currentEcon(ds)
  const naive = previewImpact(econ, newProChange(), NAIVE)
  const staged = previewImpact(econ, newProChange(), STAGED)
  it('flags ~22 bill-shocked accounts under a naive rise', () => {
    expect(naive.shocked.length).toBe(22)
    expect(naive.shocked.every((r) => r.account.archetype === 'pro_shock')).toBe(true)
  })
  it('does not count an exactly-20% increase as bill shock (boundary)', () => {
    const edge = naive.rows.filter((r) => r.account.archetype === 'pro_edge')
    expect(edge.length).toBeGreaterThan(0)
    for (const r of edge) { expect(r.change).toBeCloseTo(0.2, 9); expect(r.shocked).toBe(false) }
  })
  it('staged: nobody shocked, everyone with a > 20% increase gets ≥ 30 days notice', () => {
    expect(staged.shocked.length).toBe(0)
    expect(staged.bigIncrease.length).toBe(naive.bigIncrease.length)
    expect(staged.noticeOk).toBe(1)
    expect(naive.noticeOk).toBe(0)
  })
  it('ends at the same margin, gives up revenue during the rollout', () => {
    expect(staged.marginFinal).toBeCloseTo(naive.marginFinal, 9)
    expect(staged.marginFirst).toBeLessThan(naive.marginFirst)
    expect(staged.revenueDelta).toBeLessThan(naive.revenueDelta)
  })
  it('trust score ≈ 86 staged, far below the threshold naive', () => {
    const s = trustScore(staged, clarity(commsWriter.draft(newProChange(), staged, STAGED)))
    const n = trustScore(naive, clarity(naiveComms()))
    expect(s.score).toBeGreaterThanOrEqual(84)
    expect(s.score).toBeLessThanOrEqual(90)
    expect(n.score).toBeLessThan(30)
  })
})

describe('trust score parts', () => {
  const imp = (over: Partial<Impact>): Impact => ({ rows: [], payMore: 0, payLess: 0, same: 0, shocked: [], bigIncrease: [], noticeOk: 1, marginBefore: 0, marginFirst: 0, marginFinal: 0, revenueDelta: 0, ...over })
  it('is 100 for a change nobody pays more for, with perfectly clear copy', () => {
    expect(trustScore(imp({}), 1).score).toBe(100)
  })
  it('weights notice 30 · shock 30 · size 20 · clarity 20', () => {
    expect(trustScore(imp({}), 0).score).toBe(80)
  })
})

describe('copy clarity', () => {
  it('naive copy fails the plain-language checks', () => {
    expect(clarity(naiveComms())).toBeLessThan(0.5)
  })
  it('drafted copy explains what a credit buys and how to stay in control', () => {
    const ds = draftly()
    const im = previewImpact(currentEcon(ds), newProChange(), STAGED)
    const checks = clarityChecks(commsWriter.draft(newProChange(), im, STAGED))
    expect(checks.find((c) => c.id === 'rate')!.pass).toBe(true)
    expect(checks.find((c) => c.id === 'control')!.pass).toBe(true)
    expect(checks.find((c) => c.id === 'jargon')!.pass).toBe(true)
  })
})

describe('ship gate', () => {
  it('needs a preview', () => expect(canShip({ previewed: false, trust: 95 }).ok).toBe(false))
  it('needs a sign-off below the threshold', () => {
    expect(canShip({ previewed: true, trust: 79 }).ok).toBe(false)
    expect(canShip({ previewed: true, trust: 79, signOff: 'Neha' }).ok).toBe(true)
  })
  it('ships at or above the threshold', () => expect(canShip({ previewed: true, trust: 80 }).ok).toBe(true))
})
