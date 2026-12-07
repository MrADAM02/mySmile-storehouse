import type {
  Batch,
  GoodsReceipt,
  Id,
  PurchaseOrder,
  PurchaseOrderDto,
  PurchaseOrderInput,
  PurchaseOrderLine,
  PurchaseOrderQuery,
  PurchaseOrderStatus,
  ReceiveCommand,
  StockMovement,
} from '~/types'
import { PO_APPROVAL_THRESHOLD, VAT_RATE } from '~/utils/constants'
import { toIsoDay } from '~/utils/dates'
import { round2 } from '~/mocks/ledger'
import { findItem, nextDocNumber } from '~/mocks/rules'
import type { DbState } from '~/mocks/db.store'
import { ApiError, matchesSearch, newId, notFound, nowIso, readDb, requireRole, simulate, writeDb } from './_client'

export function toPurchaseOrderDto(po: PurchaseOrder): PurchaseOrderDto {
  const subtotal = round2(po.lines.reduce((s, l) => s + l.quantity * l.unitCost, 0))
  const vat = round2(subtotal * VAT_RATE)
  const ordered = po.lines.reduce((s, l) => s + l.quantity, 0)
  const received = po.lines.reduce((s, l) => s + Math.min(l.receivedQty, l.quantity), 0)
  return {
    ...po,
    subtotal,
    vat,
    total: round2(subtotal + vat),
    requiresApproval: subtotal > PO_APPROVAL_THRESHOLD,
    receivedPercent: ordered ? Math.round((received / ordered) * 100) : 0,
  }
}

/** Statuses in which goods can be received. */
const RECEIVABLE: PurchaseOrderStatus[] = ['approved', 'sent', 'partially_received']
/** Statuses the storekeeper may still cancel (nothing received yet). */
const CANCELLABLE: PurchaseOrderStatus[] = ['draft', 'pending_approval', 'approved', 'sent', 'rejected']
/** Statuses in which the order can still be edited. */
const EDITABLE: PurchaseOrderStatus[] = ['draft', 'rejected']

function findPo(db: DbState, id: Id): PurchaseOrder {
  const po = db.purchaseOrders.find(p => p.id === id)
  if (!po) throw notFound('purchaseOrder')
  return po
}

function assertStatus(po: PurchaseOrder, allowed: PurchaseOrderStatus[]): void {
  if (!allowed.includes(po.status)) throw new ApiError(409, 'errors.invalidState')
}

/** Validates an order body: supplier, ≥1 line, consumables only, one line per item, sane qty/cost. */
function validateInput(db: DbState, input: PurchaseOrderInput): PurchaseOrderInput {
  if (!db.suppliers.some(s => s.id === input.supplierId)) throw new ApiError(400, 'errors.supplierRequired', { field: 'supplierId' })
  if (input.lines.length === 0) throw new ApiError(400, 'errors.emptyOrder')
  const seen = new Set<Id>()
  for (const l of input.lines) {
    const item = findItem(db, l.itemId)
    if (item.type !== 'consumable') throw new ApiError(400, 'errors.notConsumable')
    if (seen.has(item.id)) throw new ApiError(400, 'errors.duplicateItem')
    seen.add(item.id)
    if (!Number.isInteger(l.quantity) || l.quantity <= 0) throw new ApiError(400, 'errors.invalidQuantity')
    if (!(l.unitCost > 0)) throw new ApiError(400, 'errors.invalidCost')
  }
  if (input.expectedDate && input.expectedDate < toIsoDay(new Date())) throw new ApiError(400, 'errors.expectedInPast', { field: 'expectedDate' })
  return {
    supplierId: input.supplierId,
    expectedDate: input.expectedDate || null,
    notes: input.notes.trim(),
    lines: input.lines.map(l => ({ itemId: l.itemId, quantity: l.quantity, unitCost: round2(l.unitCost) })),
  }
}

/** Applies `mutate` to the stored order and returns the fresh DTO. */
function updatePo(id: Id, mutate: (po: PurchaseOrder, db: DbState) => void): PurchaseOrderDto {
  writeDb(d => mutate(d.purchaseOrders.find(p => p.id === id)!, d))
  return toPurchaseOrderDto(findPo(readDb(), id))
}

