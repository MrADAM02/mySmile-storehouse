import type {
  GoodsReceipt,
  Id,
  PurchaseOrder,
  PurchaseOrderDto,
  PurchaseOrderInput,
  PurchaseOrderQuery,
  ReceiveCommand,
} from '~/types'
import { PO_APPROVAL_THRESHOLD, VAT_RATE } from '~/utils/constants'
import { round2 } from '~/mocks/ledger'
import { matchesSearch, notFound, notImplemented, readDb, requireRole, simulate } from './_client'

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
      const po = readDb().purchaseOrders.find(p => p.id === id)
      if (!po) throw notFound('purchaseOrder')
      return toPurchaseOrderDto(po)
    })
  },

  /** GET /api/purchase-orders/{id}/receipts */
  getGoodsReceipts(purchaseOrderId: Id): Promise<GoodsReceipt[]> {
    return simulate(() => {
      requireRole('owner', 'storekeeper')
      return readDb().goodsReceipts.filter(g => g.purchaseOrderId === purchaseOrderId)
    })
  },

  /** POST /api/purchase-orders — Phase 4. */
  async createPurchaseOrder(_input: PurchaseOrderInput): Promise<PurchaseOrderDto> {
    return notImplemented()
  },
  /** PUT /api/purchase-orders/{id} — Phase 4. */
  async updatePurchaseOrder(_id: Id, _input: PurchaseOrderInput): Promise<PurchaseOrderDto> {
    return notImplemented()
  },
  /** POST /api/purchase-orders/{id}/submit — Phase 4. */
  async submitPurchaseOrder(_id: Id): Promise<PurchaseOrderDto> {
    return notImplemented()
  },
  /** POST /api/purchase-orders/{id}/approve — Phase 4. */
  async approvePurchaseOrder(_id: Id): Promise<PurchaseOrderDto> {
    return notImplemented()
  },
  /** POST /api/purchase-orders/{id}/reject — Phase 4. */
  async rejectPurchaseOrder(_id: Id, _reason: string): Promise<PurchaseOrderDto> {
    return notImplemented()
  },
  /** POST /api/purchase-orders/{id}/send — Phase 4. */
  async markSent(_id: Id): Promise<PurchaseOrderDto> {
    return notImplemented()
  },
  /** POST /api/purchase-orders/{id}/cancel — Phase 4. */
  async cancelPurchaseOrder(_id: Id): Promise<PurchaseOrderDto> {
    return notImplemented()
  },
  /** POST /api/purchase-orders/{id}/receipts — Phase 4. */
  async receivePurchaseOrder(_id: Id, _cmd: ReceiveCommand): Promise<GoodsReceipt> {
    return notImplemented()
  },
}
