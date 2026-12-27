// Margin radar. Figma: CreditDesk / "Margin radar".
import { useMemo, useState } from 'react'
import { AlertCircle, AlertTriangle, Check, ChevronDown, ChevronRight } from 'lucide-react'
import { Bar, BarChart, Cell, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis, LabelList } from 'recharts'
import { AS_OF, floorAt, valueAt } from '../config/config'
import type { ActionId } from '../domain/types'
import { csMessage, narrator } from '../ai/templates'
import { rankFixes, recommendedFix, type Fix } from '../engine/fixes'
import { northStar, totals, type AccountEcon } from '../engine/margin'
import { reviewAction } from '../engine/proposals'
import { CURRENT, actionTrend, alerts, byFeature, byPlan, currentEcon, subsidyMap, type Slice } from '../engine/radar'
import { Card, MonoChip, OutlineButton, PageHeader, Pill, Segmented, StatTile } from '../components/ui'
import { cn, num, pct0, usd } from '../lib'
import { useStore } from '../state/store'
import { HERO_ACCOUNT } from '../data/generate'
import { Figures } from './ExchangeRates'

const TEAL = '#005c55', AMBER = '#d97706', RED = '#dc2626'
const APPROVER = 'Neha (Head of Pricing)'
type Dim = 'action' | 'model' | 'plan' | 'account'

