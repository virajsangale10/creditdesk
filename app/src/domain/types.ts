// CreditDesk domain. Money is USD unless a field says otherwise. Dates are ISO yyyy-mm-dd.

export type ModelTier = 'small' | 'medium' | 'large'
export type PlanId = 'starter' | 'pro' | 'max' | 'team'
export type ActionKind = 'user' | 'agent'
export type ActionId =
  | 'short_answer'
  | 'rewrite'
  | 'translate'
  | 'summarize'
  | 'draft_doc'
  | 'research_report'
  | 'agent_monitor'
  | 'agent_autodraft'

/** One AI action a Draftly customer can run. */
export interface Action {
  id: ActionId
  label: string
  kind: ActionKind
  /** Plain-language unit for customer comms ("a long report"). */
  plain: string
}

/** How one action's calls are split between model tiers on a date. */
export type Routing = Partial<Record<ModelTier, number>>

export interface Plan {
  id: PlanId
  label: string
  /** Monthly fee (per seat for Team). */
  price: number
  perSeat: boolean
  /** Included credits a month (per seat for Team). null = unlimited (fair use). */
  included: number | null
  /** $ per credit beyond the included credits. null = no overage (unlimited plan). */
  overage: number | null
}

/** A customer account of Draftly (synthetic). */
export interface Account {
  id: number
  name: string // "Account #117"
  plan: PlanId
  seats: number
  /** Day of month the billing cycle starts (1 for most accounts). */
  cycleDay: number
  /** Generator archetype. Ground truth for the eval, never read by the engine's detectors. */
  archetype: Archetype
}

export type Archetype =
  | 'light'
  | 'regular'
  | 'writer'
  | 'researcher'
  | 'destroyer' // planted: heavy agent user who loses money
  | 'heavy_ok' // boundary: heavy, but still profitable
  | 'pro_shock' // planted: > 20% bill increase under the new Pro plan
  | 'pro_edge' // boundary: just under the bill-shock line
  | 'team'
  | 'demo' // the customer shown in the cost-preview widget

/** Daily usage event: one account, one day, one action, one model tier. */
export interface UsageEvent {
  accountId: number
  date: string
  action: ActionId
  model: ModelTier
  calls: number
  /** Share of these calls that were "short" queries (research only; else 0). */
  shortCalls: number
}

export interface Dataset {
  name: string
  accounts: Account[]
  events: UsageEvent[]
  start: string
  end: string // last day with data (inclusive)
}
