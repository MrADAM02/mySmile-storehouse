/**
 * Consumption math over the ledger: what dentists actually used = issues − returns,
 * valued at each movement's cost snapshot. Shared by the dentist (Phase 3) and owner (Phase 5) reports.
 */
import type { CategoryConsumptionRow, DateRange, Id, MonthlyPoint, StockMovement, TopItemRow } from '~/types'
import type { DbState } from './db.store'
import { monthKey } from '~/utils/dates'
import { round2 } from './ledger'

/** Issue and return movements inside the range (optionally for one dentist). */
export function consumptionMovements(db: DbState, range: DateRange, dentistId?: Id): StockMovement[] {
  const from = new Date(range.from).getTime()
  const to = new Date(range.to).getTime()
  return db.movements.filter((m) => {
    if (m.type !== 'issue' && m.type !== 'return') return false
    if (!m.dentistId || (dentistId && m.dentistId !== dentistId)) return false
    const t = new Date(m.createdAt).getTime()
    return t >= from && t <= to
  })
}

/** Units consumed by a movement: an issue (−5) consumes 5, a return (+2) gives 2 back. */
export const consumedQty = (m: StockMovement): number => -m.quantity
export const consumedCost = (m: StockMovement): number => -m.quantity * m.unitCost

/** Every month touched by the range, oldest first, zero-filled. */
export function monthsIn(range: DateRange): string[] {
  const months: string[] = []
  const d = new Date(range.from)
  d.setDate(1)
  d.setHours(0, 0, 0, 0)
  const end = monthKey(range.to)
  while (monthKey(d) <= end) {
    months.push(monthKey(d))
    d.setMonth(d.getMonth() + 1)
  }
  return months
}

export function byMonth(movements: readonly StockMovement[], range: DateRange): MonthlyPoint[] {
  const totals = new Map(monthsIn(range).map(m => [m, 0]))
  for (const m of movements) {
    const key = monthKey(m.createdAt)
    if (totals.has(key)) totals.set(key, totals.get(key)! + consumedCost(m))
  }
  return [...totals].map(([month, cost]) => ({ month, cost: round2(cost) }))
}

export function byItem(movements: readonly StockMovement[]): TopItemRow[] {
  const rows = new Map<Id, TopItemRow>()
  for (const m of movements) {
    const row = rows.get(m.itemId) ?? { itemId: m.itemId, quantity: 0, cost: 0 }
    row.quantity += consumedQty(m)
    row.cost += consumedCost(m)
    rows.set(m.itemId, row)
  }
  return [...rows.values()]
    .map(r => ({ ...r, cost: round2(r.cost) }))
    .filter(r => r.quantity > 0)
    .sort((a, b) => b.cost - a.cost)
}

export function byCategory(db: DbState, movements: readonly StockMovement[]): CategoryConsumptionRow[] {
  const categoryOf = new Map(db.items.map(i => [i.id, i.categoryId]))
  const rows = new Map<Id, CategoryConsumptionRow>()
  for (const m of movements) {
    const categoryId = categoryOf.get(m.itemId)
    if (!categoryId) continue
    const row = rows.get(categoryId) ?? { categoryId, quantity: 0, cost: 0 }
    row.quantity += consumedQty(m)
    row.cost += consumedCost(m)
    rows.set(categoryId, row)
  }
  return [...rows.values()]
    .map(r => ({ ...r, cost: round2(r.cost) }))
    .filter(r => r.cost > 0)
    .sort((a, b) => b.cost - a.cost)
}

export function totalCost(movements: readonly StockMovement[]): number {
  return round2(movements.reduce((s, m) => s + consumedCost(m), 0))
}