export default function MarginRadar() {
  const { ds, approved, decisions, approve, openAction } = useStore()
  const econ = useMemo(() => currentEcon(ds), [ds])
  const t = totals(econ)
  const ns = northStar(econ, AS_OF)
  const s = subsidyMap(econ)
  const al = useMemo(() => alerts(ds, econ), [ds, econ])
  const actionAlerts = al.filter((a) => a.kind === 'action')
  const accountAlerts = al.filter((a) => a.kind === 'account').sort((a, b) => (a.id === String(HERO_ACCOUNT) ? -1 : b.id === String(HERO_ACCOUNT) ? 1 : a.margin - b.margin))
  const below = actionAlerts.filter((a) => a.level === 'below')
  const proFloor = floorAt('pro', AS_OF)
  const worst = (below[0]?.id ?? 'research_report') as ActionId
  const review = useMemo(() => reviewAction(ds, worst), [ds, worst])
  const trend = useMemo(() => actionTrend(ds, worst), [ds, worst])
  const [dim, setDim] = useState<Dim>('action')
  const [open, setOpen] = useState<string | null>(String(HERO_ACCOUNT))
  const [showAll, setShowAll] = useState(false)

  const slices: Slice[] = useMemo(() => {
    if (dim === 'action' || dim === 'model') return byFeature(ds, CURRENT.from, CURRENT.to, dim).sort((a, b) => b.margin - a.margin)
    if (dim === 'plan') return byPlan(econ).sort((a, b) => b.margin - a.margin)
    return [...econ].sort((a, b) => a.margin - b.margin).slice(0, 12).map((e) => ({ key: String(e.account.id), label: e.account.name, revenue: e.revenue, cost: e.cost, margin: e.margin, floor: floorAt(e.plan, AS_OF) }))
  }, [dim, ds, econ])
  const near = valueAt('policy:near_floor', AS_OF)
  const colour = (x: Slice) => { const f = x.floor ?? proFloor; return x.margin < f ? RED : x.margin < f + near ? AMBER : TEAL }
  const chartData = slices.map((x) => ({ ...x, pct: Math.max(-100, x.margin * 100), shown: pct0(x.margin) }))
  const visibleAccounts = showAll ? accountAlerts : accountAlerts.slice(0, 8)

  return (
    <main className="mx-auto flex max-w-[1280px] flex-col gap-6 px-6 pt-8 pb-16">
      <PageHeader title="Margin radar" sub="Where margin is made and lost: last 30 days, by account, action, model and plan." />

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatTile warn={t.margin < proFloor} value={pct0(t.margin)} label={<>Gross margin<br /><span className="text-[12px]">vs ~77% typical SaaS</span></>} />
        <StatTile value={pct0(ns)} label={<>Revenue above the floor<br /><span className="text-[12px] text-ink-3">north star · target 95%</span></>} />
        <StatTile warn={s.subsidised.length > 0} value={s.subsidised.length} label={<>Accounts losing money<br /><span className="text-[12px]">of {ds.accounts.length} accounts</span></>} />
        <StatTile warn={below.length > 0} value={below.length} label={<>Actions below the floor<br /><span className="text-[12px]">{below.map((b) => b.label.replace(' (agent)', '')).join(', ') || 'none'}</span></>} />
      </div>

      <div data-tour="subsidy"><Card className="p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <p className="display text-[22px] leading-[28px]"><Figures text={`${pct0(s.x)} of accounts use ${pct0(s.y)} of inference; ${pct0(s.z)} of accounts subsidise them.`} /></p>
          <MonoChip>{ds.accounts.length} accounts · last 30d</MonoChip>
        </div>
        <div className="mt-4 flex h-3 w-full gap-0.5 overflow-hidden rounded" role="img" aria-label={`${s.subsidised.length} loss-making, ${s.subsidisers.length} subsidisers`}>
          <div className="rounded-l bg-red-600" style={{ width: `${s.x * 100}%` }} />
          <div className="bg-track" style={{ width: `${(1 - s.x - s.z) * 100}%` }} />
          <div className="rounded-r bg-brand" style={{ width: `${s.z * 100}%` }} />
        </div>
        <div className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-[12px] leading-4 text-ink-2">
          <span className="inline-flex items-center gap-1.5"><span className="size-2 rounded-full bg-red-600" />Loss-making (cost &gt; bill) · {s.subsidised.length}</span>
          <span className="inline-flex items-center gap-1.5"><span className="size-2 rounded-full bg-track ring-1 ring-line" />In between · {ds.accounts.length - s.subsidised.length - s.subsidisers.length}</span>
          <span className="inline-flex items-center gap-1.5"><span className="size-2 rounded-full bg-brand" />Subsidisers (margin ≥ {pct0(valueAt('policy:subsidiser_margin', AS_OF))}) · {s.subsidisers.length}</span>
        </div>
      </Card></div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="flex min-w-0 flex-col gap-6 lg:col-span-8">
          <Card className="p-6">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line pb-4">
              <h2 className="text-[16px] leading-[22px] font-semibold">Margin breakdown</h2>
              <Segmented label="Breakdown" value={dim} onChange={setDim} options={[{ value: 'action', label: 'By action' }, { value: 'model', label: 'By model' }, { value: 'plan', label: 'By plan' }, { value: 'account', label: 'By account' }]} />
            </div>
            <div className="mt-4 flex justify-between text-[12px] leading-4 font-semibold text-ink-2">
              <span>Gross margin {dim === 'account' ? 'of the 12 weakest accounts' : `by ${dim}`} (last 30 days{dim === 'action' || dim === 'model' ? ', at the exchange rate' : ', billed'})</span>
              <span className="font-mono font-medium">{pct0(proFloor)} floor</span>
            </div>
            <div style={{ height: Math.max(160, chartData.length * 30 + 30) }} className="mt-2">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData} layout="vertical" margin={{ top: 8, right: 48, bottom: 0, left: 0 }} barCategoryGap={8}>
                  <XAxis type="number" domain={[dim === 'account' ? -100 : 0, 100]} hide />
                  <YAxis type="category" dataKey="label" width={150} tickLine={false} axisLine={false} tick={{ fontSize: 12, fill: '#181c1c' }} />
                  <Tooltip cursor={{ fill: '#f1f4f3' }} content={({ active, payload }) => active && payload?.[0] ? <ChartTip s={payload[0].payload as Slice} /> : null} />
                  <ReferenceLine x={proFloor * 100} stroke="#3e4947" strokeDasharray="3 3" label={{ value: 'floor', position: 'top', fontSize: 11, fill: '#3e4947', fontFamily: 'JetBrains Mono' }} />
                  {dim === 'account' && <ReferenceLine x={0} stroke="#bdc9c6" />}
                  <Bar dataKey="pct" radius={[0, 4, 4, 0]} barSize={10} isAnimationActive={false}>
                    {chartData.map((x) => <Cell key={x.key} fill={colour(x)} />)}
                    <LabelList dataKey="shown" position="right" style={{ fontSize: 11, fill: '#3e4947', fontFamily: 'JetBrains Mono' }} />
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
            <div className="mt-2 flex flex-wrap gap-4 text-[11px] leading-4 text-ink-2">
              <span className="inline-flex items-center gap-1"><span className="h-2 w-3 rounded-sm bg-brand" />Above the floor</span>
              <span className="inline-flex items-center gap-1"><span className="h-2 w-3 rounded-sm bg-amber" />Within 5 pts</span>
              <span className="inline-flex items-center gap-1"><span className="h-2 w-3 rounded-sm bg-red-600" />Below the floor</span>
              {dim === 'account' && <span className="text-ink-3">Bars stop at −100%; the label shows the real margin.</span>}
            </div>

            <div className="mt-6 border-t border-line pt-4">
              <div className="flex justify-between text-[12px] leading-4 font-semibold text-ink-2">
                <span>{review.action === 'research_report' ? 'Research report' : worst} margin by month (Jun–Nov 2026)</span>
                <span className="font-mono font-medium text-red-800">{pct0(trend[2].margin)} → {pct0(trend[5].margin)}</span>
              </div>
              <div className="mt-2 h-48">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={trend.map((x) => ({ month: new Date(x.month + '-01T00:00:00Z').toLocaleDateString('en-GB', { month: 'short', timeZone: 'UTC' }), m: x.margin * 100 }))} margin={{ top: 20, right: 24, bottom: 0, left: 0 }}>
                    <XAxis dataKey="month" tickLine={false} axisLine={false} tick={{ fontSize: 11, fill: '#3e4947', fontFamily: 'JetBrains Mono' }} />
                    <YAxis domain={[30, 80]} ticks={[40, 60, 80]} tickFormatter={(v) => `${v}%`} tickLine={false} axisLine={false} width={40} tick={{ fontSize: 11, fill: '#3e4947', fontFamily: 'JetBrains Mono' }} />
                    <Tooltip formatter={(v) => [`${Number(v).toFixed(1)}%`, 'Margin']} contentStyle={{ borderRadius: 8, borderColor: '#bdc9c6', fontSize: 12 }} />
                    <ReferenceLine y={proFloor * 100} stroke="#3e4947" strokeDasharray="3 3" label={{ value: `${pct0(proFloor)} floor`, position: 'insideTopLeft', fontSize: 11, fill: '#3e4947', fontFamily: 'JetBrains Mono' }} />
                    <Line dataKey="m" stroke={RED} strokeWidth={2} dot={{ r: 4, fill: RED, stroke: '#fff', strokeWidth: 2 }} isAnimationActive={false}>
                      <LabelList dataKey="m" position="top" formatter={(v: unknown) => `${Math.round(Number(v))}%`} style={{ fontSize: 11, fill: '#3e4947', fontFamily: 'JetBrains Mono' }} />
                    </Line>
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>
          </Card>

          <Card className="overflow-hidden">
            <div className="flex items-center justify-between bg-subtle px-4 py-3">
              <h2 className="text-[13px] leading-[18px] font-semibold">Alerts &amp; findings</h2>
              <span className="font-mono text-[11px] text-ink-2">{al.length} active</span>
            </div>
            {visibleAccounts.map((a) => {
              const e = econ.find((x) => String(x.account.id) === a.id)!
              const isOpen = open === a.id
              return (
                <div key={a.id} data-tour={a.id === String(HERO_ACCOUNT) ? 'hero' : undefined} className="border-t border-line">
                  <button onClick={() => setOpen(isOpen ? null : a.id)} className={cn('flex w-full items-center gap-3 px-4 py-3 text-left text-[13px] leading-[18px]', isOpen ? 'bg-red-50' : 'hover:bg-subtle')}>
                    <AlertCircle size={16} className="shrink-0 text-red-600" />
                    <span className={cn('min-w-0 flex-1', isOpen ? 'font-semibold text-red-800' : 'text-ink')}>
                      {e.account.name} · {e.plan[0].toUpperCase() + e.plan.slice(1)} plan · {usd(e.revenue)} / month, {usd(e.cost)} inference · agents {pct0(e.agentShare)} of cost
                    </span>
                    <MonoChip>margin {pct0(e.margin)}</MonoChip>
                    {isOpen ? <ChevronDown size={16} className="text-ink-3" /> : <ChevronRight size={16} className="text-ink-3" />}
                  </button>
                  {isOpen && <Fixes e={e} base={approved} decided={decisions.find((d) => d.id === `acct:${e.account.id}`)?.what} onCreate={(f, signed) => approve({ id: `acct:${e.account.id}`, what: `${e.account.name}: ${f.label.toLowerCase()}`, who: signed ? `${APPROVER} (signed off on a sharp change)` : APPROVER, accounts: { [e.account.id]: f.change }, snapshot: { margin: f.after.margin, bill: f.after.revenue } })} />}
                </div>
              )
            })}
            {accountAlerts.length > 8 && (
              <button onClick={() => setShowAll(!showAll)} className="w-full border-t border-line px-4 py-2.5 text-left text-[13px] leading-[18px] font-semibold text-brand hover:bg-subtle">
                {showAll ? 'Show fewer' : `Show all ${accountAlerts.length} accounts below their floor`}
              </button>
            )}
            {actionAlerts.map((a) => (
              <div key={a.id} className="flex flex-wrap items-center gap-3 border-t border-line px-4 py-3 text-[13px] leading-[18px]">
                {a.level === 'below' ? <AlertCircle size={16} className="shrink-0 text-red-600" /> : <AlertTriangle size={16} className="shrink-0 text-amber" />}
                <span className="min-w-0 basis-[75%] sm:flex-1 sm:basis-0">{a.label} {a.level === 'below' ? 'below' : 'near'} the floor · {pct0(a.margin)}</span>
                <MonoChip>action</MonoChip>
                <OutlineButton onClick={() => openAction(a.id as ActionId)}>Open in Exchange rates</OutlineButton>
              </div>
            ))}
          </Card>
        </div>

        <aside className="lg:col-span-4">
          <Card className="flex flex-col gap-4 p-6">
            <h2 className="display border-b border-line pb-3 text-[22px] leading-[28px]">Why margin dropped</h2>
            <p className="text-[13px] leading-[20px] text-ink-2"><Figures text={narrator.actionDrop(ds, worst, review)} /></p>
            <div className="rounded-md border border-line bg-subtle p-3">
              <p className="text-[11px] leading-[14px] font-semibold tracking-[0.3px] text-ink-2 uppercase">Primary driver</p>
              <p className="mt-1 text-[13px] leading-[18px]">{s.subsidised.length} loss-making accounts generate {pct0(s.y)} of total inference spend. {s.subsidised.filter((e) => e.agentShare >= 0.5).length} of them are agent-heavy on the {econ.find((e) => e.account.id === HERO_ACCOUNT)?.plan === 'max' ? 'Max' : ''} plan.</p>
            </div>
            <div className="flex flex-wrap gap-2 border-t border-line pt-3"><MonoChip>illustrative prices</MonoChip><MonoChip>synthetic data</MonoChip><MonoChip>{CURRENT.from} → {CURRENT.to}</MonoChip></div>
          </Card>
        </aside>
      </div>
    </main>
  )
}

