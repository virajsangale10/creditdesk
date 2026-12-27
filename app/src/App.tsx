import { Tour } from './components/Tour'
import { AwaitingDesign, TopNav } from './components/ui'
import { useStore, type Screen } from './state/store'
import ExchangeRates from './screens/ExchangeRates'
import MarginRadar from './screens/MarginRadar'
import RolloutDesk from './screens/RolloutDesk'
import ScenarioCompare from './screens/ScenarioCompare'
import Welcome from './screens/Welcome'
import CustomerPreview from './screens/CustomerPreview'

const NAMES: Record<Screen, string> = {
  welcome: 'Welcome',
  rates: 'Exchange-rate table',
  radar: 'Margin radar',
  rollout: 'Rollout desk',
  scenarios: 'Scenario compare',
  preview: 'Customer cost preview',
}

export default function App() {
  const { screen, run } = useStore()
  return <><Screens key={run} screen={screen} /><Footer /><Tour /></>
}

const Footer = () => (
  <footer className="mx-auto flex max-w-[960px] flex-wrap items-center gap-x-6 gap-y-2 px-4 pb-10 text-[13px] leading-[18px] text-ink-2 sm:px-6">
    <a href="https://virajsangale10.github.io/feedback/?p=creditdesk" target="_blank" rel="noreferrer" className="font-semibold text-brand hover:underline">Work on pricing or billing? Tell me what is wrong or missing</a>
    <span>A portfolio project by Viraj Sangale, code written with Claude Code. Made-up data. No pricing team has tested it yet.</span>
  </footer>
)

function Screens({ screen }: { screen: Screen }) {
  if (screen === 'welcome') return <><TopNav /><Welcome /></>
  if (screen === 'rates') return <><TopNav /><ExchangeRates /></>
  if (screen === 'radar') return <><TopNav /><MarginRadar /></>
  if (screen === 'rollout') return <><TopNav /><RolloutDesk /></>
  if (screen === 'scenarios') return <><TopNav /><ScenarioCompare /></>
  if (screen === 'preview') return <><TopNav /><CustomerPreview /></>
  return (
    <>
      <TopNav />
      <main className="mx-auto max-w-[1280px] px-6 pt-8 pb-16">
        <AwaitingDesign name={NAMES[screen]} />
      </main>
    </>
  )
}
