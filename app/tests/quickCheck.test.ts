import { describe, expect, it } from 'vitest'
import { quickCheck } from '../src/engine/quickCheck'

const base = { credits: 12, creditPrice: 0.02, tokensIn: 12000, tokensOut: 3360, priceIn: 3, priceOut: 15, rise: 0, floor: 0.6 }
describe('first-screen check', () => {
  it('today: 24 cents in, 8.64 cents out, 64% margin', () => {
    const a = quickCheck(base)!
    expect(a.revenue).toBeCloseTo(0.24)
    expect(a.cost).toBeCloseTo(0.0864)
    expect(a.margin).toBeCloseTo(0.64)
    expect(a.ok).toBe(true)
    expect(a.creditsNeeded).toBe(12)
  })
  it('model cost up 20%: under the floor, 13 credits fix it', () => {
    const a = quickCheck({ ...base, rise: 0.2 })!
    expect(a.ok).toBe(false)
    expect(a.creditsNeeded).toBe(13)
    expect(quickCheck({ ...base, rise: 0.2, credits: 13 })!.ok).toBe(true)
  })
  it('exactly at the floor passes', () => expect(quickCheck({ ...base, credits: 10, creditPrice: 0.0216 })!.ok).toBe(true))
  it('no answer without a price or tokens', () => {
    expect(quickCheck({ ...base, credits: 0 })).toBeNull()
    expect(quickCheck({ ...base, tokensIn: 0, tokensOut: 0 })).toBeNull()
  })
})
