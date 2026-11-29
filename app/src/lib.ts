import { clsx, type ClassValue } from 'clsx'
import { twMerge } from 'tailwind-merge'

export const cn = (...c: ClassValue[]) => twMerge(clsx(c))

/** $1,234 · usd(0.025, 3) → $0.025 */
export const usd = (n: number, dp = 0) =>
  new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: dp, minimumFractionDigits: dp }).format(n)
export const inr = (n: number) => new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(n)
/** Share → "61%" (pct0) or "61.3%" (pct1). Unbounded losses show as "< −999%". */
export const pct0 = (x: number) => (x === -Infinity || x < -9.99 ? '< −999%' : `${Math.round(x * 100)}%`.replace('-', '−'))
export const pct1 = (x: number) => (x === -Infinity || x < -9.99 ? '< −999%' : `${(x * 100).toFixed(1)}%`.replace('-', '−'))
export const num = (n: number) => Math.round(n).toLocaleString('en-US')

export const fmtDate = (iso: string) =>
  new Date(iso + 'T00:00:00Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' })
