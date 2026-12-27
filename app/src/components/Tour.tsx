// Guided demo: a spotlight moves through every screen; each step says what to look at.
// Steps with a `do` label click the real control for the visitor, so the demo uses the app's own code paths.
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { cn } from '../lib'
import { useStore, type Screen } from '../state/store'
import { OutlineButton, PrimaryButton } from './ui'

type Side = 'right' | 'left' | 'top' | 'bottom'
interface Step { screen: Screen; target: string; title: string; text: string; side: Side; do?: { label: string; click: string[] } }

// Copy stays free of results: every number the visitor sees comes from the screen behind it.
export const STEPS: Step[] = [
  { screen: 'rates', target: 'row-research_report', side: 'bottom', title: 'This action is below its floor', text: 'The red row is a research report. The model behind it got pricier and now uses more tokens, but the credit price never changed. So its margin fell below the floor, the lowest margin the company accepts.' },
  { screen: 'rates', target: 'options', side: 'left', title: 'A price rise is not the only fix', text: 'You can raise the price, send short questions to a cheaper model, or do both. Each option shows its margin, quality and price change. The recommended one has the smallest price rise that still reaches the floor.', do: { label: 'Pick recommended', click: ['opt-rec'] } },
  { screen: 'rates', target: 'approve', side: 'bottom', title: 'A person approves', text: 'Approve stays locked until someone picks an option. The new rate starts on a future date, so nothing live changes today.', do: { label: 'Approve it', click: ['approve'] } },
  { screen: 'radar', target: 'subsidy', side: 'bottom', title: 'Who loses you money, and who pays for it', text: 'Red accounts cost more to serve than they pay. Green accounts have high margins and cover the loss.' },
  { screen: 'radar', target: 'hero', side: 'top', title: 'When no fix is safe', text: 'For most loss-making accounts, a cheaper model for agent drafts stops the loss with the same bill. Not here. Every option shocks this customer or keeps losing money, so nothing is suggested. The next step is a conversation.' },
  { screen: 'rollout', target: 'shock', side: 'bottom', title: 'Before it ships: who gets hurt?', text: 'This is a new Pro plan. The tile counts customers with a single bill jump of more than 20%.' },
  { screen: 'rollout', target: 'rollout-options', side: 'bottom', title: 'Same price, gentler rollout', text: 'Keep the old price for 3 months, then limit how much each bill can rise. Watch the bill-shock count above.', do: { label: 'Use 3 months + 15% cap', click: ['gf-3', 'cap-0.15'] } },
  { screen: 'rollout', target: 'trust', side: 'top', title: 'A made-up score for a real question', text: 'How well would customers take this? It scores notice, share of customers shocked, size of the first rise, and how clear the message is. I chose the weights, and no customer has tested them. Below the threshold, someone must sign their name to ship.' },
  { screen: 'rollout', target: 'ship', side: 'bottom', title: 'Ship it', text: 'In this demo, shipping records the decision. It does not change a billing tool or send any messages.', do: { label: 'Ship change', click: ['ship'] } },
  { screen: 'preview', target: 'popover', side: 'right', title: 'The customer sees the cost first', text: 'Before a costly action runs, the customer sees the credits, the price and what is left. If you approved the new research rate, it shows here.' },
  { screen: 'preview', target: 'forecast', side: 'left', title: 'No surprise at month end', text: 'A forecast, background agents counted separately, and budget alerts. That is the whole loop: spot it, fix it, roll it out gently, show the cost.' },
]

const find = (id: string) => document.querySelector<HTMLElement>(`[data-tour="${id}"]`)
const usable = (id: string) => { const el = find(id); return !!el && !el.matches(':disabled') && !el.closest('[aria-disabled="true"]') && el.getAttribute('aria-selected') !== 'true' && el.getAttribute('aria-checked') !== 'true' }
interface Box { left: number; top: number; width: number; height: number }

