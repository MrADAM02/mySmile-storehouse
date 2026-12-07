/**
 * Pure stock math over the movement ledger. Stock is NEVER stored — it is always Σ movements.
 */
import type {
  Batch,
  BatchAllocation,
  BatchDto,
  EquipmentCheckout,
  EquipmentUnit,
  EquipmentUnitDto,
  ExpiryStatus,
  Id,
  IsoDay,
  Item,
  ItemListDto,
  StockLevel,
  StockMovement,
} from '~/types'
import type { DbState } from './db.store'
import { daysBetween, parseIsoDay } from '~/utils/dates'

export function sumByItem(movements: readonly StockMovement[]): Map<Id, number> {
  const m = new Map<Id, number>()
  for (const mv of movements) m.set(mv.itemId, (m.get(mv.itemId) ?? 0) + mv.quantity)
  return m
}

export function sumByBatch(movements: readonly StockMovement[]): Map<Id, number> {
  const m = new Map<Id, number>()
  for (const mv of movements) {
    if (mv.batchId) m.set(mv.batchId, (m.get(mv.batchId) ?? 0) + mv.quantity)
  }
  return m
}

export function daysToExpiry(expiryDate: IsoDay | null, now: Date): number | null {
  return expiryDate ? daysBetween(now, parseIsoDay(expiryDate)) : null
}

export function expiryStatusOf(expiryDate: IsoDay | null, now: Date): ExpiryStatus {
  const days = daysToExpiry(expiryDate, now)
  if (days === null) return 'none'
  if (days < 0) return 'expired'
  if (days <= 30) return 'd30'
  if (days <= 60) return 'd60'
  if (days <= 90) return 'd90'
  return 'ok'
}

export function stockLevelOf(onHand: number, minStock: number): StockLevel {
  if (onHand <= 0) return 'out'
  if (onHand < minStock) return 'low'
  return 'ok'
}

export function toBatchDto(batch: Batch, onHand: number, now: Date): BatchDto {
  return {
    ...batch,
    onHand,
    expiryStatus: expiryStatusOf(batch.expiryDate, now),
    daysToExpiry: daysToExpiry(batch.expiryDate, now),
  }
}

/** All batches with their on-hand quantity (including empty ones). */
export function batchDtos(db: DbState, now: Date, itemId?: Id): BatchDto[] {
  const balances = sumByBatch(itemId ? db.movements.filter(m => m.itemId === itemId) : db.movements)
  return db.batches
    .filter(b => !itemId || b.itemId === itemId)
    .map(b => toBatchDto(b, balances.get(b.id) ?? 0, now))
}

/**
 * First-expiry-first-out allocation. Expired and empty batches are skipped.
 * Returns the suggested allocations and any shortfall (qty that could not be covered).
 */
export function allocateFefo(batches: readonly BatchDto[], quantity: number): { allocations: BatchAllocation[], shortfall: number } {
  const usable = batches
    .filter(b => b.onHand > 0 && b.expiryStatus !== 'expired')
    .sort((a, b) => {
      const ea = a.expiryDate ?? '9999-12-31'
      const eb = b.expiryDate ?? '9999-12-31'
      return ea === eb ? a.receivedDate.localeCompare(b.receivedDate) : ea.localeCompare(eb)
    })
  const allocations: BatchAllocation[] = []
  let remaining = quantity
  for (const b of usable) {
    if (remaining <= 0) break
    const take = Math.min(b.onHand, remaining)
    allocations.push({ batchId: b.id, quantity: take })
    remaining -= take
  }
  return { allocations, shortfall: Math.max(0, remaining) }
}

/** Usable (non-expired) stock of an item — what can actually be issued. */
export function issuableQty(item: Item, onHand: number, batches: readonly BatchDto[]): number {
  if (!item.trackBatch) return Math.max(0, onHand)
  return batches.filter(b => b.itemId === item.id && b.expiryStatus !== 'expired').reduce((s, b) => s + Math.max(0, b.onHand), 0)
}

export function toEquipmentUnitDto(unit: EquipmentUnit, checkouts: readonly EquipmentCheckout[], now: Date): EquipmentUnitDto {
  const open = unit.currentCheckoutId ? checkouts.find(c => c.id === unit.currentCheckoutId) : undefined
  const dueAt = open && !open.returnedAt ? open.dueAt : null
  return { ...unit, dueAt, isOverdue: !!dueAt && new Date(dueAt).getTime() < now.getTime() }
}

/** Items with stock figures computed from the ledger. */
export function itemDtos(db: DbState, now: Date): ItemListDto[] {
  const itemBalances = sumByItem(db.movements)
  const batches = batchDtos(db, now)
  const batchesByItem = new Map<Id, BatchDto[]>()
  for (const b of batches) {
    const list = batchesByItem.get(b.itemId)
    if (list) list.push(b)
    else batchesByItem.set(b.itemId, [b])
  }

  return db.items.map((item) => {
    if (item.type === 'equipment') {
      const units = db.equipmentUnits.filter(u => u.itemId === item.id && u.status !== 'lost')
      const available = units.filter(u => u.status === 'available').length
      return {
        ...item,
        onHand: units.length,
        stockLevel: stockLevelOf(available, item.minStock),
        stockValue: units.length * item.unitCost,
        nearestExpiry: null,
        equipment: { total: units.length, available },
      }
    }
    const onHand = itemBalances.get(item.id) ?? 0
    const itemBatches = (batchesByItem.get(item.id) ?? []).filter(b => b.onHand > 0)
    const stockValue = item.trackBatch
      ? itemBatches.reduce((s, b) => s + b.onHand * b.costPerUnit, 0)
      : onHand * item.unitCost
    const nearestExpiry = itemBatches
      .map(b => b.expiryDate)
      .filter((d): d is IsoDay => !!d)
      .sort()[0] ?? null
    return {
      ...item,
      onHand,
      stockLevel: stockLevelOf(onHand, item.minStock),
      stockValue: round2(stockValue),
      nearestExpiry,
    }
  })
}

/** Total value of consumable stock on hand (equipment assets excluded). */
export function totalStockValue(items: readonly ItemListDto[]): number {
  return round2(items.filter(i => i.type === 'consumable').reduce((s, i) => s + i.stockValue, 0))
}

export function round2(n: number): number {
  return Math.round(n * 100) / 100
}
