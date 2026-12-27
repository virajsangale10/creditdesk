// First screen: does an AI action still make money at its credit price? Answered straight away, with numbers anyone can change.
import { useMemo, useState, type ReactNode } from 'react'
import { AS_OF, floorAt } from '../config/config'
import { recommend, reviewAction } from '../engine/proposals'
import { quickCheck } from '../engine/quickCheck'
import { currentEcon } from '../engine/radar'
import { NAIVE, STAGED, newProChange, previewImpact } from '../engine/rollout'
import { Card, OutlineButton, PrimaryButton } from '../components/ui'
import { cn, num, pct0 } from '../lib'
import { useStore } from '../state/store'

const START = { credits: '12', creditPrice: '0.02', tokensIn: '12000', tokensOut: '3360', priceIn: '3', priceOut: '15', rise: '20', floor: '60' }
type Fields = typeof START
const n = (s: string) => Number(s.replace(/[^\d.]/g, '')) || 0
const usd = (x: number) => `$${x.toFixed(3).replace(/0$/, '')}`

export default function Welcome() {
  const { ds, go, startTour, decisions, reset } = useStore()
  const [about, setAbout] = useState(false)
  const [f, setF] = useState<Fields>(START)
  const set = (k: keyof Fields) => (v: string) => setF({ ...f, [k]: v })
  const a = quickCheck({ credits: n(f.credits), creditPrice: n(f.creditPrice), tokensIn: n(f.tokensIn), tokensOut: n(f.tokensOut), priceIn: n(f.priceIn), priceOut: n(f.priceOut), rise: n(f.rise) / 100, floor: n(f.floor) / 100 })
  const x = useMemo(() => {
    const econ = currentEcon(ds)
    const review = reviewAction(ds, 'research_report')
    return { review, rec: recommend(review)!, floor: floorAt('pro', AS_OF), naive: previewImpact(econ, newProChange(), NAIVE).shocked.length, staged: previewImpact(econ, newProChange(), STAGED).shocked.length }
  }, [ds])
  const raised = n(f.credits) !== n(START.credits)

  return (
    <main className="mx-auto max-w-[960px] px-4 pt-8 pb-12 sm:px-6 sm:pt-10">
      <h1 className="display text-[32px] leading-[38px] sm:text-[42px] sm:leading-[48px]">Does this AI feature still make money?</h1>
      <p className="mt-2 max-w-[660px] text-[15px] leading-6 text-ink-2">You sell credits at a fixed price, but the cost of the AI behind them keeps moving. Change the numbers to match one of your features.</p>

      <div className="mt-6 grid grid-cols-1 items-start gap-4 md:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]">
        <Card className="flex flex-col gap-4 p-5 sm:p-6">
          <Group title="What the customer pays for one use">
            <Field label="Credits" v={f.credits} on={set('credits')} />
            <Field label="Price of a credit ($)" v={f.creditPrice} on={set('creditPrice')} />
          </Group>
          <Group title="What the AI costs for one use">
            <Field label="Input tokens" v={f.tokensIn} on={set('tokensIn')} />
            <Field label="Output tokens" v={f.tokensOut} on={set('tokensOut')} />
            <Field label="Input, $ per 1M" v={f.priceIn} on={set('priceIn')} />
            <Field label="Output, $ per 1M" v={f.priceOut} on={set('priceOut')} />
          </Group>
          <Group title="What if">
            <Field label="AI cost goes up by %" v={f.rise} on={set('rise')} />
            <Field label="Margin limit, %" v={f.floor} on={set('floor')} />
          </Group>
          <p className="text-[13px] leading-[18px] text-ink-2">These are example numbers, not any vendor's prices.</p>
        </Card>

        {a ? (
          <section aria-live="polite" className={cn('rounded-xl border p-5 sm:p-6', a.ok ? 'border-brand/25 bg-brand-soft' : 'border-red-200 bg-red-50')}>
            <h2 className="display text-[28px] leading-[34px]">{a.ok ? `Yes. You keep ${pct0(a.margin)}` : a.margin < 0 ? 'No. You lose money on every use' : `No. You keep only ${pct0(a.margin)}`}</h2>
            <p className="mt-2 text-[15px] leading-6">
              One use brings in {usd(a.revenue)} and costs {usd(a.cost)}. {n(f.rise) > 0 && `Before the cost went up you kept ${pct0(a.marginNow)}. `}
              Your limit is {n(f.floor)}%.
            </p>
            <div className="mt-4 flex flex-col gap-3 rounded-lg border border-line bg-white p-4 text-[14px]">
              <Bar label="Price" v={a.revenue} max={Math.max(a.revenue, a.cost)} cls="bg-brand" />
              <Bar label="AI cost" v={a.cost} max={Math.max(a.revenue, a.cost)} cls={a.ok ? 'bg-ink-3' : 'bg-red-700'} mark={a.maxCost} />
            </div>
            {!a.ok && (
              <>
                <h3 className="mt-5 text-[15px] font-semibold">Two ways to fix it</h3>
                <div className="mt-2 flex flex-col gap-2">
                  <button onClick={() => set('credits')(String(a.creditsNeeded))} className="rounded-xl border border-line bg-white p-4 text-left text-[14px] leading-5 hover:border-brand">
                    <b className="font-semibold text-brand">Charge {a.creditsNeeded} credits, not {n(f.credits)}</b>
                    <span className="block text-ink-2">Customers pay {pct0(a.increase)} more for the same thing. Click to try it.</span>
                  </button>
                  <div className="rounded-xl border border-line bg-white p-4 text-[14px] leading-5">
                    <b className="font-semibold">Use a cheaper model for some of the work</b>
                    <span className="block text-ink-2">One use must cost {usd(a.maxCost)} or less on average.</span>
                  </div>
                </div>
              </>
            )}
            {a.ok && raised && <p className="mt-4 text-[14px] leading-5">The next question is who pays more, and how they find out. The demo below shows that part.</p>}
          </section>
        ) : (
          <Card className="p-6 text-ink-2">Fill in the credits, prices and tokens. The answer shows up here.</Card>
        )}
      </div>

      <Card className="mt-4 p-5 sm:p-6">
        <h2 className="text-[18px] leading-6 font-semibold">Then raise the price without shocking customers</h2>
        <p className="mt-1 max-w-[700px] text-[14px] leading-5 text-ink-2">The demo is set in {ds.name}, a made-up AI writing app with {ds.accounts.length} customer accounts. You play its Head of Pricing.</p>
        <div className="mt-4 grid gap-3 sm:grid-cols-3">
          <Stat v={`${pct0(x.review.margin)} → ${pct0(x.rec.margin)}`} l={`margin on one feature after the fix. The limit is ${pct0(x.floor)}`} />
          <Stat v={`+${pct0(x.review.options[0].priceChange)} → +${pct0(x.rec.priceChange)}`} l="smaller price rise, once a cheaper model does the easy work" />
          <Stat v={`${x.naive} → ${x.staged}`} l="customers with a sudden jump over 20%. They still end up paying more, in steps" />
        </div>
        <div className="mt-5 flex flex-wrap items-center gap-3">
          <PrimaryButton onClick={startTour}><span className="inline-block px-2 py-1.5 text-[14px]">Show me in 2 minutes →</span></PrimaryButton>
          <OutlineButton onClick={() => go('rates')}><span className="inline-block px-2 py-1.5 text-[14px]">Explore on my own</span></OutlineButton>
          <button onClick={() => setAbout(!about)} aria-expanded={about} className="text-[13px] font-semibold text-brand">What is real and what is made up</button>
        </div>
        {about && (
          <div className="mt-4 border-t border-line pt-4 text-[13px] leading-5 text-ink-2">
            <p><b className="text-ink">Real:</b> the calculations, the options, the rollout rules and the tests. Everything is worked out in your browser.</p>
            <p className="mt-2"><b className="text-ink">Made up:</b> {ds.name}, its {ds.accounts.length} accounts ({num(ds.events.length)} usage rows) and all prices. Model quality scores and the trust score are my own numbers. There is no AI in the app: text comes from templates. Approving or shipping saves in this browser only: no billing tool changes and no message is sent. Usage is held constant, so no customer leaves after a price rise.</p>
          </div>
        )}
        {decisions.length > 0 && <button onClick={reset} className="mt-4 text-[13px] font-semibold text-brand">Reset demo ({decisions.length} saved decision{decisions.length > 1 ? 's' : ''})</button>}
      </Card>
    </main>
  )
}

