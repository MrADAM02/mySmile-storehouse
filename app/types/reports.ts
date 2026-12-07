import type { ItemListDto } from './catalog'
import type { Id, Money } from './common'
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
  totalCost: Money
  totalQuantity: number
  byMonth: MonthlyPoint[]
  byCategory: CategoryConsumptionRow[]
  topItems: TopItemRow[]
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
