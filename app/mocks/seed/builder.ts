import type {
  Batch,
  BatchAllocation,
  GoodsReceipt,
  Id,
  IsoDay,
  IssueRequest,
  IssueRequestLine,
  Item,
  MovementType,
  PurchaseOrder,
  ReferenceType,
  StockMovement,
  AdjustmentReason,
} from '~/types'
import type { DbState } from '../db.store'
import { emptyDb } from '../db.store'
import { addDays, addMonths, startOfDay, toIsoDay } from '~/utils/dates'
import type { Rng } from './rng'
import type { SeedCatalog } from './catalog'
import type { SeedUsers } from './users'
import type { SupplierKey } from './suppliers'
import type { Supplier } from '~/types'

const LOT_LETTERS = ['A', 'B', 'C', 'D', 'K', 'M', 'R', 'T'] as const

/**
 * Mutable helper used while generating the seed. Keeps running balances so the
 * simulated history never issues more than is on the shelf.
 */
export class SeedBuilder {
  readonly db: DbState = emptyDb()
  readonly itemBal = new Map<Id, number>()
  readonly batchBal = new Map<Id, number>()
  readonly today: Date

  constructor(
    readonly rng: Rng,
    readonly now: Date,
    readonly users: SeedUsers,
    readonly catalog: SeedCatalog,
    readonly suppliers: Record<SupplierKey, Supplier>,
  ) {
    this.today = startOfDay(now)
  }

  /** Date at `dayOffset` days from today, `hours` (fractional) after midnight. */
  at(dayOffset: number, hours: number): Date {
    const d = addDays(this.today, dayOffset)
    d.setTime(d.getTime() + hours * 3_600_000)
    return d
  }

  isPast(d: Date): boolean {
    return d.getTime() < this.now.getTime()
  }

  item(sku: string): Item {
    const it = this.catalog.itemBySku.get(sku)
    if (!it) throw new Error(`Unknown SKU ${sku}`)
    return it
  }

  lotNumber(item: Item): string {
    if (item.sku.startsWith('IMPL')) return `IL${this.rng.digits(7)}`
    return `${this.rng.pick(LOT_LETTERS)}${this.rng.digits(6)}`
  }

  addBatch(item: Item, opts: { receivedAt: Date, expiry: IsoDay | null, cost: number, goodsReceiptId?: Id | null, lot?: string }): Batch {
    const batch: Batch = {
      id: this.rng.uuid(),
      itemId: item.id,
      lotNumber: opts.lot ?? this.lotNumber(item),
      expiryDate: opts.expiry,
      receivedDate: opts.receivedAt.toISOString(),
      costPerUnit: Math.round(opts.cost * 100) / 100,
      goodsReceiptId: opts.goodsReceiptId ?? null,
    }
    this.db.batches.push(batch)
    return batch
  }

  /** Default expiry for a newly received batch, based on the item's shelf life. */
  defaultExpiry(item: Item, receivedAt: Date): IsoDay | null {
    if (!item.trackExpiry) return null
    const [minM, maxM] = this.catalog.defBySku.get(item.sku)?.shelf ?? [18, 30]
    return toIsoDay(addMonths(receivedAt, this.rng.int(minM, maxM)))
  }

  move(m: {
    item: Item
    batchId?: Id | null
    type: MovementType
    quantity: number
    unitCost: number
    at: Date
    userId?: Id
    dentistId?: Id | null
    refType?: ReferenceType | null
    refId?: Id | null
    reason?: AdjustmentReason | null
    note?: string
  }): StockMovement {
    const mv: StockMovement = {
      id: this.rng.uuid(),
      itemId: m.item.id,
      batchId: m.batchId ?? null,
      type: m.type,
      quantity: m.quantity,
      unitCost: Math.round(m.unitCost * 100) / 100,
      userId: m.userId ?? this.users.storekeeper.id,
      dentistId: m.dentistId ?? null,
      referenceType: m.refType ?? null,
      referenceId: m.refId ?? null,
      reasonCode: m.reason ?? null,
      note: m.note ?? '',
      createdAt: m.at.toISOString(),
    }
    this.db.movements.push(mv)
    this.itemBal.set(mv.itemId, (this.itemBal.get(mv.itemId) ?? 0) + mv.quantity)
    if (mv.batchId) this.batchBal.set(mv.batchId, (this.batchBal.get(mv.batchId) ?? 0) + mv.quantity)
    return mv
  }

