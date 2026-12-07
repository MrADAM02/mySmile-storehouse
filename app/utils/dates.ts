import type { IsoDate, IsoDay } from '~/types'

export const DAY_MS = 86_400_000
export const HOUR_MS = 3_600_000

export function startOfDay(d: Date): Date {
  const r = new Date(d)
  r.setHours(0, 0, 0, 0)
  return r
}

export function addDays(d: Date, days: number): Date {
  const r = new Date(d)
  r.setDate(r.getDate() + days)
  return r
}

export function addHours(d: Date, hours: number): Date {
  return new Date(d.getTime() + hours * HOUR_MS)
}

export function addMonths(d: Date, months: number): Date {
  const r = new Date(d)
  r.setMonth(r.getMonth() + months)
  return r
}

/** Local calendar day as "yyyy-mm-dd". */
export function toIsoDay(d: Date): IsoDay {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

/** Parses "yyyy-mm-dd" as local midnight. */
export function parseIsoDay(day: IsoDay): Date {
  const [y = 1970, m = 1, d = 1] = day.split('-').map(Number)
  return new Date(y, m - 1, d)
}

/** Whole calendar days from `from` to `to` (negative when `to` is in the past). */
export function daysBetween(from: Date, to: Date): number {
  return Math.round((startOfDay(to).getTime() - startOfDay(from).getTime()) / DAY_MS)
}

/** "2026-10" month key (local time) for an ISO date-time. */
export function monthKey(iso: IsoDate | Date): string {
  const d = typeof iso === 'string' ? new Date(iso) : iso
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
}

export function isBefore(a: IsoDate, b: IsoDate | Date): boolean {
  return new Date(a).getTime() < (typeof b === 'string' ? new Date(b).getTime() : b.getTime())
}
