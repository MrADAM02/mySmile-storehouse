/** UUID string. */
export type Id = string
/** ISO 8601 date-time, e.g. "2026-12-07T09:30:00.000Z". */
export type IsoDate = string
/** Calendar day, e.g. "2027-03-31" (used for expiry dates). */
export type IsoDay = string
/** Amount in SAR (2-decimal precision). */
export type Money = number

export interface Localized {
  nameAr: string
  nameEn: string
}

export interface DateRange {
  from: IsoDate
  to: IsoDate
}

/** Error body shape the .NET API will return (ProblemDetails-like). `code` is an i18n key. */
export interface ApiErrorBody {
  status: number
  code: string
  details?: Record<string, unknown>
}

/** One page of a list endpoint (`?page=&pageSize=`). */
export interface Paged<T> {
  items: T[]
  total: number
  /** 1-based. */
  page: number
  pageSize: number
}
