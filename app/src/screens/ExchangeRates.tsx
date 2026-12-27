// Exchange-rate table (hero). Figma: CreditDesk / "Exchange rates".
import { useMemo, useState } from 'react'
import { ArrowLeft, ChevronDown, ChevronRight, Info } from 'lucide-react'
import { ACTIONS, AS_OF, MODELS, PLAN_IDS, SHOCKS, floorAt, planAt, rateAt, routeAt, valueAt } from '../config/config'
import type { ActionId, ModelTier, PlanId } from '../domain/types'
import { narrator, proposalHeadline } from '../ai/templates'
import { costPerCall, rateMargin } from '../engine/margin'
import { PROPOSAL_DATE, actionEconomics, qualityOf, recommend, reviewAction, type RateOption } from '../engine/proposals'
import { actionTrend } from '../engine/radar'
import { Card, ContextBar, GatedButton, Meter, MonoChip, OutlineButton, PageHeader, Pill, SectionLabel, Segmented, type Tone } from '../components/ui'
import { cn, fmtDate, pct0 } from '../lib'
import { useStore } from '../state/store'

const APPROVER = 'Neha (Head of Pricing)'
const usd3 = (n: number) => (n < 0.001 ? `$${n.toFixed(4)}` : `$${n.toFixed(3)}`)

type Status = 'below' | 'near' | 'ok'
const statusOf = (m: number, floor: number): Status => (m < floor ? 'below' : m < floor + valueAt('policy:near_floor', AS_OF) ? 'near' : 'ok')
const ROW_BG: Record<Status, string> = { below: 'bg-red-50', near: 'bg-amber-bg', ok: '' }
const MARGIN_TXT: Record<Status, string> = { below: 'text-red-800', near: 'text-amber-text', ok: 'text-brand' }
const PILL: Record<Status, [Tone, string]> = { below: ['red', 'Below floor'], near: ['amber', 'Near floor'], ok: ['green', 'Healthy'] }

