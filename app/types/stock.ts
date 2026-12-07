import type { Id, IsoDate, IsoDay, Money, Paged } from './common'

export type ExpiryStatus = 'expired' | 'd30' | 'd60' | 'd90' | 'ok' | 'none'

export interface Batch {
  id: Id
  itemId: Id
  lotNumber: string
  expiryDate: IsoDay | null
  receivedDate: IsoDate
  costPerUnit: Money
  goodsReceiptId: Id | null
}

export interface BatchDto extends Batch {
  onHand: number
  expiryStatus: ExpiryStatus
  daysToExpiry: number | null
}

export type MovementType = 'receive' | 'issue' | 'return' | 'adjustment' | 'expired' | 'damaged'

export type ReferenceType = 'issue_request' | 'direct_issue' | 'goods_receipt' | 'adjustment' | 'opening_balance'

export type AdjustmentReason = 'count_correction' | 'found' | 'lost' | 'expired' | 'damaged' | 'other'

export interface StockMovement {
  id: Id
  itemId: Id
  batchId: Id | null
  type: MovementType
  /** Signed: + in (receive, return, +adjustment), − out (issue, expired, damaged, −adjustment). */
  quantity: number
  /** Cost snapshot at the time of the movement → accurate consumption / waste reports. */
  unitCost: Money
  /** Who recorded the movement. */
  userId: Id
  /** Dentist the stock went to / came back from (issue, return). */
  dentistId: Id | null
  referenceType: ReferenceType | null
  referenceId: Id | null
  reasonCode: AdjustmentReason | null
  note: string
  createdAt: IsoDate
}

export interface MovementQuery {
  from?: IsoDate
  to?: IsoDate
  dentistId?: Id
  itemId?: Id
  types?: MovementType[]
  userId?: Id
  /** e.g. an issue request id — returns its issue + return movements. */
  referenceId?: Id
}

/** Reason `expired` → movement type 'expired', `damaged` → 'damaged', anything else → 'adjustment'. */
/** GET /api/stock/batches filters. */
export interface BatchQuery {
  expiryStatus?: ExpiryStatus[]
  /** Only lots that still hold stock. */
  withStock?: boolean
}

export interface CreateAdjustmentCommand {
  itemId: Id
  batchId: Id | null
  /** Signed quantity. */
  quantity: number
  reasonCode: AdjustmentReason
  note: string
}

/** A ledger row enriched for the audit log: lot and a human reference (REQ-…, GRN-…). */
export interface MovementDto extends StockMovement {
  lotNumber: string | null
  /** Document number of the reference, e.g. "REQ-2026-0142" or "GRN-2026-0031". */
  referenceNumber: string | null
  /** Set for goods receipts so the UI can link to the purchase order. */
  purchaseOrderId: Id | null
}

export interface MovementLogQuery extends MovementQuery {
  /** 1-based; omit pageSize to get every matching row (exports). */
  page?: number
  pageSize?: number
}

export interface MovementLogPage extends Paged<MovementDto> {
  /** Over every matching row, not just this page. */
  totals: { unitsIn: number, unitsOut: number, valueIn: Money, valueOut: Money }
}
