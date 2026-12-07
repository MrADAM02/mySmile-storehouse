import type { DateRange, IsoDay } from '~/types'
import { parseIsoDay, toIsoDay } from './dates'

/** Report periods. Calendar months start on the 1st; "custom" uses explicit days. */
export type RangePreset = 'today' | '7d' | 'month' | 'lastMonth' | '3m' | 'all' | 'custom'

export const RANGE_PRESETS: readonly RangePreset[] = ['today', '7d', 'month', 'lastMonth', '3m', 'all', 'custom']

export function isRangePreset(v: unknown): v is RangePreset {
  return typeof v === 'string' && (RANGE_PRESETS as readonly string[]).includes(v)
}

const endOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate(), 23, 59, 59, 999)

/** Resolves a preset (or custom days) to an ISO range ending now (or at the end of the last day). */
export function rangeOf(preset: RangePreset, custom: { from?: IsoDay, to?: IsoDay } = {}, now = new Date()): DateRange {
  const y = now.getFullYear()
  const m = now.getMonth()
  const iso = (from: Date, to: Date = now): DateRange => ({ from: from.toISOString(), to: to.toISOString() })
  switch (preset) {
    case 'today': return iso(new Date(y, m, now.getDate()))
    case '7d': return iso(new Date(y, m, now.getDate() - 6))
    case 'month': return iso(new Date(y, m, 1))
    case 'lastMonth': return iso(new Date(y, m - 1, 1), new Date(y, m, 1, 0, 0, 0, -1))
    case '3m': return iso(new Date(y, m - 2, 1))
    case 'all': return iso(new Date(2000, 0, 1))
    case 'custom': {
      const from = custom.from ? parseIsoDay(custom.from) : new Date(y, m, 1)
      const to = custom.to ? endOfDay(parseIsoDay(custom.to)) : now
      return from <= to ? iso(from, to) : iso(to, from)
    }
  }
}

/** Days for the custom inputs when switching to "custom" from a preset. */
export function daysOf(range: DateRange): { from: IsoDay, to: IsoDay } {
  return { from: toIsoDay(new Date(range.from)), to: toIsoDay(new Date(range.to)) }
}
