// Rollout desk. Figma: CreditDesk / "Rollout desk".
import { useMemo, useState } from 'react'
import { ArrowLeft, Check, X } from 'lucide-react'
import { AS_OF, valueAt } from '../config/config'
import { clarityChecks, commsWriter, narrator } from '../ai/templates'
import type { Segment } from '../ai/interfaces'
import { HORIZON, NEW_PRO, canShip, effectiveDate, newProChange, previewImpact, trustScore, type RolloutOptions } from '../engine/rollout'
import { currentEcon } from '../engine/radar'
import { Card, ContextBar, DotChip, GatedButton, MonoChip, OutlineButton, Pill, PrimaryButton, Segmented } from '../components/ui'
import { addDays } from '../engine/margin'
import { cn, fmtDate, num, pct0, usd } from '../lib'
import { useStore } from '../state/store'
import { Figures } from './ExchangeRates'

const SIGNER = 'Neha (Head of Pricing)'
type Tab = 'email' | 'inapp' | 'changelog' | 'faq'

export default function RolloutDesk() {
  const { ds, approved, decisions, approve, log, go } = useStore()
  const shipped = decisions.find((d) => d.id === 'plan:pro')
  const econ = useMemo(() => currentEcon(ds), [ds])
  const change = newProChange()
  const [o, setO] = useState<RolloutOptions>(() => {
    // A shipped change keeps showing the rollout it was decided on.
    const s = shipped?.snapshot
    return s ? { noticeDays: Number(s.noticeDays), grandfatherMonths: Number(s.grandfatherMonths), phaseSteps: Number(s.phaseSteps), capPct: s.capPct === 'none' ? null : Number(s.capPct) } : { noticeDays: 3, grandfatherMonths: 0, phaseSteps: 1, capPct: null }
  })
  const impact = useMemo(() => previewImpact(econ, change, o), [econ, o])
  const draft = useMemo(() => commsWriter.draft(change, impact, o, approved), [impact, o, approved])
  const checks = clarityChecks(draft)
  const trust = trustScore(impact, checks.filter((c) => c.pass).length / checks.length)
  const [signOff, setSignOff] = useState(false)
  const gate = canShip({ previewed: true, trust: trust.score, signOff: signOff ? SIGNER : null })
  const [showAll, setShowAll] = useState(false)
  const [tab, setTab] = useState<Tab>('email')
  const [seg, setSeg] = useState<Segment>('shocked')
  const [edits, setEdits] = useState<Partial<Record<string, string>>>({})
  const [editing, setEditing] = useState(false)
  const [used, setUsed] = useState(false)

  const big = [...impact.bigIncrease].sort((a, b) => b.change - a.change)
  const rows = showAll ? big : big.slice(0, 8)
  const segCount = { shocked: impact.shocked.length || impact.bigIncrease.length, pay_more: impact.payMore - (impact.shocked.length || impact.bigIncrease.length), pay_less_or_same: impact.payLess + impact.same }
  const key = tab === 'email' ? `email:${seg}` : tab
  const text = edits[key] ?? (tab === 'email' ? `${draft.email[seg].subject}\n\n${draft.email[seg].body}` : tab === 'inapp' ? draft.inApp : tab === 'changelog' ? draft.changelog : draft.faq.map((f) => `${f.q}\n${f.a}`).join('\n\n'))
  const set = <K extends keyof RolloutOptions>(k: K, v: RolloutOptions[K]) => { setSignOff(false); setO((x) => ({ ...x, [k]: v })) }

  const ship = () => {
    approve({
      id: 'plan:pro', what: `New Pro plan, ${o.grandfatherMonths ? `grandfathered ${o.grandfatherMonths} months` : 'no grandfathering'}${o.capPct !== null ? `, ${pct0(o.capPct)} cap per bill` : ''}`,
      who: trust.score < 80 ? `${SIGNER} (signed off below threshold)` : SIGNER,
      overrides: { 'plan:pro': [{ effectiveFrom: effectiveDate(o), value: NEW_PRO }] },
      snapshot: { noticeDays: o.noticeDays, grandfatherMonths: o.grandfatherMonths, phaseSteps: o.phaseSteps, capPct: o.capPct ?? 'none', trust: trust.score, shocked: impact.shocked.length, marginFinal: impact.marginFinal },
    })
  }

  return (
    <>
      <ContextBar
        left={<><OutlineButton onClick={() => go('radar')}><span className="inline-flex items-center gap-1"><ArrowLeft size={14} /> Changes</span></OutlineButton><MonoChip>RC-204</MonoChip></>}
        right={<>
          <OutlineButton onClick={() => log('Draft saved: New Pro plan rollout')}>Save draft</OutlineButton>
          {shipped ? <Pill tone="brand"><Check size={12} /> Shipped {shipped.at}</Pill> : <GatedButton tourId="ship" ok={gate.ok} reason={gate.reason} onClick={ship}>Ship change</GatedButton>}
        </>}
      />
      <main className="mx-auto flex max-w-[1280px] flex-col gap-6 px-6 pt-6 pb-16">
        <div className="self-start"><Segmented label="Rollout desk view" value="change" onChange={(v) => v === 'scenarios' && go('scenarios')} options={[{ value: 'change', label: 'Change' }, { value: 'scenarios', label: 'Scenario compare' }]} /></div>
        <div className="flex flex-col gap-2">
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="display text-[28px] leading-[34px]">New <i>Pro</i> plan</h1>
            {shipped ? <DotChip tone="brand">Shipped</DotChip> : gate.ok ? <DotChip tone="green">Ready</DotChip> : <DotChip tone="amber">Needs action</DotChip>}
            <MonoChip>Neha · Head of Pricing</MonoChip>
            <MonoChip>effective {fmtDate(effectiveDate(o))}</MonoChip>
          </div>
          <p className="font-mono text-[12px] leading-4 text-ink-2">
            {usd(change.from.price)} · {num(change.from.included ?? 0)} credits · ${change.from.overage} overage → {usd(change.to.price)} · {num(change.to.included ?? 0)} credits · ${change.to.overage} overage
          </p>
        </div>

        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          <Tile value={impact.rows.length} label="Pro accounts" sub="active subscribers" />
          <Tile value={impact.payMore} label="Pay more" sub={`${impact.payLess + impact.same} pay less or the same`} />
          <Tile tourId="shock" value={impact.shocked.length} label="Bill-shocked (> 20% jump)" sub={impact.shocked.length ? 'Apply rollout caps below' : `${impact.bigIncrease.length} end > 20% higher, in steps`} tone={impact.shocked.length ? 'red' : 'ok'} />
          <Tile value={`${pct0(impact.marginBefore)} → ${pct0(impact.marginFinal)}`} label="Plan margin" sub={`first bill ${pct0(impact.marginFirst)} · then steady state`} tone="brand" />
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="flex min-w-0 flex-col gap-6 lg:col-span-8">
            <div data-tour="rollout-options"><Card className="p-6">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line pb-4">
                <h2 className="text-[16px] leading-[22px] font-semibold">Rollout options</h2>
                <span className="font-mono text-[11px] text-ink-2">Protect against bill shock</span>
              </div>
              <div className={cn('mt-4 grid grid-cols-1 gap-4 sm:grid-cols-3', shipped && 'pointer-events-none opacity-60')} aria-disabled={!!shipped}>
                <Opt label="Grandfather"><Segmented tourId="gf" label="Grandfather" value={o.grandfatherMonths} onChange={(v) => set('grandfatherMonths', v)} options={[0, 1, 3, 6].map((v) => ({ value: v, label: v === 6 ? '6 mo' : v ? String(v) : 'None' }))} /></Opt>
                <Opt label="Phase in"><Segmented label="Phase in" value={o.phaseSteps} onChange={(v) => set('phaseSteps', v)} options={[1, 2, 3].map((v) => ({ value: v, label: v === 3 ? '3 bills' : String(v) }))} /></Opt>
                <Opt label="Cap per bill"><Segmented tourId="cap" label="Cap per bill" value={o.capPct ?? -1} onChange={(v) => set('capPct', v < 0 ? null : v)} options={[-1, 0.1, 0.15, 0.2].map((v) => ({ value: v, label: v < 0 ? 'None' : pct0(v) }))} /></Opt>
              </div>
              <p className="mt-4 text-[13px] leading-[19px] text-ink-2"><Figures text={narrator.rollout(impact, o, trust.score)} /></p>
            </Card></div>

            <Card className="overflow-hidden">
              <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3">
                <h2 className="text-[13px] leading-[18px] font-semibold">Accounts whose bill ends &gt; 20% higher</h2>
                <span className="font-mono text-[11px] text-ink-2">showing {rows.length} of {big.length}</span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[680px] text-[13px] leading-[18px]">
                  <thead className="bg-subtle text-[12px] leading-4 font-semibold text-ink-2">
                    <tr><th className="px-4 py-3 text-left">Account</th><th className="px-3 py-3 text-right">Credits / mo</th><th className="px-3 py-3 text-right">Bill today</th><th className="px-3 py-3 text-right">New bill</th><th className="px-3 py-3 text-right">Biggest jump</th><th className="px-3 py-3 text-left">First higher bill</th><th className="px-4 py-3 text-right">Notice</th></tr>
                  </thead>
                  <tbody>
                    {rows.map((r) => {
                      const first = r.noticeDays === null ? null : addDays(AS_OF, r.noticeDays)
                      return (
                        <tr key={r.account.id} className="border-t border-line">
                          <td className="px-4 py-3 font-medium">{r.account.name}</td>
                          <td className="px-3 py-3 text-right font-mono text-[12px]">{num(r.credits)}</td>
                          <td className="px-3 py-3 text-right font-mono text-[12px]">{usd(r.oldBill, 2)}</td>
                          <td className="px-3 py-3 text-right font-mono text-[12px]">{usd(r.newBill, 2)} <span className="text-ink-3">(+{pct0(r.change)})</span></td>
                          <td className={cn('px-3 py-3 text-right font-semibold', r.shocked ? 'text-red-800' : 'text-brand')}>+{pct0(r.maxStep)}</td>
                          <td className="px-3 py-3 font-mono text-[12px]">{first ? fmtDate(first) : '—'}</td>
                          <td className={cn('px-4 py-3 text-right font-mono text-[12px]', (r.noticeDays ?? 0) < valueAt('policy:notice_days', AS_OF) && 'text-red-800')}>{r.noticeDays} days</td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
              <div className="flex items-center justify-between border-t border-line bg-subtle px-4 py-2.5">
                {big.length > 8 ? <OutlineButton onClick={() => setShowAll(!showAll)}>{showAll ? 'Show fewer' : `Show all ${big.length}`}</OutlineButton> : <span />}
                <span className="font-mono text-[11px] text-ink-2">sorted by increase · bills over {HORIZON} months</span>
              </div>
            </Card>

            <div data-tour="trust"><Card className="p-6">
              <div className="flex flex-col gap-6 sm:flex-row sm:items-center">
                <TrustRing score={trust.score} />
                <div className="flex-1">
                  {(['notice', 'shock', 'size', 'clarity'] as const).map((k) => (
                    <div key={k} className="flex justify-between border-b border-line py-1.5 text-[13px] leading-[18px] last:border-b-0">
                      <span>{k === 'clarity' ? 'Copy clarity' : k[0].toUpperCase() + k.slice(1)}</span>
                      <span className="font-mono text-[12px] text-brand">{Math.round(trust.parts[k])} / {trust.max[k]}</span>
                    </div>
                  ))}
                </div>
              </div>
              <details className="mt-4 text-[13px] leading-[18px]">
                <summary className="cursor-pointer text-ink-2">Copy clarity checks ({checks.filter((c) => c.pass).length} of {checks.length} pass)</summary>
                <ul className="mt-2 flex flex-col gap-1">
                  {checks.map((c) => <li key={c.id} className="flex items-center gap-2">{c.pass ? <Check size={14} className="text-brand" /> : <X size={14} className="text-red-600" />}{c.label}</li>)}
                </ul>
              </details>
              <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-3">
                <p className="text-[13px] leading-[18px] text-ink-2">Threshold {valueAt('policy:trust_threshold', AS_OF)}. Below it, shipping needs a named sign-off. The score uses the drafted message, so clear copy earns its points even before the rollout is fixed.</p>
                <MonoChip>notice {Math.round(trust.parts.notice)} + shock {Math.round(trust.parts.shock)} + size {Math.round(trust.parts.size)} + clarity {Math.round(trust.parts.clarity)}</MonoChip>
              </div>
              {trust.score < 80 && !shipped && (
                <label className="mt-3 flex items-center gap-2 rounded-md border border-red-200 bg-red-50 p-3 text-[13px] leading-[18px] text-red-800">
                  <input type="checkbox" checked={signOff} onChange={(e) => setSignOff(e.target.checked)} />
                  I, {SIGNER}, sign off on shipping with trust score {trust.score} and {impact.shocked.length} bill-shocked accounts.
                </label>
              )}
            </Card></div>
          </div>

          <aside className="lg:col-span-4">
            <div className="floating flex flex-col gap-4 border border-line bg-white p-6">
              <div className="flex items-center justify-between border-b border-line pb-3">
                <h2 className="display text-[22px] leading-[28px]">Comms drafts</h2>
                <Pill tone={used ? 'brand' : 'green'} dot={false}>{used ? 'Used' : 'Ready'}</Pill>
              </div>
              <Segmented label="Channel" value={tab} onChange={(v) => { setTab(v); setEditing(false) }} options={[{ value: 'email', label: 'Email' }, { value: 'inapp', label: 'In-app' }, { value: 'changelog', label: 'Changelog' }, { value: 'faq', label: 'FAQ' }]} />
              {tab === 'email' && (
                <div>
                  <p className="pb-2 text-[11px] leading-[14px] font-semibold tracking-[0.3px] text-ink-2 uppercase">Segment</p>
                  <div className="flex flex-wrap gap-2">
                    {([['shocked', impact.shocked.length ? 'Bill-shocked' : '> 20% higher'], ['pay_more', 'Pay more'], ['pay_less_or_same', 'Pay less or same']] as [Segment, string][]).map(([k, l]) => (
                      <button key={k} onClick={() => { setSeg(k); setEditing(false) }} className={cn('rounded-full border px-2.5 py-1 text-[12px] leading-4 font-semibold', seg === k ? 'border-brand bg-brand-soft text-[#003733]' : 'border-line text-ink-2')}>{l} ({segCount[k]})</button>
                    ))}
                  </div>
                </div>
              )}
              <div className="rounded-lg border border-line bg-subtle p-4">
                {editing
                  ? <textarea aria-label="Edit draft" className="h-56 w-full rounded border border-line bg-white p-2 text-[13px] leading-[19px]" value={text} onChange={(e) => setEdits((x) => ({ ...x, [key]: e.target.value }))} />
                  : <p className="text-[13px] leading-[19px] whitespace-pre-line">{text}</p>}
              </div>
              <div className="grid grid-cols-2 gap-3">
                <OutlineButton onClick={() => setEditing(!editing)}>{editing ? 'Done' : 'Edit'}</OutlineButton>
                <PrimaryButton onClick={() => { setUsed(true); log(`Comms draft accepted (${tab}${tab === 'email' ? `, ${seg.replace(/_/g, ' ')}` : ''})`) }}>Use draft</PrimaryButton>
              </div>
              <p className="text-center text-[12px] leading-4 text-ink-2">Drafts are never sent automatically.</p>
            </div>
          </aside>
        </div>
      </main>
    </>
  )
}

function Tile({ value, label, sub, tone, tourId }: { tourId?: string; value: React.ReactNode; label: string; sub: string; tone?: 'red' | 'ok' | 'brand' }) {
  return (
    <div data-tour={tourId} className={cn('rounded-xl border p-4', tone === 'red' ? 'border-red-200 bg-red-50' : 'border-line bg-white')}>
      <p className={cn('text-[12px] leading-4 font-semibold', tone === 'red' ? 'text-red-800' : 'text-ink-2')}>{label}</p>
      <p className={cn('display mt-2 text-[28px] leading-[34px]', tone === 'red' ? 'text-red-800' : tone ? 'text-brand' : 'text-ink')}>{value}</p>
      <p className={cn('mt-1 text-[12px] leading-4', tone === 'red' ? 'text-red-800' : 'text-ink-2')}>{sub}</p>
    </div>
  )
}

const Opt = ({ label, children }: { label: string; children: React.ReactNode }) => (
  <div className="flex flex-col gap-2"><span className="text-[12px] leading-4 font-semibold text-ink-2">{label}</span>{children}</div>
)

/** 64px readiness-style ring with the score in serif; tooltip explains the formula. */
export function TrustRing({ score, threshold = 80 }: { score: number; threshold?: number }) {
  const r = 28, c = 2 * Math.PI * r
  const ok = score >= threshold
  return (
    <div className="relative size-16 shrink-0" title="Trust = notice (30) + shock (30) + size (20) + copy clarity (20)">
      <svg viewBox="0 0 64 64" className="size-16 -rotate-90">
        <circle cx="32" cy="32" r={r} fill="none" stroke="#e5e9e7" strokeWidth="4" />
        <circle cx="32" cy="32" r={r} fill="none" stroke={ok ? '#005c55' : '#dc2626'} strokeWidth="4" strokeLinecap="round" strokeDasharray={`${(score / 100) * c} ${c}`} />
      </svg>
      <span className={cn('display absolute inset-0 grid place-items-center text-[22px]', ok ? 'text-brand' : 'text-red-800')}>{score}</span>
    </div>
  )
}
