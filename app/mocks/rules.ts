/**
 * Server-side business rules shared by the mock services (what the .NET API will enforce).
 */
import type { BatchAllocation, Id, Item, StockMovement } from '~/types'
import type { DbState } from './db.store'
import { batchDtos, sumByItem } from './ledger'
import { ApiError } from '~/services/_client'

export interface AllocationLine {
  itemId: Id
  allocations: BatchAllocation[]
}

export function findItem(db: DbState, itemId: Id): Item {
  const item = db.items.find(i => i.id === itemId)
  if (!item) throw new ApiError(404, 'errors.notFound', { entity: 'item' })
  return item
}

function assertQty(n: number, allowZero = false): void {
  if (!Number.isInteger(n) || n < 0 || (!allowZero && n === 0)) throw new ApiError(400, 'errors.invalidQuantity')
}

/**
 * Validates issue allocations against current stock:
 * - quantities are positive integers
 * - batch-tracked items must name a batch of that item that has not expired
 * - totals per batch (and per non-batch item) never exceed what is on hand
 */
export function validateAllocations(db: DbState, lines: AllocationLine[], now: Date): void {
  const batches = new Map(batchDtos(db, now).map(b => [b.id, b]))
  const itemBalances = sumByItem(db.movements)
  const perBatch = new Map<Id, number>()
  const perItem = new Map<Id, number>()

  for (const line of lines) {
    const item = findItem(db, line.itemId)
    if (item.type !== 'consumable') throw new ApiError(400, 'errors.notConsumable')
    for (const a of line.allocations) {
      assertQty(a.quantity, true)
      if (a.quantity === 0) continue
      if (item.trackBatch) {
        if (!a.batchId) throw new ApiError(400, 'errors.batchRequired', { itemId: item.id })
        const batch = batches.get(a.batchId)
        if (!batch || batch.itemId !== item.id) throw new ApiError(400, 'errors.notFound', { entity: 'batch' })
        if (batch.expiryStatus === 'expired') throw new ApiError(409, 'errors.batchExpired', { itemId: item.id, batchId: batch.id })
        perBatch.set(batch.id, (perBatch.get(batch.id) ?? 0) + a.quantity)
        if ((perBatch.get(batch.id) ?? 0) > batch.onHand) throw new ApiError(409, 'errors.insufficientStock', { itemId: item.id })
      }
      else {
        if (a.batchId) throw new ApiError(400, 'errors.invalidQuantity')
        perItem.set(item.id, (perItem.get(item.id) ?? 0) + a.quantity)
        if ((perItem.get(item.id) ?? 0) > (itemBalances.get(item.id) ?? 0)) throw new ApiError(409, 'errors.insufficientStock', { itemId: item.id })
      }
    }
  }
}

/** Builds signed issue movements (one per allocation) with the batch cost snapshot. */
export function buildIssueMovements(
  db: DbState,
  lines: AllocationLine[],
  ctx: { userId: Id, dentistId: Id, referenceType: StockMovement['referenceType'], referenceId: Id, note?: string, createdAt: string, newId: () => string },
): StockMovement[] {
  const out: StockMovement[] = []
  for (const line of lines) {
    const item = findItem(db, line.itemId)
    for (const a of line.allocations) {
      if (a.quantity <= 0) continue
      const batch = a.batchId ? db.batches.find(b => b.id === a.batchId) : undefined
      out.push({
        id: ctx.newId(),
        itemId: item.id,
        batchId: a.batchId,
        type: 'issue',
        quantity: -a.quantity,
        unitCost: batch?.costPerUnit ?? item.unitCost,
        userId: ctx.userId,
        dentistId: ctx.dentistId,
        referenceType: ctx.referenceType,
        referenceId: ctx.referenceId,
        reasonCode: null,
        note: ctx.note ?? '',
        createdAt: ctx.createdAt,
      })
    }
  }
  return out
}

export function totalOf(allocations: BatchAllocation[]): number {
  return allocations.reduce((s, a) => s + Math.max(0, a.quantity), 0)
}

/** Next human-friendly document number, e.g. "PO-2026-0012". Increment the counter in the same write. */
export function nextDocNumber(db: DbState, counter: keyof DbState['counters'], prefix: string, now = new Date()): string {
  return `${prefix}-${now.getFullYear()}-${String(db.counters[counter] + 1).padStart(4, '0')}`
}
