// Scenario compare (tab of the Rollout desk). Figma: CreditDesk / "Scenario compare".
import { useMemo } from 'react'
import { ArrowDown, ArrowLeft, ArrowUp } from 'lucide-react'
import { AS_OF, floorAt } from '../config/config'
import { scenarioTakeaway } from '../ai/templates'
import { currentEcon } from '../engine/radar'
import { SEGMENTS, compareScenarios } from '../engine/scenarios'
import { Card, ContextBar, MonoChip, OutlineButton, Pill, SectionLabel, Segmented } from '../components/ui'
import { cn, pct0, usd } from '../lib'
import { useStore } from '../state/store'
import { Figures } from './ExchangeRates'

export default function ScenarioCompare() {
  const { ds, go } = useStore()
  const econ = useMemo(() => currentEcon(ds), [ds])
  const rs = useMemo(() => compareScenarios(econ), [econ])
  const floor = floorAt('pro', AS_OF)
  const mColour = (m: number) => (m < floor - 0.1 ? 'text-red-800' : m < floor ? 'text-amber-text' : 'text-brand')
  const signed = (x: number) => (Math.abs(x) < 0.005 ? '0%' : `${x > 0 ? '+' : ''}${pct0(x)}`)
  return (
    <>
      <ContextBar
        left={<><OutlineButton onClick={() => go('radar')}><span className="inline-flex items-center gap-1"><ArrowLeft size={14} /> Changes</span></OutlineButton><MonoChip>RC-204</MonoChip></>}
        right={<OutlineButton onClick={() => go('rollout')}>Back to the change</OutlineButton>}
      />
      <main className="mx-auto flex max-w-[1280px] flex-col gap-6 px-6 pt-6 pb-16">
        <div className="self-start">
          <Segmented label="Rollout desk view" value="scenarios" onChange={(v) => v === 'change' && go('rollout')} options={[{ value: 'change', label: 'Change' }, { value: 'scenarios', label: 'Scenario compare' }]} />
        </div>
        <div className="flex flex-col gap-1.5">
          <h1 className="display text-[28px] leading-[34px]">Scenario compare</h1>
          <p className="text-[13px] leading-[19px] text-ink-2">Four ways to price the same {ds.accounts.length} Draftly customers, on the last 30 days of usage. Illustrative prices; usage held constant (no price elasticity).</p>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {rs.map((r) => {
            const today = r.model.id === 'hybrid'
            return (
              <Card key={r.model.id} className={cn('flex flex-col gap-4 p-5', today && 'border-2 border-brand')}>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-[15px] leading-5 font-semibold">{r.model.label}</p>
                    <p className={cn('mt-1 text-[12px] leading-4 text-ink-2', !today && 'font-mono text-[11px]')}>{r.model.blurb}</p>
                  </div>
                  {today && <Pill tone="brand" dot={false}>Today</Pill>}
                </div>
                <div className="border-t border-line pt-3">
                  <p className="text-[12px] leading-4 font-semibold text-ink-2">Monthly revenue</p>
                  <p className="display text-[28px] leading-[34px]">{usd(r.revenue)}</p>
                  <p className="mt-2 text-[12px] leading-4 font-semibold text-ink-2">Gross margin</p>
                  <p className={cn('display text-[28px] leading-[34px]', mColour(r.margin))}>{pct0(r.margin)}</p>
                </div>
                <div className="mt-auto flex justify-between border-t border-line pt-3 text-[13px] leading-[18px]">
                  {today ? <span className="font-mono text-[11px] text-ink-2">Baseline · {econ.length} accounts</span> : <>
                    <span className="inline-flex items-center gap-1 text-brand"><ArrowDown size={14} />{r.winners} pay less</span>
                    <span className="inline-flex items-center gap-1 text-amber-text"><ArrowUp size={14} />{r.losers} pay more</span>
                  </>}
                </div>
              </Card>
            )
          })}
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <Card className="overflow-hidden lg:col-span-9">
            <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3">
              <h2 className="text-[15px] leading-5 font-semibold">Winners and losers by segment</h2>
              <span className="font-mono text-[11px] text-ink-2">revenue change vs today</span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[620px] text-[13px] leading-[18px]">
                <thead className="bg-subtle text-[12px] leading-4 font-semibold text-ink-2">
                  <tr>
                    <th className="px-4 py-3 text-left">Segment</th>
                    <th className="px-3 py-3 text-right">Accounts</th>
                    {rs.map((r) => <th key={r.model.id} className="px-3 py-3 text-right">{r.model.id === 'hybrid' ? 'Today' : r.model.label}</th>)}
                  </tr>
                </thead>
                <tbody>
                  {SEGMENTS.map((sg) => (
                    <tr key={sg.id} className={cn('border-t border-line', sg.id === 'agent' && 'bg-amber-bg font-semibold')}>
                      <td className="px-4 py-3">{sg.label}</td>
                      <td className="px-3 py-3 text-right font-mono text-[12px]">{rs[0].segments.find((x) => x.segment === sg.id)!.accounts}</td>
                      {rs.map((r) => {
                        const v = r.segments.find((x) => x.segment === sg.id)!.vsToday
                        return <td key={r.model.id} className={cn('px-3 py-3 text-right font-mono text-[12px]', v > 0.005 ? 'text-amber-text' : v < -0.005 ? 'text-brand' : 'text-ink-2')}>{signed(v)}</td>
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="border-t border-line bg-subtle px-4 py-2 text-[12px] leading-4 text-ink-3">Pay less / more counts accounts at least 5% below / above today's bill.</p>
          </Card>
          <Card className="flex flex-col gap-3 p-6 lg:col-span-3">
            <SectionLabel>Key takeaway</SectionLabel>
            <p className="display text-[22px] leading-[28px]"><Figures text={scenarioTakeaway(rs)} /></p>
            <div className="border-t border-line pt-3"><MonoChip>{ds.accounts.length} Draftly customers</MonoChip></div>
          </Card>
        </div>
      </main>
    </>
  )
}