function ChartTip({ s }: { s: Slice }) {
  return (
    <div className="rounded-lg border border-line bg-white px-3 py-2 text-[12px] leading-4 shadow-sm">
      <p className="font-semibold">{s.label}</p>
      <p className="text-ink-2">Margin {pct0(s.margin)}{s.floor !== undefined ? ` · floor ${pct0(s.floor)}` : ''}</p>
      <p className="font-mono text-[11px] text-ink-3">revenue {usd(s.revenue)} · cost {usd(s.cost)}</p>
    </div>
  )
}

/** Fixes for one account: gentle ones that stop the loss first. Nothing is recommended if every option hurts. */
function Fixes({ e, base, decided, onCreate }: { e: AccountEcon; base: Parameters<typeof rankFixes>[2]; decided?: string; onCreate: (f: Fix, signed: boolean) => void }) {
  const { ds } = useStore()
  const fixes = useMemo(() => rankFixes(ds, e.account, base), [ds, e.account, base])
  const [signed, setSigned] = useState(false)
  const best = recommendedFix(fixes)
  const harsh = (f: Fix) => f.billShock || f.serviceCut
  const chosen = decided ? fixes.find((f) => decided.endsWith(f.label.toLowerCase())) : undefined
  return (
    <div className="border-t border-line bg-white px-4 pt-3 pb-4">
      <div className="flex flex-wrap justify-between gap-2 pb-2 text-[11px] leading-[14px] font-semibold tracking-[0.3px] text-ink-2">
        <span className="uppercase">Possible fixes</span><span className="hidden font-mono font-medium sm:inline">Way to the floor · Bill change</span>
      </div>
      <p className="pb-3 text-[13px] leading-[18px] text-ink-2"><Figures text={narrator.account(e, best ?? undefined)} /></p>
      <ol className="flex flex-col gap-2">
        {fixes.map((f) => {
          const progress = Math.max(0, Math.min(1, (f.after.margin - f.before.margin) / (f.floor - f.before.margin)))
          return (
            <li key={f.id} className={cn('flex flex-wrap items-center gap-3 rounded-lg border p-3', f === best ? 'border-brand' : 'border-line')}>
              <div className="min-w-0 basis-full sm:flex-1 sm:basis-0">
                <p className="flex flex-wrap items-center gap-2 text-[13px] leading-[18px] font-semibold">{f.label}{f === best && <Pill tone="brand" dot={false}>Suggested</Pill>}{f.billShock && <Pill tone="red">Bill shock</Pill>}{f.serviceCut && <Pill tone="red">Cuts service</Pill>}</p>
                <p className="text-[12px] leading-4 text-ink-2">
                  margin <b className={f.restoresFloor ? 'text-brand' : 'text-red-800'}>{pct0(f.after.margin)}</b> · bill {usd(f.before.revenue)} → {usd(f.after.revenue)}
                  {f.pausedShare > 0 && ` · ${pct0(f.pausedShare)} of agent runs paused`}
                  {f.qualityDrop > 0 && ` · quality −${f.qualityDrop}`}
                  {!f.restoresFloor && <b className={f.after.margin < 0 ? 'text-red-800' : 'text-ink'}>{f.after.margin < 0 ? ' · still loses money' : ` · stops the loss, still under the ${pct0(f.floor)} floor`}</b>}
                </p>
              </div>
              <MonoChip className={f.restoresFloor ? 'bg-ok-bg text-ok-ink' : 'bg-red-50 text-red-800'}><span className="sm:hidden">way to floor&nbsp;</span>{pct0(progress)}</MonoChip>
              <MonoChip><span className="sm:hidden">bill&nbsp;</span>{f.billChange > 0 ? '+' : ''}{pct0(f.billChange)}</MonoChip>
              {chosen === f ? <Pill tone="brand"><Check size={12} /> Change created</Pill>
                : <OutlineButton disabled={!!decided || (harsh(f) && !signed)} onClick={() => onCreate(f, harsh(f))} title={decided ? 'A change is already created for this account' : harsh(f) && !signed ? 'Sign off below first' : undefined}>Create change</OutlineButton>}
            </li>
          )
        })}
      </ol>
      {!decided && fixes.some(harsh) && (
        <label className="mt-3 flex items-start gap-2 rounded-md border border-red-200 bg-red-50 p-3 text-[13px] leading-[18px] text-red-800">
          <input type="checkbox" className="mt-0.5" checked={signed} onChange={(ev) => setSigned(ev.target.checked)} />
          I, {APPROVER}, sign off on a fix that raises this bill, or cuts this customer's agent runs, by more than {pct0(valueAt('policy:bill_shock', AS_OF))}. Someone talks to the customer first. The new bill shown assumes they stay, which a customer facing a much larger bill may not do.
        </label>
      )}
      {chosen && (
        <div className="mt-3 rounded-lg border border-line bg-subtle p-3">
          <p className="text-[11px] leading-[14px] font-semibold tracking-[0.3px] text-ink-2 uppercase">Drafted for Customer Success · review before sending</p>
          <p className="mt-1 text-[13px] leading-[19px]">{csMessage(e, chosen)}</p>
          <p className="mt-2 font-mono text-[11px] text-ink-3">{num(e.credits)} credits last 30 days · nothing is sent automatically</p>
        </div>
      )}
    </div>
  )
}
