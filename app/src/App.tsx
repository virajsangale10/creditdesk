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
  return <><Screens key={run} screen={screen} /><Tour /></>
}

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
