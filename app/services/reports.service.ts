import type {
  ComparisonQuery,
  ComparisonRow,
  DashboardSummary,
  DateRange,
  DentistConsumptionRow,
  Id,
  MonthlyPoint,
  MyConsumption,
  TopItemRow,
} from '~/types'
import { batchDtos, itemDtos, round2, toEquipmentUnitDto, totalStockValue } from '~/mocks/ledger'
import { addDays, startOfDay } from '~/utils/dates'
import { notImplemented, readDb, requireRole, simulate } from './_client'

export const reportsService = {
  /** GET /api/reports/dashboard */
  getDashboardSummary(): Promise<DashboardSummary> {
    return simulate(() => {
      requireRole('owner', 'storekeeper')
      const db = readDb()
      const now = new Date()
      const items = itemDtos(db, now)
      const batches = batchDtos(db, now)
        .filter(b => b.onHand > 0)
        .sort((a, b) => (a.daysToExpiry ?? 0) - (b.daysToExpiry ?? 0))
      const todayStart = startOfDay(now).getTime()
      const wasteFrom = addDays(now, -30).getTime()
      return {
        pendingRequests: db.issueRequests.filter(r => r.status === 'pending').length,
        lowStockItems: items.filter(i => i.type === 'consumable' && i.stockLevel !== 'ok'),
        expiring: {
          expired: batches.filter(b => b.expiryStatus === 'expired'),
          d30: batches.filter(b => b.expiryStatus === 'd30'),
          d60: batches.filter(b => b.expiryStatus === 'd60'),
          d90: batches.filter(b => b.expiryStatus === 'd90'),
        },
        overdueEquipment: db.equipmentUnits
          .map(u => toEquipmentUnitDto(u, db.equipmentCheckouts, now))
          .filter(u => u.isOverdue),
        todaysMovements: db.movements.filter(m => new Date(m.createdAt).getTime() >= todayStart).reverse(),
        stockValue: totalStockValue(items),
        wasteValue30d: round2(db.movements
          .filter(m => (m.type === 'expired' || m.type === 'damaged') && new Date(m.createdAt).getTime() >= wasteFrom)
          .reduce((s, m) => s - m.quantity * m.unitCost, 0)),
        pendingPoApprovals: db.purchaseOrders.filter(p => p.status === 'pending_approval').length,
      }
    })
  },

  /** GET /api/reports/consumption/by-dentist — Phase 5. */
  async getConsumptionByDentist(_range: DateRange): Promise<DentistConsumptionRow[]> {
    return notImplemented()
  },
  /** GET /api/reports/consumption/monthly — Phase 5. */
  async getMonthlyTrend(_range: DateRange, _dentistId?: Id): Promise<MonthlyPoint[]> {
    return notImplemented()
  },
  /** GET /api/reports/consumption/top-items — Phase 5. */
  async getTopItems(_range: DateRange): Promise<TopItemRow[]> {
    return notImplemented()
  },
  /** GET /api/reports/comparison — Phase 5. */
  async getDentistComparison(_query: ComparisonQuery, _range: DateRange): Promise<ComparisonRow[]> {
    return notImplemented()
  },
  /** GET /api/reports/stock-value — Phase 5. */
  async getStockValue(): Promise<number> {
    return notImplemented()
  },
  /** GET /api/reports/waste — Phase 5. */
  async getWasteValue(_range: DateRange): Promise<number> {
    return notImplemented()
  },
  /** GET /api/me/consumption — Phase 3. */
  async getMyConsumption(_range: DateRange): Promise<MyConsumption> {
    return notImplemented()
  },
}
