// AI seams. Today: templates + rules. Later: an LLM behind the same interfaces.
// The engine decides; these only propose, rank, draft and explain.
// AI never changes live prices, never sends comms, never hides cost. A human approves every action.
import type { Overrides } from '../config/config'
import type { ActionId, Dataset } from '../domain/types'
import type { Fix } from '../engine/fixes'
import type { AccountEcon } from '../engine/margin'
import type { ActionReview, RateOption } from '../engine/proposals'
import type { Impact, PlanChange, RolloutOptions } from '../engine/rollout'

export interface RateProposer {
  /** Pick a recommended option from the engine's options, with a one-line reason. Never applies it. */
  propose(review: ActionReview): { recommended: RateOption | null; reason: string }
}

export interface FixRanker {
  /** Order fixes for an account. Must keep the engine's floor-first constraint. */
  rank(fixes: Fix[]): Fix[]
}

export type Segment = 'shocked' | 'pay_more' | 'pay_less_or_same'
export interface CommsDraft {
  changelog: string
  email: Record<Segment, { subject: string; body: string }>
  inApp: string
  faq: { q: string; a: string }[]
}
export interface CommsWriter {
  /** Draft customer copy for a change. Drafts are reviewed by a human; nothing is sent. */
  draft(change: PlanChange, impact: Impact, rollout: RolloutOptions, approved?: Overrides): CommsDraft
}

export interface Narrator {
  /** "Why margin dropped": one paragraph for an action. */
  actionDrop(ds: Dataset, action: ActionId, review: ActionReview): string
  /** One paragraph on an account below its floor. */
  account(e: AccountEcon, top: Fix | undefined): string
  /** One paragraph on a rollout's impact. */
  rollout(impact: Impact, rollout: RolloutOptions, trust: number): string
}