const Group = ({ title, children }: { title: string; children: ReactNode }) => (
  <fieldset>
    <legend className="mb-2 text-[14px] leading-5 font-semibold">{title}</legend>
    <div className="grid grid-cols-2 items-end gap-3">{children}</div>
  </fieldset>
)
const Field = ({ label, v, on }: { label: string; v: string; on: (v: string) => void }) => (
  <label className="flex flex-col gap-1 text-[13px] leading-[18px] text-ink-2">
    {label}
    <input value={v} onChange={(e) => on(e.target.value)} inputMode="decimal" className="w-full rounded-lg border border-line bg-white px-3 py-2 text-[15px] leading-[22px] text-ink" />
  </label>
)
const Bar = ({ label, v, max, cls, mark }: { label: string; v: number; max: number; cls: string; mark?: number }) => (
  <div className="grid grid-cols-[56px_1fr_auto] items-center gap-3">
    <span>{label}</span>
    <span className="relative h-2.5 rounded-full bg-subtle">
      <span className={cn('block h-full rounded-full', cls)} style={{ width: `${(v / max) * 100}%` }} />
      {mark !== undefined && <span title={`Limit ${usd(mark)}`} className="absolute -top-1 h-[18px] border-l-2 border-dashed border-ink" style={{ left: `${(mark / max) * 100}%` }} />}
    </span>
    <b className="font-semibold">{usd(v)}</b>
  </div>
)
const Stat = ({ v, l }: { v: string; l: string }) => <div className="border-l-[3px] border-brand pl-3"><p className="figure">{v}</p><p className="text-[13px] leading-[18px] text-ink-2">{l}</p></div>
