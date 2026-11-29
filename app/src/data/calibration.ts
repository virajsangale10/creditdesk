// Calibration: the public figures from the PRD (§1, §4, §6, §8) the synthetic data is tuned to.
import { AS_OF } from '../config/config'
import type { Dataset } from '../domain/types'
import { northStar, totals } from '../engine/margin'
import { actionTrend, currentEcon, subsidyMap } from '../engine/radar'

export interface Target { id: string; label: string; target: number; tolerance: number; source: string }
export const TARGETS: Target[] = [
  { id: 'gross_margin', label: 'Blended gross margin before fixes', target: 0.53, tolerance: 0.02, source: 'PRD §1: AI products ~53% vs ~77% median SaaS' },
  { id: 'heavy_accounts', label: 'Accounts that are subsidised (loss-making)', target: 0.08, tolerance: 0.01, source: 'PRD §4: "8% of accounts use 61% of inference"' },
  { id: 'heavy_inference', label: 'Their share of inference cost', target: 0.61, tolerance: 0.03, source: 'PRD §4' },
  { id: 'subsidisers', label: 'Accounts that subsidise them (margin ≥ 85%)', target: 0.34, tolerance: 0.03, source: 'PRD §4: "34% of accounts subsidise them"' },
  { id: 'north_star', label: 'Revenue from actions above the floor', target: 0.7, tolerance: 0.03, source: 'PRD §6 north-star baseline' },
  { id: 'research_before', label: 'Research margin before the shocks (Aug)', target: 0.64, tolerance: 0.015, source: 'PRD §8 flow 1' },
  { id: 'research_after', label: 'Research margin after the shocks (Nov)', target: 0.41, tolerance: 0.015, source: 'PRD §8 flow 1' },
]

export function calibrate(ds: Dataset): (Target & { actual: number; ok: boolean })[] {
  const econ = currentEcon(ds)
  const s = subsidyMap(econ)
  const trend = actionTrend(ds, 'research_report')
  const actual: Record<string, number> = {
    gross_margin: totals(econ).margin,
    heavy_accounts: s.x,
    heavy_inference: s.y,
    subsidisers: s.z,
    north_star: northStar(econ, AS_OF),
    research_before: trend.find((t) => t.month === '2026-08')!.margin,
    research_after: trend.find((t) => t.month === '2026-11')!.margin,
  }
  return TARGETS.map((t) => ({ ...t, actual: actual[t.id], ok: Math.abs(actual[t.id] - t.target) <= t.tolerance }))
}