export default function ExchangeRates() {
  const { ds, decisions, approve, approved, activity, log, focus } = useStore()
  const [plan, setPlan] = useState<PlanId>('pro')
  const floor = floorAt(plan, AS_OF)

  // Today's economics of every action (live config), and from 1 Dec with approved changes.
  const rows = useMemo(() => ACTIONS.map((a) => {
    const now = actionEconomics(ds, a.id, { asIf: AS_OF })
    const next = actionEconomics(ds, a.id, { asIf: PROPOSAL_DATE, overrides: approved })
    const route = routeAt(a.id, AS_OF)
    return { a, now, next, route, rate: rateAt(a.id, route.default, AS_OF), nextRate: rateAt(a.id, route.default, PROPOSAL_DATE, approved) }
  }), [ds, approved])

  const firstBelow = rows.find((r) => r.now.margin < floorAt('pro', AS_OF))?.a.id ?? 'research_report'
  const [selected, setSelected] = useState<ActionId>(focus ?? firstBelow)
  const [open, setOpen] = useState<ActionId | null>(focus ?? firstBelow)
  const [pick, setPick] = useState<Partial<Record<ActionId, RateOption['id']>>>({})

  const review = useMemo(() => reviewAction(ds, selected), [ds, selected])
  const rec = recommend(review)
  const decided = decisions.find((d) => d.id === `rate:${selected}`)
  const picked = review.options.find((o) => o.id === pick[selected])
  const trend = useMemo(() => actionTrend(ds, selected), [ds, selected])
  const before = trend.find((t) => t.month === '2026-08')!.margin
  const sel = rows.find((r) => r.a.id === selected)!

  const belowActions = rows.filter((r) => r.now.margin < floorAt('pro', AS_OF))
  const propose = () => {
    const todo = belowActions.find((r) => !decisions.some((d) => d.id === `rate:${r.a.id}`) && r.a.id !== selected) ?? belowActions.find((r) => !decisions.some((d) => d.id === `rate:${r.a.id}`))
    if (!todo) { log('CreditDesk checked every action: none below the floor without an approved fix', 'ai'); return }
    setSelected(todo.a.id); setOpen(todo.a.id)
    log(`CreditDesk proposed ${reviewAction(ds, todo.a.id).options.length} options for ${todo.a.label}`, 'ai')
  }
  const doApprove = () => {
    if (!picked) return
    approve({ id: `rate:${selected}`, what: `${sel.a.label}: ${picked.label.toLowerCase()} from ${fmtDate(PROPOSAL_DATE)}`, who: APPROVER, overrides: picked.overrides, snapshot: { margin: picked.margin, rate: picked.rate, oldRate: picked.oldRate, quality: picked.quality, label: picked.label } })
  }
  const gate = decided ? { ok: false, reason: 'Already approved' } : review.options.length === 0 ? { ok: false, reason: 'Above the floor: nothing to approve' } : !picked ? { ok: false, reason: 'Pick an option first' } : { ok: true, reason: '' }

  return (
    <>
      <ContextBar
        left={<>
          <OutlineButton onClick={() => { setSelected(firstBelow); setOpen(null) }}><span className="inline-flex items-center gap-1"><ArrowLeft size={14} /> All actions</span></OutlineButton>
          <span className="hidden h-4 w-px bg-line sm:block" />
          <span className="text-[12px] leading-4 font-semibold">{sel.a.label}</span>
          <MonoChip>as of {fmtDate(AS_OF)}</MonoChip>
        </>}
        right={<>
          <OutlineButton onClick={propose}>Propose rates</OutlineButton>
          <GatedButton tourId="approve" ok={gate.ok} reason={gate.reason} onClick={doApprove}>Approve</GatedButton>
        </>}
      />
      <main className="mx-auto flex max-w-[1280px] flex-col gap-6 px-6 pt-8 pb-16">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <PageHeader title="Exchange rates" sub={<>What each AI action costs in credits, what it costs us, and the margin left. Floor: <b className="text-brand">{pct0(floor)} ({planAt(plan, AS_OF).label})</b></>} />
          <Segmented label="Plan" value={plan} onChange={setPlan} options={PLAN_IDS.map((p) => ({ value: p, label: p === 'team' ? `Team (floor ${pct0(floorAt('team', AS_OF))})` : planAt(p, AS_OF).label }))} />
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="flex min-w-0 flex-col gap-6 lg:col-span-8">
            <Card className="overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[720px] text-[13px] leading-[18px]">
                  <thead className="bg-subtle text-[12px] leading-4 font-semibold tracking-[0.2px] text-ink-2">
                    <tr className="border-b border-line">
                      <th className="px-4 py-3 text-left">Action</th>
                      <th className="px-3 py-3 text-left">Model</th>
                      <th className="px-3 py-3 text-right">Credits</th>
                      <th className="px-3 py-3 text-right">Cost / call</th>
                      <th className="px-3 py-3 text-right">Margin</th>
                      <th className="px-4 py-3 text-left">Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((r) => {
                      const st = statusOf(r.now.margin, floor)
                      const isOpen = open === r.a.id
                      const fixed = decisions.find((d) => d.id === `rate:${r.a.id}`)
                      return (
                        <RowGroup key={r.a.id}>
                          <tr data-tour={`row-${r.a.id}`} onClick={() => { setSelected(r.a.id); setOpen(isOpen ? null : r.a.id) }}
                            className={cn('cursor-pointer border-t border-line first:border-t-0 hover:brightness-[0.98]', ROW_BG[st], selected === r.a.id && 'outline-2 -outline-offset-2 outline-brand')}>
                            <td className="px-4 py-3.5">
                              <span className={cn('inline-flex items-center gap-1', st !== 'ok' && 'font-semibold')}>
                                {isOpen ? <ChevronDown size={14} /> : <ChevronRight size={14} className="text-ink-3" />}{r.a.label}
                              </span>
                            </td>
                            <td className="px-3 py-3.5"><ModelChip m={r.route.default} short={r.route.short} /></td>
                            <td className="px-3 py-3.5 text-right tabular-nums">
                              {r.rate}{r.nextRate !== r.rate && <span className="text-brand"> → {r.nextRate}</span>}
                            </td>
                            <td className="px-3 py-3.5 text-right font-mono text-[12px] text-ink-2">{usd3(r.now.costPerCall)}</td>
                            <td className={cn('px-3 py-3.5 text-right font-semibold tabular-nums', MARGIN_TXT[st])}>
                              {pct0(r.now.margin)}
                              {fixed && <span className="block text-[11px] font-normal text-brand">→ {pct0(r.next.margin)} from {fmtDate(PROPOSAL_DATE).slice(0, 5)}</span>}
                            </td>
                            <td className="px-4 py-3.5">{fixed ? <Pill tone="brand">Fix approved</Pill> : <Pill tone={PILL[st][0]} dot={st !== 'ok'}>{PILL[st][1]}</Pill>}</td>
                          </tr>
                          {isOpen && <SubRows action={r.a.id} plan={plan} routeDefault={r.route.default} routeShort={r.route.short} />}
                        </RowGroup>
                      )
                    })}
                  </tbody>
                </table>
              </div>
              <p className="border-t border-line bg-subtle px-4 py-2 text-[12px] leading-4 text-ink-3">
                Margin = (credits × ${planCredit(plan)} − inference cost) ÷ (credits × ${planCredit(plan)}), over the last 30 days of calls. Model prices are illustrative.
              </p>
            </Card>

            <Card className="p-6">
              <h2 className="text-[16px] leading-[22px] font-semibold">{sel.a.label} · margin {pct0(before)} → {pct0(sel.now.margin)}</h2>
              <p className="mt-1 text-[13px] leading-[18px] text-ink-2">{meterCaption(before, sel.now.margin, floor, planAt(plan, AS_OF).label)}</p>
              <div className="mt-3 flex flex-wrap gap-2">
                <MonoChip>price change {fmtDate(SHOCKS.priceChange.date)}</MonoChip>
                {selected === 'research_report' && <MonoChip>large-v2 +40% tokens {fmtDate(SHOCKS.tokenJump.date)}</MonoChip>}
                <MonoChip>illustrative prices</MonoChip>
              </div>
              <div className="mt-4">
                <Meter before={picked ? sel.now.margin : before} after={picked ? picked.margin : sel.now.margin} floor={floor}
                  floorLabel={`${pct0(floor)} · floor`} beforeLabel={picked ? `${pct0(sel.now.margin)} now` : `${pct0(before)} Aug`} afterLabel={picked ? `${pct0(picked.margin)} with option` : `${pct0(sel.now.margin)} now`} />
              </div>
            </Card>
          </div>

          <aside className="lg:col-span-4">
            <div data-tour={decided ? 'options' : undefined}><Card className="flex flex-col gap-4 p-6">
              <div className="flex flex-col gap-2 border-b border-line pb-3">
                <div className="flex items-center justify-between gap-2"><SectionLabel>Rate proposal</SectionLabel><MonoChip>{sel.a.label}</MonoChip></div>
                <p className="display text-[22px] leading-[28px]"><Figures text={decided ? `Approved: ${String(decided.snapshot?.label).toLowerCase()}. Margin ${pct0(Number(decided.snapshot?.margin))} from ${fmtDate(PROPOSAL_DATE)}.` : rec ? proposalHeadline(rec, selected) : review.options.length ? 'No option restores the floor while keeping quality ≥ 85.' : `${sel.a.label} clears the floor at ${pct0(review.margin)}. Nothing to change.`} /></p>
              </div>
              {review.options.length > 0 && !decided && (
                <div data-tour="options" role="radiogroup" aria-label="Rate options" className="flex flex-col gap-3">
                  {review.options.map((o) => {
                    const on = pick[selected] === o.id
                    return (
                      <button key={o.id} data-tour={rec?.id === o.id ? 'opt-rec' : undefined} role="radio" aria-checked={on} onClick={() => setPick((p) => ({ ...p, [selected]: o.id }))}
                        className={cn('flex flex-col gap-1 rounded-lg border p-4 text-left', on ? 'border-brand bg-subtle' : 'border-line bg-white hover:bg-subtle')}>
                        <span className="flex items-start justify-between gap-3">
                          <span className="flex flex-col items-start gap-2">
                            <span className="text-[14px] leading-5 font-semibold">{o.label}</span>
                            {rec?.id === o.id && <Pill tone="brand" dot={false}>Recommended</Pill>}
                          </span>
                          <span className={cn('mt-0.5 size-4 shrink-0 rounded-full border', on ? 'border-brand bg-brand ring-4 ring-brand-soft' : 'border-line bg-white')} />
                        </span>
                        <span className="text-[13px] leading-[18px] text-ink-2">
                          Margin {pct0(o.margin)} · Quality {o.quality.toFixed(0)} · {o.restoresFloor ? (o.priceChange ? `Price +${pct0(o.priceChange)}` : 'No price change') : <b className="text-red-800">does not reach the floor</b>}
                        </span>
                      </button>
                    )
                  })}
                </div>
              )}
              {review.options.length === 0 && !decided && <p className="text-[13px] leading-[19px] text-ink-2">{narrator.actionDrop(ds, selected, review).split('. ')[0]}.</p>}
              {review.options.length > 0 && !decided && <p className="text-[13px] leading-[19px] text-ink-2">{narrator.actionDrop(ds, selected, review).replace(/ Proposed:.*$/, '')}</p>}
              <div className="flex gap-2 rounded-md border border-line bg-subtle p-3 text-[13px] leading-[18px] text-ink-2">
                <Info size={14} className="mt-0.5 shrink-0" />
                <span>The rules suggest; a person approves. Nothing changes until you click Approve. Takes effect <span className="font-mono text-[11px] text-ink">{fmtDate(PROPOSAL_DATE)}</span>.</span>
              </div>
              <div className="flex flex-col gap-2 border-t border-line pt-3">
                <p className="text-[12px] leading-4 font-semibold tracking-[0.2px] text-ink-3">Recent activity</p>
                <ul className="flex flex-col gap-2 text-[13px] leading-[18px]">
                  {belowActions.map((r) => (
                    <li key={r.a.id} className="flex justify-between gap-3"><span>Margin alert: {r.a.label} below {pct0(floorAt('pro', AS_OF))}</span><span className="font-mono text-[11px] text-ink-3">{fmtDate(AS_OF).slice(0, 6)}</span></li>
                  ))}
                  {activity.map((x, i) => (
                    <li key={i} className={cn('flex justify-between gap-3', x.tone === 'human' ? 'text-brand' : 'text-ink-2')}><span>{x.text}</span><span className="font-mono text-[11px] text-ink-3">{x.at}</span></li>
                  ))}
                </ul>
              </div>
            </Card></div>
          </aside>
        </div>
      </main>
    </>
  )
}

