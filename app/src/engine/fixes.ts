// Ranked fixes for an account below its margin floor.
// Rule: the floor is a constraint, customer impact is the objective. Fixes that restore the floor
// rank first; within each group, the smallest customer impact wins.
import { floorAt, planAt, valueAt, type Overrides } from '../config/config'
import type { Account, Dataset, Plan } from '../domain/types'
import { windowEcon, type AccountChange, type AccountEcon } from './margin'
import { PROPOSAL_DATE } from './proposals'
import { CURRENT } from './radar'

export type FixId = 'route_agents' | 'cap_agents' | 'upgrade_team' | 'overage' | 'team_cap'

export interface Fix {
  id: FixId
  label: string
  change: AccountChange
  overrides?: Overrides
  before: AccountEcon
  after: AccountEcon
  floor: number
  restoresFloor: boolean
  /** Margin impact: margin points gained. */
  marginGain: number
  /** Customer impact parts. */
  billChange: number // share, +7 = +700%
  /** The bill rises by more than the bill-shock line, so creating the change needs a named sign-off. */
  billShock: boolean
  pausedShare: number // share of agent credits paused by a cap
  qualityDrop: number // quality points lost on rerouted work
  /** One number for customer impact: bill change + half the paused share + 2% per quality point. */
  customerImpact: number
}

export const agentCap = (date = PROPOSAL_DATE) => valueAt('policy:agent_cap', date)

const one = (ds: Dataset, a: Account): Dataset => ({ ...ds, accounts: [a], events: ds.events.filter((e) => e.accountId === a.id) })

/** Candidate fixes for one account, scored and ranked. `base` = overrides already approved (e.g. new rates). */
export function rankFixes(ds: Dataset, account: Account, base?: Overrides): Fix[] {
  const d1 = one(ds, account)
  const econ = (change: AccountChange = {}, extra?: Overrides) =>
    windowEcon(d1, CURRENT.from, CURRENT.to, { asIf: PROPOSAL_DATE, overrides: { ...base, ...extra }, accounts: { [account.id]: change } })[0]
  const before = econ()
  const cap = agentCap()
  const teamSeats = Math.max(account.seats, 3)
  const withOverage: Plan = { ...planAt(account.plan, PROPOSAL_DATE, base), included: valueAt('max:fairuse', PROPOSAL_DATE), overage: planAt('team', PROPOSAL_DATE, base).overage }
  const routeAgents: Overrides = { 'route:agent_autodraft': [{ effectiveFrom: PROPOSAL_DATE, value: { default: 'medium' } }] }
  const cands: { id: FixId; label: string; change: AccountChange; overrides?: Overrides; qualityDrop: number }[] = [
    { id: 'route_agents', label: 'Route agent drafts to the medium model', change: {}, overrides: routeAgents, qualityDrop: valueAt('quality:agent_autodraft:large', PROPOSAL_DATE) - valueAt('quality:agent_autodraft:medium', PROPOSAL_DATE) },
    { id: 'cap_agents', label: `Cap agent actions at ${cap.toLocaleString('en-US')} credits / month`, change: { agentCap: cap }, qualityDrop: 0 },
    { id: 'upgrade_team', label: `Move to Team (${teamSeats} seats)`, change: { plan: 'team', seats: teamSeats }, qualityDrop: 0 },
    { id: 'overage', label: `Included ${withOverage.included!.toLocaleString('en-US')} credits + overage`, change: { customPlan: withOverage }, qualityDrop: 0 },
    { id: 'team_cap', label: `Move to Team (${teamSeats} seats) with an agent cap`, change: { plan: 'team', seats: teamSeats, agentCap: cap }, qualityDrop: 0 },
  ]
  const fixes: Fix[] = cands.map((c) => {
    const after = econ(c.change, c.overrides)
    const floor = floorAt(after.plan, PROPOSAL_DATE, base)
    const billChange = after.revenue / before.revenue - 1
    const agentCredits = before.byAction.agent_monitor.credits + before.byAction.agent_autodraft.credits
    const pausedShare = agentCredits > 0 ? after.cappedCredits / agentCredits : 0
    return {
      ...c, before, after, floor, restoresFloor: after.margin >= floor, marginGain: after.margin - before.margin,
      billChange, billShock: billChange > valueAt('policy:bill_shock', PROPOSAL_DATE), pausedShare, customerImpact: Math.max(0, billChange) + pausedShare / 2 + c.qualityDrop * 0.02,
    }
  })
  return fixes.sort((x, y) => Number(y.restoresFloor) - Number(x.restoresFloor) || x.customerImpact - y.customerImpact)
}
