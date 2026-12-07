import type { AdjustmentReason, CreateAdjustmentCommand, Id, MovementQuery, StockMovement } from '~/types'
import { notImplemented, readDb, requireRole, simulate } from './_client'

export const stockService = {
  /** GET /api/stock/movements?from=&to=&dentistId=&itemId=&types=&userId= — newest first. */
  getMovements(query: MovementQuery = {}): Promise<StockMovement[]> {
    return simulate(() => {
      requireRole('owner', 'storekeeper')
      const from = query.from ? new Date(query.from).getTime() : -Infinity
      const to = query.to ? new Date(query.to).getTime() : Infinity
      return readDb().movements
        .filter((m) => {
          const t = new Date(m.createdAt).getTime()
          return t >= from && t <= to
            && (!query.dentistId || m.dentistId === query.dentistId)
            && (!query.itemId || m.itemId === query.itemId)
            && (!query.userId || m.userId === query.userId)
            && (!query.types?.length || query.types.includes(m.type))
        })
        .reverse()
    })
  },

  /** POST /api/stock/adjustments — Phase 2. */
  async createAdjustment(_cmd: CreateAdjustmentCommand): Promise<StockMovement[]> {
    return notImplemented()
  },

  /** POST /api/stock/batches/{id}/write-off — Phase 2. */
  async writeOffBatch(_batchId: Id, _reason: AdjustmentReason, _note: string): Promise<StockMovement> {
    return notImplemented()
  },
}