  /** Receive stock (creates a batch for batch-tracked items). */
  receive(item: Item, qty: number, at: Date, opts: {
    cost?: number
    expiry?: IsoDay | null
    refType: ReferenceType
    refId?: Id | null
    goodsReceiptId?: Id | null
    note?: string
  }): { batch: Batch | null } {
    const cost = opts.cost ?? item.unitCost * this.rng.float(0.96, 1.04)
    let batch: Batch | null = null
    if (item.trackBatch) {
      batch = this.addBatch(item, {
        receivedAt: at,
        expiry: opts.expiry !== undefined ? opts.expiry : this.defaultExpiry(item, at),
        cost,
        goodsReceiptId: opts.goodsReceiptId ?? null,
      })
    }
    this.move({
      item,
      batchId: batch?.id,
      type: 'receive',
      quantity: qty,
      unitCost: batch?.costPerUnit ?? item.unitCost,
      at,
      refType: opts.refType,
      refId: opts.refId ?? null,
      note: opts.note,
    })
    return { batch }
  }

  /** FEFO allocation against running balances, ignoring batches expired at `at`. */
  allocate(item: Item, qty: number, at: Date): BatchAllocation[] {
    if (!item.trackBatch) {
      const available = Math.max(0, this.itemBal.get(item.id) ?? 0)
      const take = Math.min(available, qty)
      return take > 0 ? [{ batchId: null, quantity: take }] : []
    }
    const day = toIsoDay(at)
    const candidates = this.db.batches
      .filter(b => b.itemId === item.id && (this.batchBal.get(b.id) ?? 0) > 0 && (!b.expiryDate || b.expiryDate >= day))
      .sort((a, b) => (a.expiryDate ?? '9999').localeCompare(b.expiryDate ?? '9999'))
    const out: BatchAllocation[] = []
    let remaining = qty
    for (const b of candidates) {
      if (remaining <= 0) break
      const take = Math.min(this.batchBal.get(b.id) ?? 0, remaining)
      out.push({ batchId: b.id, quantity: take })
      remaining -= take
    }
    return out
  }

  /** Issue to a dentist: writes issue movements and returns the allocations actually issued. */
  issue(item: Item, qty: number, at: Date, dentistId: Id, refType: ReferenceType, refId: Id | null): BatchAllocation[] {
    const allocations = this.allocate(item, qty, at)
    for (const a of allocations) {
      const batch = a.batchId ? this.db.batches.find(b => b.id === a.batchId) : undefined
      this.move({
        item,
        batchId: a.batchId,
        type: 'issue',
        quantity: -a.quantity,
        unitCost: batch?.costPerUnit ?? item.unitCost,
        at,
        dentistId,
        refType,
        refId,
      })
    }
    return allocations
  }

