import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { mergeOverrides, type Overrides } from '../config/config'
import { draftly } from '../data/generate'
import type { ActionId, Dataset } from '../domain/types'
import type { AccountChange } from '../engine/margin'

/** Hash routes: #/welcome (default), #/rates, #/radar, #/rollout, #/scenarios, #/preview */
export type Screen = 'welcome' | 'rates' | 'radar' | 'rollout' | 'scenarios' | 'preview'
const SCREENS: Screen[] = ['welcome', 'rates', 'radar', 'rollout', 'scenarios', 'preview']
const fromHash = (): Screen => SCREENS.find((s) => location.hash.startsWith(`#/${s}`)) ?? 'welcome'

/** A human-approved decision. `snapshot` keeps the numbers it was decided on (history is preserved). */
export interface Decision { id: string; what: string; who: string; at: string; overrides?: Overrides; accounts?: Record<number, AccountChange>; snapshot?: Record<string, number | string> }
export interface Activity { text: string; at: string; tone?: 'alert' | 'ai' | 'human' }

/** Decisions and activity survive a refresh (this browser only). */
const KEY = 'creditdesk:v1'
function load(): { decisions: Decision[]; activity: Activity[] } {
  try {
    const x = JSON.parse(localStorage.getItem(KEY) ?? '')
    if (Array.isArray(x.decisions) && Array.isArray(x.activity)) return x
  } catch { /* nothing saved, or storage is blocked */ }
  return { decisions: [], activity: [] }
}

interface Store {
  /** Guided demo: current step, or null when it is closed. */
  tour: number | null
  setTour: (i: number | null) => void
  startTour: () => void
  /** Changes on reset and tour start, so screens begin from their default state. */
  run: number
  reset: () => void
  ds: Dataset
  screen: Screen
  go: (s: Screen) => void
  /** Approved, human-signed decisions. Each one's overrides become the "approved" config layer. */
  decisions: Decision[]
  approve: (d: Omit<Decision, 'at'>) => void
  approved: Overrides
  /** Account changes (plan moves, caps) from approved decisions. */
  approvedAccounts: Record<number, AccountChange>
  activity: Activity[]
  /** Action to open on the Exchange rates screen (set by links from other screens). */
  focus: ActionId | null
  openAction: (a: ActionId) => void
  log: (text: string, tone?: Activity['tone']) => void
}

const Ctx = createContext<Store | null>(null)
const nowLabel = () => new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })

export function StoreProvider({ children }: { children: ReactNode }) {
  const ds = useMemo(() => draftly(), [])
  const [saved] = useState(load)
  const [tour, setTour] = useState<number | null>(null)
  const [run, setRun] = useState(0)
  const [screen, setScreen] = useState<Screen>(fromHash)
  const [decisions, setDecisions] = useState<Decision[]>(saved.decisions)
  const [activity, setActivity] = useState<Activity[]>(saved.activity)
  const [focus, setFocus] = useState<ActionId | null>(null)
  useEffect(() => {
    const on = () => setScreen(fromHash())
    window.addEventListener('hashchange', on)
    return () => window.removeEventListener('hashchange', on)
  }, [])
  useEffect(() => {
    try { localStorage.setItem(KEY, JSON.stringify({ decisions, activity })) } catch { /* storage blocked: stay in memory */ }
  }, [decisions, activity])
  const approved = useMemo(() => mergeOverrides(...decisions.map((d) => d.overrides)), [decisions])
  const approvedAccounts = useMemo(() => Object.assign({}, ...decisions.map((d) => d.accounts ?? {})) as Record<number, AccountChange>, [decisions])
  const log = (text: string, tone?: Activity['tone']) => setActivity((xs) => [...xs, { text, tone, at: nowLabel() }])
  const value: Store = {
    ds, screen, decisions, approved, approvedAccounts, activity, log, focus, tour, setTour, run,
    startTour: () => { setFocus(null); setRun((r) => r + 1); setTour(0) },
    reset: () => { setDecisions([]); setActivity([]); setFocus(null); setTour(null); setRun((r) => r + 1); location.hash = '#/welcome'; setScreen('welcome') },
    go: (s) => { location.hash = `#/${s}`; setScreen(s); window.scrollTo(0, 0) },
    openAction: (a) => { setFocus(a); location.hash = '#/rates'; setScreen('rates'); window.scrollTo(0, 0) },
    approve: (d) => {
      setDecisions((xs) => [...xs.filter((x) => x.id !== d.id), { ...d, at: nowLabel() }])
      log(`${d.who} approved: ${d.what}`, 'human')
    },
  }
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export function useStore() {
  const s = useContext(Ctx)
  if (!s) throw new Error('useStore outside StoreProvider')
  return s
}
