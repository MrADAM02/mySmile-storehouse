import type { IsoDate, IsoDay, Unit } from '~/types'
import { CURRENCY } from '~/utils/constants'
import { parseIsoDay } from '~/utils/dates'

/**
 * Locale-aware number / currency / date formatting via Intl.
 * Arabic uses the Gregorian calendar and Western digits by default (`ar-SA-u-ca-gregory-nu-latn`);
 * the digit system is a user setting.
 */
export function useFormat() {
  const { locale, t } = useI18n()
  const settings = useSettingsStore()

  const tag = computed(() =>
    locale.value === 'ar' ? `ar-SA-u-ca-gregory-nu-${settings.numerals}` : 'en-GB-u-nu-latn')

  const toDate = (v: IsoDate | Date) => (typeof v === 'string' ? new Date(v) : v)

  return {
    tag,
    number: (n: number, maximumFractionDigits = 0) =>
      new Intl.NumberFormat(tag.value, { maximumFractionDigits }).format(n),
    money: (n: number) =>
      new Intl.NumberFormat(tag.value, { style: 'currency', currency: CURRENCY, minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(n),
    moneyCompact: (n: number) =>
      new Intl.NumberFormat(tag.value, { style: 'currency', currency: CURRENCY, notation: 'compact', maximumFractionDigits: 1 }).format(n),
    /** "42 syringes" — count-aware unit label (English plural; Arabic uses the unit noun as is). */
    qty: (n: number, unit: Unit | undefined, maximumFractionDigits = 0) =>
      t(`unitCount.${unit ?? 'piece'}`, { n: new Intl.NumberFormat(tag.value, { maximumFractionDigits }).format(n) }, Math.abs(n) === 1 ? 1 : 2),
    percent: (ratio: number) =>
      new Intl.NumberFormat(tag.value, { style: 'percent', maximumFractionDigits: 0 }).format(ratio),
    date: (v: IsoDate | Date, style: 'short' | 'medium' | 'long' = 'medium') =>
      new Intl.DateTimeFormat(tag.value, { dateStyle: style }).format(toDate(v)),
    day: (d: IsoDay, style: 'short' | 'medium' | 'long' = 'medium') =>
      new Intl.DateTimeFormat(tag.value, { dateStyle: style }).format(parseIsoDay(d)),
    dateTime: (v: IsoDate | Date) =>
      new Intl.DateTimeFormat(tag.value, { dateStyle: 'medium', timeStyle: 'short' }).format(toDate(v)),
    time: (v: IsoDate | Date) =>
      new Intl.DateTimeFormat(tag.value, { timeStyle: 'short' }).format(toDate(v)),
    /** "in 3 hours", "2 days ago" … */
    relative: (v: IsoDate | Date, now: Date = new Date()) => {
      const diffMs = toDate(v).getTime() - now.getTime()
      const rtf = new Intl.RelativeTimeFormat(tag.value, { numeric: 'auto' })
      const abs = Math.abs(diffMs)
      if (abs < 3_600_000) return rtf.format(Math.round(diffMs / 60_000), 'minute')
      if (abs < 86_400_000) return rtf.format(Math.round(diffMs / 3_600_000), 'hour')
      return rtf.format(Math.round(diffMs / 86_400_000), 'day')
    },
  }
}
