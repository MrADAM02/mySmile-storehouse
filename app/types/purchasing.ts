import type { Id, IsoDate, IsoDay, Localized, Money } from './common'

export interface Supplier extends Localized {
  id: Id
  contactPerson: string
  phone: string
  email: string
  vatNumber: string
  city: string
  notes: string
}

export type SupplierInput = Omit<Supplier, 'id'>

/** Supplier with its purchasing activity, for lists. */
export interface SupplierListDto extends Supplier {
  /** Orders not yet fully received or closed. */
  openOrders: number
  totalOrders: number
  /** Sum of non-cancelled order totals incl. VAT. */
  totalSpend: Money
  lastOrderAt: IsoDate | null
}

export type PurchaseOrderStatus =
  | 'draft'
  | 'pending_approval'
  | 'approved'
  | 'rejected'
  | 'sent'
  | 'partially_received'
  | 'received'
  | 'cancelled'

export interface PurchaseOrderLine {
  id: Id
  itemId: Id
  quantity: number
  unitCost: Money
  receivedQty: number
}

export interface PurchaseOrder {
  id: Id
  number: string
  supplierId: Id
  status: PurchaseOrderStatus
  lines: PurchaseOrderLine[]
  createdBy: Id
  createdAt: IsoDate
  submittedAt: IsoDate | null
  approvedBy: Id | null
  approvedAt: IsoDate | null
  rejectionReason: string | null
  expectedDate: IsoDay | null
  notes: string
}

export interface PurchaseOrderDto extends PurchaseOrder {
  subtotal: Money
  vat: Money
  total: Money
  requiresApproval: boolean
  /** 0–100 */
  receivedPercent: number
}

export interface PurchaseOrderQuery {
  status?: PurchaseOrderStatus | PurchaseOrderStatus[]
  supplierId?: Id
  search?: string
}

export interface PurchaseOrderInput {
  supplierId: Id
  expectedDate: IsoDay | null
  notes: string
  lines: { itemId: Id, quantity: number, unitCost: Money }[]
}

/** Auditable receiving document; receive movements reference it. */
export interface GoodsReceipt {
  id: Id
  number: string
  purchaseOrderId: Id
  receivedBy: Id
  receivedAt: IsoDate
  note: string
  lines: {
    poLineId: Id
    itemId: Id
    quantity: number
    batchId: Id | null
    lotNumber: string | null
    expiryDate: IsoDay | null
  }[]
}

export interface ReceiveCommand {
  note: string
  lines: { poLineId: Id, quantity: number, lotNumber?: string, expiryDate?: IsoDay }[]
}
