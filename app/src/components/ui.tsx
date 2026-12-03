import type { ReactNode } from 'react'
import { Landmark } from 'lucide-react'
import { cn } from '../lib'
import { useStore, type Screen } from '../state/store'

export const MonoChip = ({ children, className }: { children: ReactNode; className?: string }) => (
  <span className={cn('inline-flex items-center rounded-[6px] bg-chip px-2 py-0.5 font-mono text-[11px] leading-4 font-medium whitespace-nowrap text-ink-2', className)}>{children}</span>
)

export type Tone = 'green' | 'amber' | 'grey' | 'brand' | 'red' | 'blue'
const TONES: Record<Tone, [string, string, string]> = {
  green: ['bg-ok-bg', 'bg-ok', 'text-ok-ink'],
  amber: ['bg-amber-bg', 'bg-amber', 'text-amber-ink'],
  grey: ['bg-chip', 'bg-ink-3', 'text-ink-2'],
  brand: ['bg-brand-soft', 'bg-brand', 'text-brand'],
  red: ['bg-red-50', 'bg-red-600', 'text-red-800'],
  blue: ['bg-info-bg', 'bg-info-ink', 'text-info-ink'],
}
export const DotChip = ({ tone, children }: { tone: Tone; children: ReactNode }) => (
  <span className={cn('inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[13px] leading-[18px] font-medium whitespace-nowrap', TONES[tone][0], TONES[tone][2])}>
    <span className={cn('size-2 rounded-full', TONES[tone][1])} /> {children}
  </span>
)

export const Card = ({ className, children }: { className?: string; children: ReactNode }) => (
  <div className={cn('rounded-xl border border-line bg-white', className)}>{children}</div>
)

export const OutlineButton = ({ onClick, children, disabled, title }: { onClick?: () => void; children: ReactNode; disabled?: boolean; title?: string }) => (
  <button title={title} disabled={disabled} onClick={onClick} className="rounded-lg border border-line bg-white px-[11px] py-[5px] text-[13px] leading-[18px] font-medium whitespace-nowrap text-ink hover:bg-subtle disabled:cursor-not-allowed disabled:opacity-50">
    {children}
  </button>
)
export const PrimaryButton = ({ onClick, children, disabled, title, tourId }: { tourId?: string; onClick?: () => void; children: ReactNode; disabled?: boolean; title?: string }) => (
  <button data-tour={tourId} title={title} disabled={disabled} onClick={onClick} className="rounded-lg bg-brand px-3 py-[6px] text-[13px] leading-[18px] font-medium whitespace-nowrap text-white hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40">
    {children}
  </button>
)

const NAV: [Screen, string][] = [
  ['rates', 'Exchange rates'],
  ['radar', 'Margin radar'],
  ['rollout', 'Rollout desk'],
  ['preview', 'Customer preview'],
]

/** Top app shell (sibling of Upstream's): logo, tabs, mono context chip. */
export function TopNav({ chip = 'DRAFTLY · SYNTHETIC · ILLUSTRATIVE PRICES' }: { chip?: string }) {
  const { screen, go, startTour } = useStore()
  const active = screen === 'scenarios' ? 'rollout' : screen
  return (
    <header className="sticky top-0 z-20 border-b border-line bg-white">
      <div className="mx-auto flex max-w-[1280px] flex-wrap items-center justify-between gap-x-4 px-4 py-2 md:h-14 md:flex-nowrap md:px-6 md:py-0">
        <div className="contents md:flex md:min-w-0 md:items-center md:gap-6">
          <button onClick={() => go('welcome')} className="flex h-10 shrink-0 items-center gap-2 md:h-auto">
            <span className="grid size-6 place-items-center rounded-lg bg-brand text-white"><Landmark size={13} /></span>
            <span className="text-[13px] leading-[18px] font-semibold">CreditDesk</span>
          </button>
          <nav className="order-last -mx-4 flex w-[calc(100%+2rem)] items-center gap-1 overflow-x-auto px-4 pt-1 md:order-none md:mx-0 md:w-auto md:px-0 md:pt-0">
            {NAV.map(([s, label]) => (
              <button key={s} onClick={() => go(s)} className={cn('rounded-lg px-3 pt-2.5 pb-2 text-[13px] leading-[18px] font-medium whitespace-nowrap', active === s ? 'bg-chip text-ink' : 'text-ink-2 hover:text-ink')}>
                {label}
              </button>
            ))}
          </nav>
        </div>
        <div className="flex shrink-0 items-center gap-3">
          {chip && <MonoChip className="hidden xl:inline-flex">{chip}</MonoChip>}
          {screen !== 'welcome' && <OutlineButton onClick={startTour}><span className="sm:hidden" aria-label="Show me around">?</span><span className="hidden sm:inline">Show me around</span></OutlineButton>}
        </div>
      </div>
    </header>
  )
}

export const PageHeader = ({ title, sub }: { title: ReactNode; sub: ReactNode }) => (
  <div className="flex flex-col gap-1.5">
    <h1 className="display text-[28px] leading-[34px]">{title}</h1>
    <p className="text-[13px] leading-[19px] text-ink-2">{sub}</p>
  </div>
)

export const StatTile = ({ value, label, warn, className }: { value: ReactNode; label: ReactNode; warn?: boolean; className?: string }) => (
  <div className={cn('rounded-xl px-4 py-3', warn ? 'bg-amber-bg text-amber-text' : 'bg-subtle', className)}>
    <div className="figure">{value}</div>
    <div className={cn('text-[13px] leading-[18px]', warn ? 'text-amber-ink' : 'text-ink-2')}>{label}</div>
  </div>
)

