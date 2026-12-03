// Landing page: the idea, one worked example, and the way into the guided demo. Every figure is computed.
import { useMemo, useState } from 'react'
import { ACTIONS, AS_OF, SHOCKS, floorAt } from '../config/config'
import { recommend, reviewAction, actionEconomics } from '../engine/proposals'
import { actionTrend, currentEcon, subsidyMap } from '../engine/radar'
import { NAIVE, STAGED, newProChange, previewImpact } from '../engine/rollout'
import { Card, MonoChip, OutlineButton, PrimaryButton, SectionLabel } from '../components/ui'
import { cn, fmtDate, num, pct0 } from '../lib'
import { useStore } from '../state/store'

export default function Welcome() {
  const { ds, go, startTour, decisions, reset } = useStore()
  const [about, setAbout] = useState(false)
  const x = useMemo(() => {
    const floor = floorAt('pro', AS_OF)
    const econ = currentEcon(ds)
    const review = reviewAction(ds, 'research_report')
    return {
      floor, review, rec: recommend(review)!, aug: actionTrend(ds, 'research_report').find((t) => t.month === '2026-08')!.margin,
      below: ACTIONS.filter((a) => actionEconomics(ds, a.id, { asIf: AS_OF }).margin < floor).length,
      s: subsidyMap(econ),
      naive: previewImpact(econ, newProChange(), NAIVE).shocked.length, staged: previewImpact(econ, newProChange(), STAGED).shocked.length,
    }
  }, [ds])
  const three = [
    ['Spots what loses money', `Each action's cost is checked against a margin floor. Today ${x.below} of ${ACTIONS.length} actions are below it.`],
    ['Finds the gentlest fix', 'It compares a price rise with sending work to a cheaper model, and shows the quality of each. A person approves.'],
    ['Rolls it out without shocks', 'It shows who pays more, drafts the messages, and lets customers see the cost before they click.'],
  ]
  return (
    <main className="mx-auto max-w-[928px] px-6 pt-10 pb-12">
      <SectionLabel>For teams that sell AI credits</SectionLabel>
      <h1 className="display mt-2 text-[38px] leading-[1.08] sm:text-[48px]">Reprice AI credits<br />without shocking customers.</h1>
      <p className="mt-3 max-w-[690px] text-[15px] leading-6 text-ink-2">AI apps sell credits, but the cost of running the AI keeps changing. A credit price that made money in August can lose money by November. When the team finally raises it, customers get a bill they did not expect. CreditDesk is the central bank for those credits.</p>

      <div className="mt-6 grid gap-3 sm:grid-cols-3">
        {three.map(([t, p], i) => (
          <Card key={t} className="p-4">
            <span className="grid size-6 place-items-center rounded-md bg-brand-soft text-[12px] font-semibold text-brand">{i + 1}</span>
            <p className="mt-2 text-[14px] leading-5 font-semibold">{t}</p>
            <p className="mt-1 text-[13px] leading-[19px] text-ink-2">{p}</p>
          </Card>
        ))}
      </div>

      <Card className="mt-4 flex flex-wrap items-center gap-2 p-4">
        <Link top={`Margin ${pct0(x.aug)}`} sub="research report, Aug" /><Arrow />
        <Link top="Model price rises" sub={fmtDate(SHOCKS.priceChange.date)} /><Arrow />
        <Link top="~40% more tokens" sub={fmtDate(SHOCKS.tokenJump.date)} /><Arrow />
        <Link bad top={`Margin ${pct0(x.review.margin)}`} sub={`floor ${pct0(x.floor)}`} /><Arrow />
        <Link good top={`Back to ${pct0(x.rec.margin)}`} sub={`${x.rec.oldRate} → ${x.rec.rate} credits + routing`} />
      </Card>
      <p className="mt-1.5 text-[12px] text-ink-3">The example you'll walk through in the demo</p>

      <div className="mt-5 grid gap-3 sm:grid-cols-3">
        <Stat v={`${x.naive} → ${x.staged}`} l="customers with bill shock, same new price" />
        <Stat v={`${pct0(x.s.x)} use ${pct0(x.s.y)}`} l="of accounts, and their share of AI cost" />
        <Stat v={`+${pct0(x.review.options[0].priceChange)} → +${pct0(x.rec.priceChange)}`} l="price rise needed, once routing helps" />
      </div>

      <div className="mt-7 flex flex-wrap items-center gap-3">
        <PrimaryButton onClick={startTour}><span className="inline-block px-2 py-1.5 text-[14px]">Start the 2-minute guided demo →</span></PrimaryButton>
        <OutlineButton onClick={() => go('rates')}><span className="inline-block px-2 py-1.5 text-[14px]">Explore on my own</span></OutlineButton>
        <button onClick={() => setAbout(!about)} aria-expanded={about} className="text-[13px] font-semibold text-brand">What's real vs simulated</button>
      </div>
      {about && (
        <Card className="mt-4 p-4 text-[13px] leading-5 text-ink-2">
          <p><b className="text-ink">Real:</b> the calculations, the options, the rollout rules and the tests. The margins, bills and scores you see are computed in your browser.</p>
          <p className="mt-2"><b className="text-ink">Simulated:</b> {ds.name} and its {ds.accounts.length} accounts ({num(ds.events.length)} usage rows) are made up, and all prices are illustrative. The "AI" text uses rules and templates, not a live model. Approving or shipping saves in this browser only: no billing tool changes and no message is sent. Usage is held constant, so no customer leaves after a price rise.</p>
        </Card>
      )}
      <div className="mt-5 flex flex-wrap items-center gap-3 text-[12px] text-ink-3">
        <MonoChip>Prototype · synthetic data</MonoChip>
        <span>You'll play the Head of Pricing at {ds.name}, a made-up AI writing app.</span>
        {decisions.length > 0 && <button onClick={reset} className="font-semibold text-brand">Reset demo ({decisions.length} saved decision{decisions.length > 1 ? 's' : ''})</button>}
      </div>
    </main>
  )
}

const Arrow = () => <i className="font-bold text-ink-3 not-italic">→</i>
const Link = ({ top, sub, bad, good }: { top: string; sub: string; bad?: boolean; good?: boolean }) => (
  <span className={cn('flex flex-col rounded-lg border px-2.5 py-1.5 text-[13px] font-semibold', bad ? 'border-red-200 bg-red-50 text-red-800' : good ? 'border-brand bg-brand-soft text-brand' : 'border-line bg-subtle')}>{top}<em className="text-[11px] font-medium not-italic opacity-80">{sub}</em></span>
)
const Stat = ({ v, l }: { v: string; l: string }) => <div className="border-l-[3px] border-brand pl-3"><p className="figure">{v}</p><p className="text-[12px] leading-4 text-ink-2">{l}</p></div>
