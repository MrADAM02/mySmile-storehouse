import type { AdjustmentReason, BatchDto, BatchQuery, CreateAdjustmentCommand, Id, MovementLogPage, MovementLogQuery, MovementQuery, MovementType, StockMovement } from '~/types'
import { batchDtos, sumByItem } from '~/mocks/ledger'
import { findItem } from '~/mocks/rules'
import { toMovementDtos } from '~/mocks/reporting'
import { round2 } from '~/mocks/ledger'
import { ApiError, newId, notFound, nowIso, readDb, requireRole, simulate, writeDb } from './_client'

/** Adjustment reason → movement type. */
function movementTypeFor(reason: AdjustmentReason): MovementType {
  if (reason === 'expired') return 'expired'
  if (reason === 'damaged') return 'damaged'
  return 'adjustment'
}

/** Reasons that can only reduce stock. */
const OUTBOUND_ONLY: AdjustmentReason[] = ['expired', 'damaged', 'lost']

/** Ledger rows matching the query, newest first. */
function queryMovements(movements: readonly StockMovement[], query: MovementQuery): StockMovement[] {
  const from = query.from ? new Date(query.from).getTime() : -Infinity
  const to = query.to ? new Date(query.to).getTime() : Infinity
  return movements
    .filter((m) => {
      const t = new Date(m.createdAt).getTime()
      return t >= from && t <= to
        && (!query.dentistId || m.dentistId === query.dentistId)
        && (!query.itemId || m.itemId === query.itemId)
        && (!query.userId || m.userId === query.userId)
        && (!query.referenceId || m.referenceId === query.referenceId)
        && (!query.types?.length || query.types.includes(m.type))
    })
    .reverse()
}

export const stockService = {
  /** GET /api/stock/movements?from=&to=&dentistId=&itemId=&types=&userId= — newest first. */
  getMovements(query: MovementQuery = {}): Promise<StockMovement[]> {
    return simulate(() => {
      requireRole('owner', 'storekeeper')
      return queryMovements(readDb().movements, query)
    })
  },

  /**
   * GET /api/stock/movements/log?…&page=&pageSize= — the audit trail: enriched rows, newest first,
   * with in/out totals over every match. Without pageSize every match is returned (CSV export).
   */
  getMovementLog(query: MovementLogQuery = {}): Promise<MovementLogPage> {
    return simulate(() => {
      requireRole('owner', 'storekeeper')
      const db = readDb()
      const rows = queryMovements(db.movements, query)
      const totals = { unitsIn: 0, unitsOut: 0, valueIn: 0, valueOut: 0 }
      for (const m of rows) {
        if (m.quantity > 0) {
          totals.unitsIn += m.quantity
          totals.valueIn += m.quantity * m.unitCost
        }
        else {
          totals.unitsOut -= m.quantity
          totals.valueOut -= m.quantity * m.unitCost
        }
      }
      totals.valueIn = round2(totals.valueIn)
      totals.valueOut = round2(totals.valueOut)
      const pageSize = query.pageSize && query.pageSize > 0 ? query.pageSize : Math.max(1, rows.length)
      const pages = Math.max(1, Math.ceil(rows.length / pageSize))
      const page = Math.min(Math.max(1, query.page ?? 1), pages)
      const slice = rows.slice((page - 1) * pageSize, page * pageSize)
      return { items: toMovementDtos(db, slice), total: rows.length, page, pageSize, totals }
    })
  },

  /** GET /api/stock/batches?expiryStatus=&withStock= — lots across all items, soonest expiry first. */
  getBatches(query: BatchQuery = {}): Promise<BatchDto[]> {
    return simulate(() => {
      requireRole('owner', 'storekeeper')
      return batchDtos(readDb(), new Date())
        .filter(b => (!query.withStock || b.onHand > 0) && (!query.expiryStatus?.length || query.expiryStatus.includes(b.expiryStatus)))
        .sort((a, b) => (a.expiryDate ?? '9999').localeCompare(b.expiryDate ?? '9999'))
    })
  },

  /** POST /api/stock/adjustments — count corrections, found/lost, damaged, expired. Never edits a stock number. */
  createAdjustment(cmd: CreateAdjustmentCommand): Promise<StockMovement[]> {
    return simulate(() => {
      const user = requireRole('storekeeper')
      const db = readDb()
      const item = findItem(db, cmd.itemId)
      if (item.type !== 'consumable') throw new ApiError(400, 'errors.notConsumable')
      if (!Number.isInteger(cmd.quantity) || cmd.quantity === 0) throw new ApiError(400, 'errors.invalidQuantity')
      if (OUTBOUND_ONLY.includes(cmd.reasonCode) && cmd.quantity > 0) throw new ApiError(400, 'errors.reasonOutboundOnly')
      if (cmd.reasonCode === 'found' && cmd.quantity < 0) throw new ApiError(400, 'errors.reasonInboundOnly')
      if (cmd.reasonCode === 'other' && !cmd.note.trim()) throw new ApiError(400, 'errors.noteRequired')

      let unitCost = item.unitCost
      if (item.trackBatch) {
        if (!cmd.batchId) throw new ApiError(400, 'errors.batchRequired')
        const batch = batchDtos(db, new Date(), item.id).find(b => b.id === cmd.batchId)
        if (!batch) throw notFound('batch')
        if (batch.onHand + cmd.quantity < 0) throw new ApiError(409, 'errors.insufficientStock')
        unitCost = batch.costPerUnit
      }
      else {
        if (cmd.batchId) throw new ApiError(400, 'errors.invalidQuantity')
        const onHand = sumByItem(db.movements.filter(m => m.itemId === item.id)).get(item.id) ?? 0
        if (onHand + cmd.quantity < 0) throw new ApiError(409, 'errors.insufficientStock')
      }

      const movement: StockMovement = {
        id: newId(),
        itemId: item.id,
        batchId: cmd.batchId,
        type: movementTypeFor(cmd.reasonCode),
        quantity: cmd.quantity,
        unitCost,
        userId: user.id,
        dentistId: null,
        referenceType: 'adjustment',
        referenceId: newId(),
        reasonCode: cmd.reasonCode,
        note: cmd.note.trim(),
        createdAt: nowIso(),
      }
      writeDb(d => d.movements.push(movement))
      return [movement]
    })
  },

  /** POST /api/stock/batches/{id}/write-off — removes everything left in a lot (expired or damaged). */
  writeOffBatch(batchId: Id, reason: Extract<AdjustmentReason, 'expired' | 'damaged'>, note: string): Promise<StockMovement> {
    return simulate(() => {
      const user = requireRole('storekeeper')
      const db = readDb()
      const batch = batchDtos(db, new Date()).find(b => b.id === batchId)
      if (!batch) throw notFound('batch')
      if (batch.onHand <= 0) throw new ApiError(409, 'errors.nothingToWriteOff')
      const movement: StockMovement = {
        id: newId(),
        itemId: batch.itemId,
        batchId: batch.id,
        type: movementTypeFor(reason),
        quantity: -batch.onHand,
        unitCost: batch.costPerUnit,
        userId: user.id,
        dentistId: null,
        referenceType: 'adjustment',
        referenceId: newId(),
        reasonCode: reason,
        note: note.trim(),
        createdAt: nowIso(),
      }
      writeDb(d => d.movements.push(movement))
      return movement
    })
  },
}
