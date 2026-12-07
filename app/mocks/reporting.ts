/**
 * Read-side helpers for the owner reports and the audit log (Phase 5).
 * Pure functions over the DB snapshot — the .NET API will do the same in SQL.
 */
import type { DateRange, Id, MovementDto, StockMovement } from '~/types'
import type { DbState } from './db.store'
import { startOfDay } from '~/utils/dates'

/** Adds lot numbers and document numbers (REQ-…, GRN-…) to ledger rows. */
export function toMovementDtos(db: DbState, movements: readonly StockMovement[]): MovementDto[] {
  const lots = new Map(db.batches.map(b => [b.id, b.lotNumber]))
  const requests = new Map(db.issueRequests.map(r => [r.id, r.number]))
  const receipts = new Map(db.goodsReceipts.map(g => [g.id, g]))
  return movements.map((m) => {
    let referenceNumber: string | null = null
    let purchaseOrderId: Id | null = null
    if (m.referenceId && m.referenceType === 'issue_request') referenceNumber = requests.get(m.referenceId) ?? null
    if (m.referenceId && m.referenceType === 'goods_receipt') {
      const grn = receipts.get(m.referenceId)
      referenceNumber = grn?.number ?? null
      purchaseOrderId = grn?.purchaseOrderId ?? null
    }
    return { ...m, lotNumber: m.batchId ? lots.get(m.batchId) ?? null : null, referenceNumber, purchaseOrderId }
  })
}

const FRIDAY = 5

/** Clinic working days (Saturday–Thursday) touched by the range, at least 1. */
export function workingDaysIn(range: DateRange): number {
  const end = new Date(range.to).getTime()
  let days = 0
  for (let d = startOfDay(new Date(range.from)); d.getTime() <= end; d.setDate(d.getDate() + 1)) {
    if (d.getDay() !== FRIDAY) days++
  }
  return Math.max(1, days)
}

export function mean(values: readonly number[]): number {
  return values.length ? values.reduce((s, v) => s + v, 0) / values.length : 0
}

export function median(values: readonly number[]): number {
  if (!values.length) return 0
  const sorted = [...values].sort((a, b) => a - b)
  const mid = Math.floor(sorted.length / 2)
  return sorted.length % 2 ? sorted[mid]! : (sorted[mid - 1]! + sorted[mid]!) / 2
}

/** Population standard deviation (the dentists are the whole population, not a sample). */
export function standardDeviation(values: readonly number[]): number {
  if (values.length < 2) return 0
  const m = mean(values)
  return Math.sqrt(values.reduce((s, v) => s + (v - m) ** 2, 0) / values.length)
}

export function inRange(iso: string, range: DateRange): boolean {
  const t = new Date(iso).getTime()
  return t >= new Date(range.from).getTime() && t <= new Date(range.to).getTime()
}