/**
 * Margin meter: 3px track, "before" and "after" dots, a coloured delta segment and a dashed floor line.
 * Values are shares (0.41 = 41%); the track runs from `min` to `max`.
 */
export function Meter({ before, after, floor, min = 0, max = 1, floorLabel, beforeLabel, afterLabel }: { before: number; after?: number; floor: number; min?: number; max?: number; floorLabel: string; beforeLabel?: string; afterLabel?: string }) {
  const x = (v: number) => `${Math.min(100, Math.max(0, ((v - min) / (max - min)) * 100))}%`
  const a = after ?? before
  const lo = Math.min(before, a), hi = Math.max(before, a)
  const up = a >= before
  return (
    <div className={cn('relative pt-5', beforeLabel || afterLabel ? 'h-14' : 'h-10')} aria-label={`Margin ${Math.round(before * 100)}%${after !== undefined ? ` to ${Math.round(a * 100)}%` : ''}, floor ${Math.round(floor * 100)}%`}>
      <div className="relative h-[3px] rounded-full bg-track">
        <div className={cn('absolute h-[3px] rounded-full', up ? 'bg-brand' : 'bg-red-600')} style={{ left: x(lo), width: `calc(${x(hi)} - ${x(lo)})` }} />
        <div className="absolute -top-[5px] size-[13px] -translate-x-1/2 rounded-full border-2 border-white bg-ink-3" style={{ left: x(before) }} />
        {after !== undefined && <div className={cn('absolute -top-[5px] size-[13px] -translate-x-1/2 rounded-full border-2 border-white', a >= floor ? 'bg-brand' : 'bg-red-600')} style={{ left: x(a) }} />}
        {beforeLabel && <span className="absolute top-3 -translate-x-1/2 font-mono text-[11px] leading-4 whitespace-nowrap text-ink-3" style={{ left: x(before) }}>{beforeLabel}</span>}
        {afterLabel && after !== undefined && <span className={cn('absolute top-3 -translate-x-1/2 font-mono text-[11px] leading-4 whitespace-nowrap', a >= floor ? 'text-brand' : 'text-red-800')} style={{ left: x(a) }}>{afterLabel}</span>}
      </div>
      <div className="absolute top-0 bottom-0 border-l border-dashed border-ink-2" style={{ left: x(floor) }}>
        <span className="absolute -top-0.5 left-1 font-mono text-[11px] leading-4 whitespace-nowrap text-ink-2">{floorLabel}</span>
      </div>
    </div>
  )
}

/** Shown until a screen's Figma frame is shared. */
export const AwaitingDesign = ({ name }: { name: string }) => (
  <Card className="p-6">
    <p className="display text-[22px] leading-[28px]">{name}</p>
    <p className="mt-1 text-[13px] leading-[19px] text-ink-2">Engine, data and tests are ready. This screen is built once its Figma frame is shared.</p>
  </Card>
)

/** Small status pill (11px): Healthy · Near floor · Below floor · Approved. */
export const Pill = ({ tone, children, dot = true }: { tone: Tone; children: ReactNode; dot?: boolean }) => (
  <span className={cn('inline-flex items-center gap-1 rounded-full px-2 py-1 text-[11px] leading-[14px] font-semibold tracking-[0.3px] whitespace-nowrap', TONES[tone][0], TONES[tone][2])}>
    {dot && <span className={cn('size-1.5 rounded-full', TONES[tone][1])} />}
    {children}
  </span>
)

/** Segmented control (plan tiers, rollout options). */
export function Segmented<T extends string | number>({ value, options, onChange, label, tourId }: { value: T; options: { value: T; label: string }[]; onChange: (v: T) => void; label: string; tourId?: string }) {
  return (
    <div role="tablist" aria-label={label} className="inline-flex flex-wrap items-center gap-1 rounded-md border border-line bg-subtle p-1">
      {options.map((o) => (
        <button key={String(o.value)} data-tour={tourId && `${tourId}-${o.value}`} role="tab" aria-selected={o.value === value} onClick={() => onChange(o.value)}
          className={cn('rounded px-3 py-1 text-[12px] leading-4 font-semibold tracking-[0.2px] whitespace-nowrap', o.value === value ? 'border border-line bg-white text-brand' : 'border border-transparent text-ink-2 hover:text-ink')}>
          {o.label}
        </button>
      ))}
    </div>
  )
}

/** Contextual bar for detail pages: back + mono chip on the left, actions on the right. */
export const ContextBar = ({ left, right }: { left: ReactNode; right: ReactNode }) => (
  <div className="z-10 md:sticky md:top-14 border-b border-line bg-white">
    <div className="mx-auto flex max-w-[1280px] flex-wrap items-center justify-between gap-3 px-6 py-3">
      <div className="flex min-w-0 flex-wrap items-center gap-3">{left}</div>
      <div className="flex items-center gap-3">{right}</div>
    </div>
  </div>
)

/** A disabled primary action shows why in a tooltip (UX principle 4). */
export const GatedButton = ({ ok, reason, onClick, children, tourId }: { ok: boolean; reason: string; tourId?: string; onClick: () => void; children: ReactNode }) => (
  <span className="group relative inline-flex">
    <PrimaryButton tourId={tourId} disabled={!ok} onClick={onClick} title={ok ? undefined : reason}>{children}</PrimaryButton>
    {!ok && <span role="tooltip" className="pointer-events-none absolute top-full right-0 z-30 mt-2 hidden rounded bg-ink px-2 py-1 text-[11px] leading-[14px] font-semibold whitespace-nowrap text-white group-hover:block">{reason}</span>}
  </span>
)

export const SectionLabel = ({ children }: { children: ReactNode }) => (
  <p className="text-[12px] leading-4 font-semibold tracking-[0.6px] text-brand uppercase">{children}</p>
)
