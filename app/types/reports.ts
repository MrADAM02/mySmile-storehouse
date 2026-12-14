import type { ItemListDto } from './catalog'
import type { DateRange, Id, Money } from './common'
import type { EquipmentUnitDto } from './equipment'
import type { BatchDto, MovementDto, StockMovement } from './stock'

export interface DentistConsumptionRow {
  dentistId: Id
  quantity: number
  cost: Money
  /** Issue requests submitted in the range (any status). */
  requestCount: number
}

export interface MonthlyPoint {
  /** "2026-10" */
  month: string
  cost: Money
}

export interface TopItemRow {
  itemId: Id
  quantity: number
  cost: Money
}

export interface CategoryConsumptionRow {
  categoryId: Id
  quantity: number
  cost: Money
}

export interface ComparisonRow {
  dentistId: Id
  /** Units used (issues − returns) of the compared item / category. */
  quantity: number
  cost: Money
  perWorkingDay: number
  /** (quantity − mean) / standard deviation across all active dentists. */
  zScore: number
  /** quantity ÷ clinic median; null when the median is 0. */
  ratioToMedian: number | null
  /** Median of the other dentists with the same specialty; null when fewer than 2 share it. */
  specialtyMedian: number | null
  isOutlier: boolean
}

export interface ComparisonQuery {
  itemId?: Id
  categoryId?: Id
}

export interface DentistComparison {
  range: DateRange
  /** Clinic working days in the range (Saturday–Thursday). */
  workingDays: number
  mean: number
  median: number
  standardDeviation: number
  /** z-score at or above which a dentist is flagged. */
  outlierZ: number
  /** Highest quantity first; every active dentist, zeros included. */
  rows: ComparisonRow[]
}

export interface MyConsumption {
  range: DateRange
  /** Net of returns, at the cost recorded on each movement. */
  totalCost: Money
  /** Distinct items used (net of returns). Not a unit total, which would add syringes, boxes and bottles. */
  itemCount: number
  /** Requests submitted in the range (any status). */
  requestCount: number
  /** Average cost per active dentist over the same range — context, not a target. */
  clinicAverageCost: Money
  byMonth: MonthlyPoint[]
  byCategory: CategoryConsumptionRow[]
  topItems: TopItemRow[]
  /** Latest issues/returns for this dentist in the range, newest first. */
  recent: StockMovement[]
}

/** Clinic-wide consumption (issues − returns) for a range. */
export interface ConsumptionOverview {
  range: DateRange
  totalCost: Money
  totalQuantity: number
  /** Every active dentist, highest cost first (zeros included). */
  byDentist: DentistConsumptionRow[]
  byMonth: MonthlyPoint[]
  byCategory: CategoryConsumptionRow[]
  topItems: TopItemRow[]
  /** Independent of the range: this month so far vs the same days of last month. */
  monthToDate: { cost: Money, previousCost: Money }
}

/** Stock written off (expired + damaged) in a range. */
export interface WasteReport {
  range: DateRange
  total: Money
  expired: Money
  damaged: Money
  byItem: TopItemRow[]
  /** Newest first. */
  movements: MovementDto[]
}

/** Current value of stock on hand (no range: "as of now"). */
export interface StockValuation {
  total: Money
  byCategory: { categoryId: Id, value: Money, itemCount: number }[]
  topItems: { itemId: Id, onHand: number, value: Money }[]
  /** Stock sitting in expired lots; still part of the total until written off. */
  expiredValue: Money
}

export interface SupplierSpendRow {
  supplierId: Id
  orders: number
  /** Value incl. VAT of orders created in the range (drafts, rejected and cancelled excluded). */
  ordered: Money
  /** Value excl. VAT received through goods receipts in the range. */
  received: Money
}

export interface PurchasingSummary {
  range: DateRange
  orderCount: number
  ordered: Money
  received: Money
  /** Approved/sent orders not yet fully received: value still to arrive (incl. VAT), any date. */
  openValue: Money
  bySupplier: SupplierSpendRow[]
}

export interface DashboardSummary {
  pendingRequests: number
  lowStockItems: ItemListDto[]
  expiring: { d30: BatchDto[], d60: BatchDto[], d90: BatchDto[], expired: BatchDto[] }
  overdueEquipment: EquipmentUnitDto[]
  todaysMovements: StockMovement[]
  stockValue: Money
  wasteValue30d: Money
  pendingPoApprovals: number
}

/** One dentist using one item far above dentists of the same specialty. */
export interface UsageAlert {
  dentistId: Id
  itemId: Id
  quantity: number
  /** Median of the other dentists with the same specialty. */
  peerMedian: number
  /** How many other dentists share the specialty. */
  peerCount: number
  /** quantity ÷ peerMedian. */
  ratio: number
  /** Cost above the peer median at the item's average recorded cost. */
  excessCost: Money
}
