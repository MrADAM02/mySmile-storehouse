import type { ItemListDto } from './catalog'
import type { DateRange, Id, Money } from './common'
import type { EquipmentUnitDto } from './equipment'
import type { BatchDto, StockMovement } from './stock'

export interface DentistConsumptionRow {
  dentistId: Id
  quantity: number
  cost: Money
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
  quantity: number
  perWorkingDay: number
  zScore: number
  isOutlier: boolean
}

export interface ComparisonQuery {
  itemId?: Id
  categoryId?: Id
}

export interface MyConsumption {
  range: DateRange
  /** Net of returns, at the cost recorded on each movement. */
  totalCost: Money
  totalQuantity: number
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
