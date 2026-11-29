// Welcome / onboarding. Figma: CreditDesk / "Welcome to CreditDesk".
import { Database, Shield, Table2 } from 'lucide-react'
import { ACTIONS, AS_OF, floorAt } from '../config/config'
import { actionEconomics } from '../engine/proposals'
import { Card, MonoChip, PrimaryButton, SectionLabel } from '../components/ui'
import { num, pct0 } from '../lib'
import { useStore } from '../state/store'

export default function Welcome() {
  const { ds, go } = useStore()
  const floor = floorAt('pro', AS_OF)
  const below = ACTIONS.filter((a) => actionEconomics(ds, a.id, { asIf: AS_OF }).margin < floor).length
  const steps = [
    { icon: Database, title: '1. Connect usage and billing', sub: `${ds.name} demo data loaded: ${ds.accounts.length} accounts, ${num(ds.events.length)} daily usage events` },
    { icon: Shield, title: '2. Set a margin floor per plan', sub: `Default ${pct0(floor)} (Team ${pct0(floorAt('team', AS_OF))})` },
    { icon: Table2, title: '3. Review exchange rates below the floor', sub: `${below} action${below === 1 ? '' : 's'} below the floor today: inspect model costs and approve rate updates` },
  ]
  return (
    <main className="grid min-h-[calc(100vh-56px)] place-items-center px-4 py-12">
      <Card className="w-full max-w-[450px] p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <SectionLabel>CreditDesk</SectionLabel>
          <MonoChip>The central bank for your AI credits</MonoChip>
        </div>
        <h1 className="display mt-3 text-[28px] leading-[34px]">Run your credits like a currency.</h1>
        <ol className="mt-5 flex flex-col gap-2.5">
          {steps.map(({ icon: Icon, title, sub }) => (
            <li key={title} className="flex items-center gap-3 rounded-lg border border-line bg-subtle p-3">
              <span className="grid size-8 shrink-0 place-items-center rounded-full bg-brand-soft text-brand"><Icon size={14} /></span>
              <span><span className="block text-[13px] leading-[18px] font-semibold">{title}</span><span className="block text-[12px] leading-4 text-ink-2">{sub}</span></span>
            </li>
          ))}
        </ol>
        <div className="mt-6 grid"><PrimaryButton onClick={() => go('rates')}>Open the exchange-rate table</PrimaryButton></div>
        <p className="mt-3 text-center font-mono text-[11px] leading-4 text-ink-2">Illustrative prices · every number computed from usage · a human approves every change</p>
      </Card>
    </main>
  )
}