  /** Create an issue request; when `status === 'issued'` the movements are written too. */
  request(opts: {
    dentistId: Id
    lines: { item: Item, qty: number }[]
    requestedAt: Date
    status: IssueRequest['status']
    handledAt?: Date
    note?: string
    rejectionReason?: string
  }): IssueRequest {
    const id = this.rng.uuid()
    const lines: IssueRequestLine[] = opts.lines.map(l => ({
      id: this.rng.uuid(),
      itemId: l.item.id,
      requestedQty: l.qty,
      issuedQty: 0,
      allocations: [],
    }))
    if (opts.status === 'issued' && opts.handledAt) {
      opts.lines.forEach((l, i) => {
        const allocations = this.issue(l.item, l.qty, opts.handledAt!, opts.dentistId, 'issue_request', id)
        const line = lines[i]!
        line.allocations = allocations
        line.issuedQty = allocations.reduce((s, a) => s + a.quantity, 0)
      })
    }
    const handledBy = opts.status === 'pending'
      ? null
      : opts.status === 'cancelled' ? opts.dentistId : this.users.storekeeper.id
    const req: IssueRequest = {
      id,
      number: '',
      dentistId: opts.dentistId,
      status: opts.status,
      lines,
      note: opts.note ?? '',
      requestedAt: opts.requestedAt.toISOString(),
      handledBy,
      handledAt: opts.status === 'pending' ? null : (opts.handledAt ?? opts.requestedAt).toISOString(),
      rejectionReason: opts.rejectionReason ?? null,
    }
    this.db.issueRequests.push(req)
    return req
  }

  /** Create a purchase order with the given lifecycle timestamps. */
  purchaseOrder(opts: {
    supplier: SupplierKey
    lines: { item: Item, qty: number, unitCost?: number }[]
    status: PurchaseOrder['status']
    createdAt: Date
    submittedAt?: Date | null
    approvedAt?: Date | null
    approvedByOwner?: boolean
    expectedDate?: Date | null
    rejectionReason?: string
    notes?: string
  }): PurchaseOrder {
    const po: PurchaseOrder = {
      id: this.rng.uuid(),
      number: '',
      supplierId: this.suppliers[opts.supplier].id,
      status: opts.status,
      lines: opts.lines.map(l => ({
        id: this.rng.uuid(),
        itemId: l.item.id,
        quantity: l.qty,
        unitCost: l.unitCost ?? l.item.unitCost,
        receivedQty: 0,
      })),
      createdBy: this.users.storekeeper.id,
      createdAt: opts.createdAt.toISOString(),
      submittedAt: opts.submittedAt ? opts.submittedAt.toISOString() : null,
      approvedBy: opts.approvedByOwner ? this.users.owner.id : null,
      approvedAt: opts.approvedAt ? opts.approvedAt.toISOString() : null,
      rejectionReason: opts.rejectionReason ?? null,
      expectedDate: opts.expectedDate ? toIsoDay(opts.expectedDate) : null,
      notes: opts.notes ?? '',
    }
    this.db.purchaseOrders.push(po)
    return po
  }

  /** Receive (part of) a PO: creates a goods receipt, batches and receive movements. */
  receivePo(po: PurchaseOrder, at: Date, quantities: Map<Id, number> | 'all', note = ''): GoodsReceipt {
    const grn: GoodsReceipt = {
      id: this.rng.uuid(),
      number: '',
      purchaseOrderId: po.id,
      receivedBy: this.users.storekeeper.id,
      receivedAt: at.toISOString(),
      note,
      lines: [],
    }
    for (const line of po.lines) {
      const qty = quantities === 'all' ? line.quantity - line.receivedQty : (quantities.get(line.id) ?? 0)
      if (qty <= 0) continue
      const item = this.db.items.find(i => i.id === line.itemId) ?? this.catalog.items.find(i => i.id === line.itemId)!
      const { batch } = this.receive(item, qty, at, {
        cost: line.unitCost,
        refType: 'goods_receipt',
        refId: grn.id,
        goodsReceiptId: grn.id,
      })
      line.receivedQty += qty
      grn.lines.push({
        poLineId: line.id,
        itemId: item.id,
        quantity: qty,
        batchId: batch?.id ?? null,
        lotNumber: batch?.lotNumber ?? null,
        expiryDate: batch?.expiryDate ?? null,
      })
    }
    po.status = po.lines.every(l => l.receivedQty >= l.quantity) ? 'received' : 'partially_received'
    this.db.goodsReceipts.push(grn)
    return grn
  }
}