const RowGroup = ({ children }: { children: React.ReactNode }) => <>{children}</>
const planCredit = (p: PlanId) => (planAt(p, AS_OF).price / (planAt(p, AS_OF).included ?? valueAt('max:fairuse', AS_OF))).toFixed(2)

function meterCaption(before: number, now: number, floor: number, plan: string) {
  const drop = Math.round((before - now) * 100)
  const gap = Math.round((floor - now) * 100)
  if (gap > 0) return `Margin fell ${drop} points since August and sits ${gap} points below the ${plan} floor.`
  return `Margin moved ${drop >= 0 ? `down ${drop}` : `up ${-drop}`} points since August and clears the ${plan} floor by ${-gap} points.`
}

function ModelChip({ m, short }: { m: ModelTier; short?: ModelTier }) {
  return <span className="flex flex-wrap gap-1"><MonoChip>{m}</MonoChip>{short && <MonoChip className="bg-brand-soft text-[#003733]">short → {short}</MonoChip>}</span>
}

/** Per-model breakdown: what this action would cost and earn on each tier, with a quality score. */
function SubRows({ action, plan, routeDefault, routeShort }: { action: ActionId; plan: PlanId; routeDefault: ModelTier; routeShort?: ModelTier }) {
  const floor = floorAt(plan, AS_OF)
  return (
    <tr className="border-t border-line bg-subtle">
      <td colSpan={6} className="px-4 py-3">
        <div className="border-l-2 border-line pl-4">
          <div className="grid grid-cols-12 gap-2 pb-1 text-[11px] leading-[14px] font-semibold tracking-[0.3px] text-ink-2">
            <span className="col-span-5">Model routing breakdown</span><span className="col-span-2 text-right">Cost / call</span><span className="col-span-2 text-right">Margin</span><span className="col-span-3 text-right">Quality score</span>
          </div>
          {MODELS.map(({ id: m }) => {
            const mg = rateMargin(action, m, plan, AS_OF)
            const role = m === routeDefault ? 'Current default' : m === routeShort ? 'Short queries' : 'Not routed'
            const st = statusOf(mg, floor)
            return (
              <div key={m} className="grid grid-cols-12 items-center gap-2 border-t border-line py-1.5 text-[13px] leading-[18px]">
                <span className="col-span-5 flex items-center gap-2"><MonoChip className={cn(m === routeDefault && st === 'below' && 'bg-red-50 text-red-800', m === routeShort && 'bg-brand-soft text-[#003733]')}>{m}</MonoChip><span className={role === 'Not routed' ? 'text-ink-3' : ''}>{role}</span></span>
                <span className="col-span-2 text-right font-mono text-[12px]">{usd3(costPerCall(action, m, AS_OF))}</span>
                <span className={cn('col-span-2 text-right text-[12px] font-semibold', MARGIN_TXT[st])}>{pct0(mg)}</span>
                <span className="col-span-3 text-right font-mono text-[12px]">{qualityOf(action, m, 'long', AS_OF)} / 100</span>
              </div>
            )
          })}
          <p className="pt-1 text-[11px] leading-[14px] text-ink-3">At the current rate, average query size. Quality scores are made up for this demo. No model was tested.</p>
        </div>
      </td>
    </tr>
  )
}

/** Puts the key figures of a sentence in teal serif (design principle 3). */
export function Figures({ text }: { text: string }) {
  const parts = text.split(/(\d+ → \d+(?: credits)?|−?\d+%)/g)
  return <>{parts.map((p, i) => (i % 2 ? <span key={i} className="text-brand">{p}</span> : p))}</>
}