export function Tour() {
  const { tour, setTour, go, screen } = useStore()
  const step = tour === null ? null : STEPS[tour]
  const [box, setBox] = useState<Box | null>(null)
  const [pos, setPos] = useState({ left: 12, top: 12 })
  const tip = useRef<HTMLDivElement>(null)
  const next = useRef<HTMLSpanElement>(null)
  const wait = useRef(0) // the short pause after a demo action; any other move cancels it
  const end = () => setTour(null)

  useEffect(() => () => clearTimeout(wait.current), [tour])

  useEffect(() => { if (step && screen !== step.screen) go(step.screen) }, [tour]) // eslint-disable-line

  // Follow the target on a short timer (animation frames pause in background tabs): screens load, charts resize and the page scrolls.
  useEffect(() => {
    setBox(null)
    if (!step) return
    let scrolled = false, last = ''
    const t0 = performance.now()
    const tick = () => {
      const el = find(step.target)
      if (el) {
        if (!scrolled) {
          scrolled = true
          const r = el.getBoundingClientRect()
          const room = innerWidth < 640 ? innerHeight * 0.5 : innerHeight
          // Sticky bars sit in view already; anything else is brought below them.
          if (!el.closest('.sticky')) window.scrollTo(0, Math.max(0, scrollY + r.top - Math.max(130, (room - r.height) / 2)))
        }
        const r = el.getBoundingClientRect(), pad = 6
        const top = Math.max(4, r.top - pad), left = Math.max(4, r.left - pad)
        const b = { left, top, width: Math.min(innerWidth - 4, r.right + pad) - left, height: Math.max(0, Math.min(innerHeight - 4, r.bottom + pad) - top) }
        const key = Object.values(b).map(Math.round).join()
        if (key !== last) { last = key; setBox(b) }
      } else if (performance.now() - t0 > 2500) { setTour(tour! + 1 < STEPS.length ? tour! + 1 : null); return }
    }
    const timer = setInterval(tick, 60)
    return () => clearInterval(timer)
  }, [tour, screen]) // eslint-disable-line

  useLayoutEffect(() => {
    if (!box || !step || !tip.current) return
    const W = tip.current.offsetWidth, H = tip.current.offsetHeight, g = 14
    const right = box.left + box.width, bottom = box.top + box.height
    const spots: Record<Side, [number, number]> = { right: [right + g, box.top], left: [box.left - W - g, box.top], bottom: [box.left + box.width / 2 - W / 2, bottom + g], top: [box.left + box.width / 2 - W / 2, box.top - H - g] }
    const clampX = (x: number) => Math.max(12, Math.min(x, innerWidth - W - 12)), clampY = (y: number) => Math.max(12, Math.min(y, innerHeight - H - 12))
    const fits = (s: Side) => { const x = clampX(spots[s][0]), y = clampY(spots[s][1]); return x >= right || x + W <= box.left || y >= bottom || y + H <= box.top }
    const s = [step.side, 'bottom', 'top', 'left', 'right'].find((x) => fits(x as Side)) as Side | undefined
    // No free side (target fills a small screen): dock the card at the bottom.
    setPos(s ? { left: clampX(spots[s][0]), top: clampY(spots[s][1]) } : { left: clampX(innerWidth - W - 12), top: innerHeight - H - 12 })
  }, [box, tour])

  useEffect(() => { if (box) next.current?.querySelector('button')?.focus({ preventScroll: true }) }, [tour, !box]) // eslint-disable-line
  useEffect(() => {
    if (tour === null) return
    const on = (e: KeyboardEvent) => { if (e.key === 'Escape') end() }
    window.addEventListener('keydown', on)
    return () => window.removeEventListener('keydown', on)
  }, [tour]) // eslint-disable-line

  if (tour === null || !step || !box) return null
  const pending = step.do?.click.some(usable)
  const lastStep = tour === STEPS.length - 1
  const forward = () => {
    if (pending) {
      for (const id of step.do!.click) if (usable(id)) find(id)!.click()
      wait.current = window.setTimeout(() => setTour(tour + 1), 900) // long enough to see the result
    } else setTour(lastStep ? null : tour + 1)
  }
  return (
    <>
      <div className="fixed inset-0 z-[69]" onClick={end} aria-hidden />
      <div className="pointer-events-none fixed z-[70] rounded-xl transition-all duration-200" style={{ ...box, boxShadow: '0 0 0 9999px rgb(12 20 18 / .55), 0 0 0 2px #fff, 0 0 0 5px rgb(0 92 85 / .6)' }} />
      <div ref={tip} role="dialog" aria-label={step.title} style={pos} className="floating fixed z-[71] w-[320px] max-w-[calc(100vw-24px)] bg-white p-4">
        <p className="text-[11px] font-semibold tracking-[0.6px] text-brand uppercase">Step {tour + 1} of {STEPS.length}</p>
        <h4 className="mt-1 text-[15px] leading-5 font-semibold">{step.title}</h4>
        <p className="mt-1 text-[13px] leading-[19px] text-ink-2">{step.text}</p>
        <div className="mt-3 flex gap-1" aria-hidden>{STEPS.map((_, i) => <i key={i} className={cn('h-1.5 rounded-full', i === tour ? 'w-4 bg-brand' : 'w-1.5 bg-line')} />)}</div>
        <div className="mt-3 flex items-center gap-2">
          <button onClick={end} className="mr-auto text-[13px] font-medium text-ink-2 hover:text-ink">Skip</button>
          {tour > 0 && <OutlineButton onClick={() => setTour(tour - 1)}>Back</OutlineButton>}
          <span ref={next}><PrimaryButton key={tour} onClick={forward}>{pending ? step.do!.label : lastStep ? 'Got it' : 'Next'}</PrimaryButton></span>
        </div>
      </div>
    </>
  )
}