export const purchasingService = {
  /** GET /api/purchase-orders?status=&supplierId=&search= — newest first. */
  getPurchaseOrders(query: PurchaseOrderQuery = {}): Promise<PurchaseOrderDto[]> {
    return simulate(() => {
      requireRole('owner', 'storekeeper')
      const db = readDb()
      const statuses = query.status ? (Array.isArray(query.status) ? query.status : [query.status]) : null
      return db.purchaseOrders
        .filter(p => !statuses || statuses.includes(p.status))
        .filter(p => !query.supplierId || p.supplierId === query.supplierId)
        .filter((p) => {
          if (!query.search) return true
          const s = db.suppliers.find(x => x.id === p.supplierId)
          return matchesSearch(query.search, p.number, s?.nameAr, s?.nameEn)
        })
        .map(toPurchaseOrderDto)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    })
  },

  /** GET /api/purchase-orders/{id} */
  getPurchaseOrderById(id: Id): Promise<PurchaseOrderDto> {
    return simulate(() => {
      requireRole('owner', 'storekeeper')
      return toPurchaseOrderDto(findPo(readDb(), id))
    })
  },

  /** GET /api/purchase-orders/{id}/receipts — oldest first. */
  getGoodsReceipts(purchaseOrderId: Id): Promise<GoodsReceipt[]> {
    return simulate(() => {
      requireRole('owner', 'storekeeper')
      return readDb().goodsReceipts
        .filter(g => g.purchaseOrderId === purchaseOrderId)
        .sort((a, b) => a.receivedAt.localeCompare(b.receivedAt))
    })
  },

  /** POST /api/purchase-orders — created as a draft. */
  createPurchaseOrder(input: PurchaseOrderInput): Promise<PurchaseOrderDto> {
    return simulate(() => {
      const user = requireRole('storekeeper')
      const db = readDb()
      const clean = validateInput(db, input)
      const now = new Date()
      const po: PurchaseOrder = {
        id: newId(),
        number: nextDocNumber(db, 'purchaseOrder', 'PO', now),
        supplierId: clean.supplierId,
        status: 'draft',
        lines: clean.lines.map(l => ({ id: newId(), ...l, receivedQty: 0 })),
        createdBy: user.id,
        createdAt: now.toISOString(),
        submittedAt: null,
        approvedBy: null,
        approvedAt: null,
        rejectionReason: null,
        expectedDate: clean.expectedDate,
        notes: clean.notes,
      }
      writeDb((d) => {
        d.purchaseOrders.push(po)
        d.counters.purchaseOrder++
      })
      return toPurchaseOrderDto(po)
    })
  },

  /** PUT /api/purchase-orders/{id} — drafts, and rejected orders (editing a rejected order reopens it as a draft). */
  updatePurchaseOrder(id: Id, input: PurchaseOrderInput): Promise<PurchaseOrderDto> {
    return simulate(() => {
      requireRole('storekeeper')
      const db = readDb()
      assertStatus(findPo(db, id), EDITABLE)
      const clean = validateInput(db, input)
      return updatePo(id, (po) => {
        const previous = new Map(po.lines.map(l => [l.itemId, l.id]))
        po.supplierId = clean.supplierId
        po.expectedDate = clean.expectedDate
        po.notes = clean.notes
        po.lines = clean.lines.map<PurchaseOrderLine>(l => ({ id: previous.get(l.itemId) ?? newId(), ...l, receivedQty: 0 }))
        po.status = 'draft'
        po.rejectionReason = null
        po.submittedAt = null
      })
    })
  },

  /** POST /api/purchase-orders/{id}/submit — above the threshold it waits for the owner; otherwise it is approved at once. */
  submitPurchaseOrder(id: Id): Promise<PurchaseOrderDto> {
    return simulate(() => {
      requireRole('storekeeper')
      const po = findPo(readDb(), id)
      assertStatus(po, ['draft'])
      const needsApproval = toPurchaseOrderDto(po).requiresApproval
      const now = nowIso()
      return updatePo(id, (p) => {
        p.submittedAt = now
        p.status = needsApproval ? 'pending_approval' : 'approved'
        // Auto-approved under the threshold: approvedAt set, approvedBy left empty (no person approved it).
        p.approvedAt = needsApproval ? null : now
        p.approvedBy = null
      })
    })
  },

  /** POST /api/purchase-orders/{id}/approve — owner only. */
  approvePurchaseOrder(id: Id): Promise<PurchaseOrderDto> {
    return simulate(() => {
      const user = requireRole('owner')
      assertStatus(findPo(readDb(), id), ['pending_approval'])
      return updatePo(id, (p) => {
        p.status = 'approved'
        p.approvedBy = user.id
        p.approvedAt = nowIso()
      })
    })
  },

  /** POST /api/purchase-orders/{id}/reject — owner only; the storekeeper can edit and resubmit. */
  rejectPurchaseOrder(id: Id, reason: string): Promise<PurchaseOrderDto> {
    return simulate(() => {
      const user = requireRole('owner')
      assertStatus(findPo(readDb(), id), ['pending_approval'])
      if (!reason.trim()) throw new ApiError(400, 'errors.reasonRequired')
      return updatePo(id, (p) => {
        p.status = 'rejected'
        p.rejectionReason = reason.trim()
        p.approvedBy = user.id
        p.approvedAt = nowIso()
      })
    })
  },

  /** POST /api/purchase-orders/{id}/send — the approved order went to the supplier. */
  markSent(id: Id): Promise<PurchaseOrderDto> {
    return simulate(() => {
      requireRole('storekeeper')
      assertStatus(findPo(readDb(), id), ['approved'])
      return updatePo(id, (p) => {
        p.status = 'sent'
      })
    })
  },

  /** POST /api/purchase-orders/{id}/cancel — only while nothing has been received. */
  cancelPurchaseOrder(id: Id): Promise<PurchaseOrderDto> {
    return simulate(() => {
      requireRole('storekeeper')
      const po = findPo(readDb(), id)
      if (po.lines.some(l => l.receivedQty > 0)) throw new ApiError(409, 'errors.cannotCancelReceived')
      assertStatus(po, CANCELLABLE)
      return updatePo(id, (p) => {
        p.status = 'cancelled'
      })
    })
  },

  /**
   * POST /api/purchase-orders/{id}/receipts — receive all or part of an order.
   * Creates a goods receipt, a batch per batch-tracked line (lot + expiry) and receive movements.
   */
  receivePurchaseOrder(id: Id, cmd: ReceiveCommand): Promise<GoodsReceipt> {
    return simulate(() => {
      const user = requireRole('storekeeper')
      const db = readDb()
      const po = findPo(db, id)
      assertStatus(po, RECEIVABLE)
      const today = toIsoDay(new Date())

      const lines = cmd.lines.filter(l => l.quantity !== 0)
      if (lines.length === 0) throw new ApiError(400, 'errors.nothingToReceive')
      const seen = new Set<Id>()
      for (const l of lines) {
        const line = po.lines.find(x => x.id === l.poLineId)
        if (!line || seen.has(line.id)) throw new ApiError(400, 'errors.invalidState')
        seen.add(line.id)
        const item = findItem(db, line.itemId)
        if (!Number.isInteger(l.quantity) || l.quantity < 0) throw new ApiError(400, 'errors.invalidQuantity')
        if (l.quantity > line.quantity - line.receivedQty) throw new ApiError(400, 'errors.overReceive', { poLineId: line.id })
        if (item.trackBatch && !l.lotNumber?.trim()) throw new ApiError(400, 'errors.lotRequired', { poLineId: line.id })
        if (item.trackExpiry && !l.expiryDate) throw new ApiError(400, 'errors.expiryRequired', { poLineId: line.id })
        if (l.expiryDate && l.expiryDate <= today) throw new ApiError(400, 'errors.expiryInPast', { poLineId: line.id })
      }

      const now = new Date()
      const receipt: GoodsReceipt = {
        id: newId(),
        number: nextDocNumber(db, 'goodsReceipt', 'GRN', now),
        purchaseOrderId: po.id,
        receivedBy: user.id,
        receivedAt: now.toISOString(),
        note: cmd.note.trim(),
        lines: [],
      }
      const batches: Batch[] = []
      const movements: StockMovement[] = []
      for (const l of lines) {
        const line = po.lines.find(x => x.id === l.poLineId)!
        const item = findItem(db, line.itemId)
        let batch: Batch | null = null
        if (item.trackBatch) {
          batch = {
            id: newId(),
            itemId: item.id,
            lotNumber: l.lotNumber!.trim().toUpperCase(),
            expiryDate: item.trackExpiry ? l.expiryDate! : null,
            receivedDate: receipt.receivedAt,
            costPerUnit: line.unitCost,
            goodsReceiptId: receipt.id,
          }
          batches.push(batch)
        }
        movements.push({
          id: newId(),
          itemId: item.id,
          batchId: batch?.id ?? null,
          type: 'receive',
          quantity: l.quantity,
          unitCost: line.unitCost,
          userId: user.id,
          dentistId: null,
          referenceType: 'goods_receipt',
          referenceId: receipt.id,
          reasonCode: null,
          note: po.number,
          createdAt: receipt.receivedAt,
        })
        receipt.lines.push({
          poLineId: line.id,
          itemId: item.id,
          quantity: l.quantity,
          batchId: batch?.id ?? null,
          lotNumber: batch?.lotNumber ?? null,
          expiryDate: batch?.expiryDate ?? null,
        })
      }

      writeDb((d) => {
        d.batches.push(...batches)
        d.movements.push(...movements)
        d.goodsReceipts.push(receipt)
        d.counters.goodsReceipt++
        const p = d.purchaseOrders.find(x => x.id === id)!
        for (const l of lines) p.lines.find(x => x.id === l.poLineId)!.receivedQty += l.quantity
        p.status = p.lines.every(x => x.receivedQty >= x.quantity) ? 'received' : 'partially_received'
      })
      return receipt
    })
  },
}
