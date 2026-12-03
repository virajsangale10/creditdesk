// Customer cost preview (the embeddable widget inside a mock Draftly app). Figma: CreditDesk / "Customer Preview".
import { useMemo, useState } from 'react'
import { Bot, Eye } from 'lucide-react'
import { Line, LineChart, ReferenceLine, ResponsiveContainer, XAxis, YAxis } from 'recharts'
import { AS_OF, planAt, valueAt } from '../config/config'
import { DEMO_ACCOUNT } from '../data/generate'
import { budgetLevel, cycleOf, dailyCredits, forecastCycle, quote } from '../engine/forecast'
import { addDays } from '../engine/margin'
import { PROPOSAL_DATE } from '../engine/proposals'
import { Card, MonoChip, PageHeader, SectionLabel } from '../components/ui'
import { cn, fmtDate, inr, num, pct0 } from '../lib'
import { useStore } from '../state/store'

/** Below this many credits the widget shows no popover (avoids "anxiety on every click"). */
const SHOW_ABOVE = 5
const short = (d: string) => fmtDate(d).replace(/ \d{4}$/, '')

export default function CustomerPreview() {
  const { ds, approved, decisions, openAction } = useStore()
  const account = ds.accounts.find((a) => a.id === DEMO_ACCOUNT)!
  const plan = account.plan
  const allowance = planAt(plan, AS_OF).included ?? 0
  const cyc = cycleOf(AS_OF, account.cycleDay)
  const f = useMemo(() => forecastCycle(dailyCredits(ds, account.id, addDays(cyc.start, -40), ds.end), cyc.start, cyc.end, AS_OF), [ds, account.id, cyc.start, cyc.end])
  // The rate a customer sees: the approved one once it is decided, else today's live rate.
  const rateApproved = decisions.some((d) => d.id === 'rate:research_report')
  const quoteDate = rateApproved ? PROPOSAL_DATE : AS_OF
  const q = quote('research_report', quoteDate, approved)
  const small = quote('short_answer', quoteDate, approved)

  const [extra, setExtra] = useState(0) // credits run in this demo session
  const [popover, setPopover] = useState(true)
  const [cap, setCap] = useState(allowance)
  const used = f.used + extra
  const forecast = f.forecast + extra
  const left = allowance - used
  const nowLevel = budgetLevel(used, cap)
  const fcLevel = budgetLevel(forecast, cap)
  const lastActual = f.series.findIndex((p) => p.actual === null) - 1
  const chart = f.series.map((p, i) => ({ d: p.date, actual: p.actual, forecast: i === lastActual ? p.forecast : p.actual === null ? p.forecast + extra : null }))

  return (
    <main className="mx-auto flex max-w-[1280px] flex-col gap-6 px-6 pt-8 pb-16">
      <PageHeader title="Customer preview" sub="What a Draftly customer sees before they click. This is the embeddable widget, shown inside a mock Draftly app." />
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* The device frame: reads as the customer's view, not CreditDesk's */}
        <div className="min-w-0 rounded-2xl border border-line bg-[#e9ecea] p-3 lg:col-span-8">
          <div className="overflow-hidden rounded-xl border border-line bg-white">
            <div className="flex items-center justify-between gap-3 border-b border-line bg-[#f3f4f3] px-4 py-2.5">
              <div className="flex items-center gap-3">
                <span className="flex gap-1.5"><i className="size-2.5 rounded-full bg-[#c9cfcc]" /><i className="size-2.5 rounded-full bg-[#c9cfcc]" /><i className="size-2.5 rounded-full bg-[#c9cfcc]" /></span>
                <span className="text-[13px] leading-[18px]"><b>Draftly</b> <span className="text-ink-2">· Workspace</span></span>
              </div>
              <span className="hidden font-mono text-[11px] text-ink-2 sm:inline">app.draftly.example</span>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-[150px_minmax(0,1fr)_220px] lg:grid-cols-[minmax(0,1fr)_230px] xl:grid-cols-[180px_minmax(0,1fr)_250px]">
              <nav className="hidden border-r border-line p-3 md:block lg:hidden xl:block">
                <p className="pb-2 text-[11px] leading-[14px] font-semibold tracking-[0.5px] text-ink-2">DOCUMENTS</p>
                {['Q4 market scan', 'Board memo draft', 'Competitor notes'].map((d, i) => (
                  <p key={d} className={cn('rounded px-2 py-1.5 text-[13px] leading-[18px]', i === 1 ? 'border border-line font-semibold' : 'text-ink-2')}>{d}</p>
                ))}
              </nav>
              <section className="flex min-h-[420px] flex-col gap-3 border-line p-4 md:border-r">
                <p className="text-[11px] leading-[14px] font-semibold tracking-[0.5px] text-ink-2">RESEARCH PROMPT</p>
                <p className="rounded-lg border border-line bg-subtle p-3 text-[14px] leading-5">What changed in EU battery recycling rules in 2026?</p>
                <div className="flex-1" />
                {popover && q.credits >= SHOW_ABOVE && (
                  <div data-tour="popover" role="dialog" aria-label="Cost before you run" className="floating border border-line bg-white p-3 text-[13px] leading-[18px]">
                    <p>This will use <b>~{q.credits} credits</b> (≈ {inr(q.inr)}). You have <b>{num(left)}</b> left.</p>
                    <div className="mt-2 flex items-center gap-2">
                      <button onClick={() => { setExtra((x) => x + q.credits); setPopover(false) }} className="rounded-md bg-ink px-3 py-1 text-[12px] font-semibold text-white">Generate</button>
                      <button onClick={() => setPopover(false)} className="rounded-md border border-line px-3 py-1 text-[12px]">Cancel</button>
                      <span className="ml-auto text-[12px] text-brand underline" title={`1 credit ≈ ${small.credits} short answer; a long report ≈ ${q.credits}`}>Why {q.credits}?</span>
                    </div>
                  </div>
                )}
                <div className="flex gap-2">
                  <button onClick={() => setExtra((x) => x + small.credits)} className="rounded-lg border border-line px-3 py-2.5 text-[13px] font-semibold" title={`${small.credits} credit: below ${SHOW_ABOVE}, so no popover`}>Quick answer</button>
                  <button onClick={() => setPopover(true)} className="flex-1 rounded-lg bg-ink py-2.5 text-[14px] font-semibold text-white">Generate long report</button>
                </div>
              </section>
              <aside data-tour="forecast" className="flex min-w-0 flex-col gap-3 border-t border-line p-4 md:border-t-0">
                <div>
                  <p className="text-[14px] leading-5 font-semibold">Credits this month</p>
                  <p className="font-mono text-[11px] text-ink-2">{short(cyc.start)} – {short(cyc.end)}</p>
                </div>
                <div>
                  <div className="flex justify-between text-[13px] leading-[18px]"><span>{num(used)} of {num(allowance)} used</span><span className="font-mono text-[11px]">{pct0(used / allowance)}</span></div>
                  <div className="mt-1 h-1.5 rounded-full bg-track"><div className="h-1.5 rounded-full bg-ink" style={{ width: `${Math.min(100, (used / allowance) * 100)}%` }} /></div>
                </div>
                <div className="rounded-lg border border-line bg-subtle p-2">
                  <div className="h-20">
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart data={chart} margin={{ top: 8, right: 6, bottom: 0, left: 6 }}>
                        <XAxis dataKey="d" hide />
                        <YAxis domain={[0, Math.max(cap, forecast) * 1.05]} hide />
                        <ReferenceLine y={cap} stroke="#bdc9c6" strokeDasharray="3 3" label={{ value: `${num(cap)} cap`, position: 'insideTopLeft', fontSize: 10, fill: '#3e4947', fontFamily: 'JetBrains Mono' }} />
                        <Line dataKey="actual" stroke="#181c1c" strokeWidth={2} dot={false} isAnimationActive={false} connectNulls={false} />
                        <Line dataKey="forecast" stroke="#d97706" strokeWidth={2} strokeDasharray="4 3" dot={false} isAnimationActive={false} />
                      </LineChart>
                    </ResponsiveContainer>
                  </div>
                  <div className="flex justify-between font-mono text-[10px] text-ink-2"><span>{short(cyc.start)}</span><span>{short(cyc.end)}</span></div>
                  <p className={cn('mt-1 text-[12px] leading-4 font-semibold', forecast > allowance ? 'text-amber-text' : 'text-brand')}>Month-end forecast {num(forecast)} of {num(allowance)}</p>
                  {forecast > allowance && <p className="font-mono text-[11px] text-amber-text">~{num(forecast - allowance)} over your plan</p>}
                </div>
                <div className="border-t border-line pt-3 text-[13px] leading-[18px]">
                  <p className="flex justify-between"><span>You</span><span className="font-mono text-[12px]">{num(f.usedUser + extra)} credits</span></p>
                  <p className="flex justify-between"><span className="inline-flex items-center gap-1"><Bot size={14} />Background agents</span><span className="font-mono text-[12px]">{num(f.usedAgent)} credits</span></p>
                  <p className="mt-1 text-[12px] text-ink-2">Shown separately, so nothing drains silently.</p>
                </div>
                <div className="border-t border-line pt-3">
                  <label className="text-[12px] leading-4 font-semibold" htmlFor="cap">Budget cap</label>
                  <div className="mt-1 flex items-center gap-2 rounded-md border border-line px-2 py-1 font-mono text-[12px]">
                    <input id="cap" type="number" min={100} step={50} value={cap} onChange={(e) => setCap(Math.max(100, Number(e.target.value) || 0))} className="w-full bg-transparent outline-none" />credits
                  </div>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {([50, 80, 100] as const).map((lv) => {
                      const now = nowLevel >= lv, soon = !now && fcLevel >= lv
                      return <span key={lv} className={cn('rounded-full px-2 py-0.5 font-mono text-[11px]', now ? 'bg-red-50 text-red-800' : soon ? 'bg-amber-bg text-amber-text' : 'bg-chip text-ink-2')}>{now ? '● ' : soon ? '● ' : ''}{lv}%{now ? ' · reached' : soon ? ' · forecast to hit' : ''}</span>
                    })}
                  </div>
                </div>
              </aside>
            </div>
          </div>
        </div>

        {/* CreditDesk side: widget settings */}
        <aside className="lg:col-span-4">
          <Card className="flex flex-col gap-4 p-6">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line pb-3">
              <SectionLabel>Widget settings</SectionLabel>
              <MonoChip>{account.name} · {plan[0].toUpperCase() + plan.slice(1)}</MonoChip>
            </div>
            <Row label="Rate shown" value={<><b>{q.credits} credits</b> <span className="text-ink-2">per long report</span></>} chip={rateApproved ? `approved · from ${fmtDate(PROPOSAL_DATE)}` : 'live rate · no change approved'} chipTone={rateApproved} />
            {!rateApproved && <button onClick={() => openAction('research_report')} className="-mt-2 text-left text-[13px] font-semibold text-brand">Approve a new research rate to see it here →</button>}
            <Row label="Top-up price" value={<span className="font-mono text-[12px]">${valueAt('topup:usd_per_credit', quoteDate)} / credit</span>} />
            <Row label="Currency" value={<span className="font-mono text-[12px]">₹{valueAt('fx:usd_inr', quoteDate)} per $ (illustrative)</span>} />
            <div className="border-b border-line pb-3 text-[13px] leading-[18px]">
              <p className="flex justify-between"><span>Show cost above</span><b>{SHOW_ABOVE} credits</b></p>
              <p className="mt-1 text-ink-2">Small actions show no popover, to avoid click anxiety.</p>
            </div>
            <div className="flex gap-2 rounded-md border border-line bg-subtle p-3 text-[13px] leading-[18px] text-ink-2">
              <Eye size={14} className="mt-0.5 shrink-0 text-brand" />
              <span>Customers see the cost before every costly action. Agent usage is always shown separately. Forecast: weekday pattern of the last 28 days, scaled to this cycle (about 2% error on held-out days in the project's eval).</span>
            </div>
            <div className="flex flex-wrap gap-2"><MonoChip>illustrative prices</MonoChip><MonoChip>synthetic data</MonoChip></div>
          </Card>
        </aside>
      </div>
    </main>
  )
}

function Row({ label, value, chip, chipTone }: { label: string; value: React.ReactNode; chip?: string; chipTone?: boolean }) {
  return (
    <div className="flex flex-col gap-1 border-b border-line pb-3 text-[13px] leading-[18px]">
      <p className="flex flex-wrap justify-between gap-2"><span>{label}</span><span>{value}</span></p>
      {chip && <span className="self-end"><MonoChip className={chipTone ? 'bg-brand-soft text-[#003733]' : ''}>{chip}</MonoChip></span>}
    </div>
  )
}
