import { describe, expect, it } from 'vitest'
import { draftly } from '../src/data/generate'
import { caseForecast, caseHeavyAgents, caseRollout, caseRouting, detections, metrics } from '../src/engine/evaluate'

const ds = draftly()

describe('PRD §9 case studies', () => {
  it('1. heavy agent users become profitable with caps + overage', () => expect(caseHeavyAgents(ds).pass).toBe(true))
  it('2. routing keeps margin without a price rise', () => expect(caseRouting(ds).pass).toBe(true))
  it('3. staged rollout beats a naive price rise on trust, same end margin', () => expect(caseRollout(ds).pass).toBe(true))
  it('4. forecast error < 10% on held-out days', () => expect(caseForecast(ds).fe.wape).toBeLessThan(0.1))
})

describe('planted cases', () => {
  for (const d of detections(ds)) {
    it(`${d.name}: recall and precision 100%`, () => {
      expect(d.missed).toEqual([])
      expect(d.falseAlarms).toEqual([])
    })
  }
})

describe('§6 metrics', () => {
  const m = metrics(ds)
  it('every measurable target is met; the rest are marked "needs real users"', () => {
    for (const r of m.rows) {
      if (r.met === null) expect(r.after).toBe('needs real users')
      else expect(r.met, r.name).toBe(true)
    }
  })
})
