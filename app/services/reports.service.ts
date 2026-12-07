import type {
  ComparisonQuery,
  ConsumptionOverview,
  DashboardSummary,
  DateRange,
  DentistComparison,
  DentistConsumptionRow,
  Id,
  MonthlyPoint,
  MyConsumption,
  PurchasingSummary,
  StockValuation,
  SupplierSpendRow,
  TopItemRow,
  UsageAlert,
  WasteReport,
} from '~/types'
import type { DbState } from '~/mocks/db.store'
import { batchDtos, itemDtos, round2, toEquipmentUnitDto, totalStockValue } from '~/mocks/ledger'
import { byCategory, byItem, byMonth, consumedCost, consumedQty, consumptionMovements, totalCost } from '~/mocks/consumption'
import { inRange, mean, median, standardDeviation, toMovementDtos, workingDaysIn } from '~/mocks/reporting'
import { VAT_RATE } from '~/utils/constants'
import { addDays, startOfDay } from '~/utils/dates'
import { ApiError, readDb, requireRole, simulate } from './_client'

/** A dentist is flagged when their usage is this many standard deviations above the clinic mean. */
const OUTLIER_Z = 2
/**
 * Dashboard alerts compare each dentist with the other dentists of the same specialty (an orthodontist
 * using lots of alginate is normal). Specialties with fewer than ALERT_MIN_PEERS other dentists are
 * skipped: there is no fair baseline.
 */
const ALERT_MIN_PEERS = 2
const ALERT_MIN_RATIO = 1.75
const ALERT_MIN_EXCESS_UNITS = 5

const activeDentists = (db: DbState) => db.users.filter(u => u.role === 'dentist' && u.isActive)

function consumptionByDentist(db: DbState, range: DateRange): DentistConsumptionRow[] {
  const movements = consumptionMovements(db, range)
  return activeDentists(db)
    .map((d) => {
      const mine = movements.filter(m => m.dentistId === d.id)
      return {
        dentistId: d.id,
        quantity: mine.reduce((s, m) => s + consumedQty(m), 0),
        cost: totalCost(mine),
        requestCount: db.issueRequests.filter(r => r.dentistId === d.id && inRange(r.requestedAt, range)).length,
      }
    })
    .sort((a, b) => b.cost - a.cost)
}

/** Month so far vs the same number of days at the start of last month. */
function monthToDate(db: DbState, now: Date) {
  const start = new Date(now.getFullYear(), now.getMonth(), 1)
  const prevStart = new Date(now.getFullYear(), now.getMonth() - 1, 1)
  // Same day-of-month last month, clamped to that month's length (e.g. 31 Mar → 28/29 Feb).
  const prevEnd = new Date(Math.min(
    new Date(prevStart.getFullYear(), prevStart.getMonth(), now.getDate(), now.getHours(), now.getMinutes()).getTime(),
    start.getTime() - 1,
  ))
  return {
    cost: totalCost(consumptionMovements(db, { from: start.toISOString(), to: now.toISOString() })),
    previousCost: totalCost(consumptionMovements(db, { from: prevStart.toISOString(), to: prevEnd.toISOString() })),
  }
}

export const reportsService = {
  /** GET /api/reports/dashboard — operational counters (storekeeper + owner alerts). */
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

  /** GET /api/reports/consumption?from=&to= — clinic-wide usage: per dentist, month, category and item. */
  getConsumptionOverview(range: DateRange): Promise<ConsumptionOverview> {
    return simulate(() => {
      requireRole('owner')
      const db = readDb()
      const movements = consumptionMovements(db, range)
      return {
        range,
        totalCost: totalCost(movements),
        totalQuantity: movements.reduce((s, m) => s + consumedQty(m), 0),
        byDentist: consumptionByDentist(db, range),
        byMonth: byMonth(movements, range),
        byCategory: byCategory(db, movements),
        topItems: byItem(movements),
        monthToDate: monthToDate(db, new Date()),
      }
    })
  },

  /** GET /api/reports/consumption/by-dentist?from=&to= */
  getConsumptionByDentist(range: DateRange): Promise<DentistConsumptionRow[]> {
    return simulate(() => {
      requireRole('owner')
      return consumptionByDentist(readDb(), range)
    })
  },

  /** GET /api/reports/consumption/monthly?from=&to=&dentistId= */
  getMonthlyTrend(range: DateRange, dentistId?: Id): Promise<MonthlyPoint[]> {
    return simulate(() => {
      requireRole('owner')
      return byMonth(consumptionMovements(readDb(), range, dentistId), range)
    })
  },

  /** GET /api/reports/consumption/top-items?from=&to=&limit= */
  getTopItems(range: DateRange, limit = 10): Promise<TopItemRow[]> {
    return simulate(() => {
      requireRole('owner')
      return byItem(consumptionMovements(readDb(), range)).slice(0, limit)
    })
  },

  /**
   * GET /api/reports/comparison?itemId=|categoryId=&from=&to= — the same item (or category) across
   * every active dentist, with z-scores so unusual usage stands out.
   */
  getDentistComparison(query: ComparisonQuery, range: DateRange): Promise<DentistComparison> {
    return simulate(() => {
      requireRole('owner')
      if (!query.itemId && !query.categoryId) throw new ApiError(400, 'errors.comparisonTarget')
      const db = readDb()
      const categoryOf = new Map(db.items.map(i => [i.id, i.categoryId]))
      const matches = (itemId: Id) => query.itemId ? itemId === query.itemId : categoryOf.get(itemId) === query.categoryId
      const movements = consumptionMovements(db, range).filter(m => matches(m.itemId))
      const workingDays = workingDaysIn(range)

      const dentists = activeDentists(db)
      const base = dentists.map((d) => {
        const mine = movements.filter(m => m.dentistId === d.id)
        return {
          dentistId: d.id,
          specialty: d.specialty,
          quantity: mine.reduce((s, m) => s + consumedQty(m), 0),
          cost: round2(mine.reduce((s, m) => s + consumedCost(m), 0)),
        }
      })
      const quantities = base.map(r => r.quantity)
      const avg = mean(quantities)
      const mid = median(quantities)
      const sd = standardDeviation(quantities)
      return {
        range,
        workingDays,
        mean: round2(avg),
        median: mid,
        standardDeviation: round2(sd),
        outlierZ: OUTLIER_Z,
        rows: base
          .map(({ specialty, ...r }) => {
            const zScore = sd > 0 ? round2((r.quantity - avg) / sd) : 0
            const peers = base.filter(p => p.dentistId !== r.dentistId && p.specialty === specialty)
            return {
              ...r,
              specialtyMedian: peers.length >= ALERT_MIN_PEERS ? median(peers.map(p => p.quantity)) : null,
              perWorkingDay: round2(r.quantity / workingDays),
              zScore,
              ratioToMedian: mid > 0 ? round2(r.quantity / mid) : null,
              isOutlier: zScore >= OUTLIER_Z,
            }
          })
          .sort((a, b) => b.quantity - a.quantity),
      }
    })
  },

  /** GET /api/reports/usage-alerts?from=&to= — dentist/item pairs far above same-specialty peers, biggest excess cost first. */
  getUsageAlerts(range: DateRange): Promise<UsageAlert[]> {
    return simulate(() => {
      requireRole('owner')
      const db = readDb()
      const dentists = activeDentists(db)
      const movements = consumptionMovements(db, range)
      const byItem = new Map<Id, { qty: Map<Id, number>, cost: number, units: number }>()
      for (const m of movements) {
        const row = byItem.get(m.itemId) ?? { qty: new Map(), cost: 0, units: 0 }
        row.qty.set(m.dentistId!, (row.qty.get(m.dentistId!) ?? 0) + consumedQty(m))
        row.cost += consumedCost(m)
        row.units += consumedQty(m)
        byItem.set(m.itemId, row)
      }
      const alerts: UsageAlert[] = []
      for (const d of dentists) {
        const peers = dentists.filter(p => p.id !== d.id && p.specialty === d.specialty)
        if (peers.length < ALERT_MIN_PEERS) continue
        for (const [itemId, row] of byItem) {
          const quantity = row.qty.get(d.id) ?? 0
          const peerMedian = median(peers.map(p => Math.max(0, row.qty.get(p.id) ?? 0)))
          if (peerMedian <= 0 || quantity < peerMedian * ALERT_MIN_RATIO || quantity - peerMedian < ALERT_MIN_EXCESS_UNITS) continue
          const unitCost = row.units > 0 ? row.cost / row.units : 0
          alerts.push({
            dentistId: d.id,
            itemId,
            quantity,
            peerMedian,
            peerCount: peers.length,
            ratio: round2(quantity / peerMedian),
            excessCost: round2((quantity - peerMedian) * unitCost),
          })
        }
      }
      return alerts.sort((a, b) => b.excessCost - a.excessCost)
    })
  },

  /** GET /api/reports/stock-value — what is on the shelves now, at recorded cost. */
  getStockValuation(): Promise<StockValuation> {
    return simulate(() => {
      requireRole('owner', 'storekeeper')
      const db = readDb()
      const now = new Date()
      const items = itemDtos(db, now).filter(i => i.type === 'consumable' && i.onHand > 0)
      const byCategory = new Map<Id, { categoryId: Id, value: number, itemCount: number }>()
      for (const i of items) {
        const row = byCategory.get(i.categoryId) ?? { categoryId: i.categoryId, value: 0, itemCount: 0 }
        row.value += i.stockValue
        row.itemCount++
        byCategory.set(i.categoryId, row)
      }
      const expiredValue = batchDtos(db, now)
        .filter(b => b.expiryStatus === 'expired' && b.onHand > 0)
        .reduce((s, b) => s + b.onHand * b.costPerUnit, 0)
      return {
        total: totalStockValue(items),
        byCategory: [...byCategory.values()].map(r => ({ ...r, value: round2(r.value) })).sort((a, b) => b.value - a.value),
        topItems: items
          .map(i => ({ itemId: i.id, onHand: i.onHand, value: i.stockValue }))
          .sort((a, b) => b.value - a.value)
          .slice(0, 10),
        expiredValue: round2(expiredValue),
      }
    })
  },

  /** GET /api/reports/stock-value/total */
  async getStockValue(): Promise<number> {
    return (await reportsService.getStockValuation()).total
  },

  /** GET /api/reports/waste?from=&to= — expired and damaged write-offs at cost. */
  getWasteReport(range: DateRange): Promise<WasteReport> {
    return simulate(() => {
      requireRole('owner', 'storekeeper')
      const db = readDb()
      const movements = db.movements.filter(m => (m.type === 'expired' || m.type === 'damaged') && inRange(m.createdAt, range))
      const valueOf = (type: 'expired' | 'damaged') =>
        round2(movements.filter(m => m.type === type).reduce((s, m) => s - m.quantity * m.unitCost, 0))
      const items = new Map<Id, TopItemRow>()
      for (const m of movements) {
        const row = items.get(m.itemId) ?? { itemId: m.itemId, quantity: 0, cost: 0 }
        row.quantity -= m.quantity
        row.cost -= m.quantity * m.unitCost
        items.set(m.itemId, row)
      }
      const expired = valueOf('expired')
      const damaged = valueOf('damaged')
      return {
        range,
        total: round2(expired + damaged),
        expired,
        damaged,
        byItem: [...items.values()].map(r => ({ ...r, cost: round2(r.cost) })).sort((a, b) => b.cost - a.cost),
        movements: toMovementDtos(db, [...movements].reverse()),
      }
    })
  },

  /** GET /api/reports/waste/total?from=&to= */
  async getWasteValue(range: DateRange): Promise<number> {
    return (await reportsService.getWasteReport(range)).total
  },

  /** GET /api/reports/purchasing?from=&to= — ordered vs received value per supplier. */
  getPurchasingSummary(range: DateRange): Promise<PurchasingSummary> {
    return simulate(() => {
      requireRole('owner', 'storekeeper')
      const db = readDb()
      const withVat = (n: number) => n * (1 + VAT_RATE)
      const subtotal = (lines: { quantity: number, unitCost: number }[]) => lines.reduce((s, l) => s + l.quantity * l.unitCost, 0)
      const counted = db.purchaseOrders.filter(p => !['draft', 'rejected', 'cancelled'].includes(p.status))
      const rows = new Map<Id, SupplierSpendRow>()
      const rowOf = (supplierId: Id) => {
        const row = rows.get(supplierId) ?? { supplierId, orders: 0, ordered: 0, received: 0 }
        rows.set(supplierId, row)
        return row
      }

      for (const po of counted.filter(p => inRange(p.createdAt, range))) {
        const row = rowOf(po.supplierId)
        row.orders++
        row.ordered += withVat(subtotal(po.lines))
      }
      const poById = new Map(db.purchaseOrders.map(p => [p.id, p]))
      for (const grn of db.goodsReceipts.filter(g => inRange(g.receivedAt, range))) {
        const po = poById.get(grn.purchaseOrderId)
        if (!po) continue
        const cost = new Map(po.lines.map(l => [l.id, l.unitCost]))
        rowOf(po.supplierId).received += grn.lines.reduce((s, l) => s + l.quantity * (cost.get(l.poLineId) ?? 0), 0)
      }
      const openValue = counted
        .filter(p => ['approved', 'sent', 'partially_received'].includes(p.status))
        .reduce((s, p) => s + withVat(p.lines.reduce((t, l) => t + (l.quantity - l.receivedQty) * l.unitCost, 0)), 0)

      const bySupplier = [...rows.values()]
        .map(r => ({ ...r, ordered: round2(r.ordered), received: round2(r.received) }))
        .sort((a, b) => b.ordered - a.ordered)
      return {
        range,
        orderCount: bySupplier.reduce((s, r) => s + r.orders, 0),
        ordered: round2(bySupplier.reduce((s, r) => s + r.ordered, 0)),
        received: round2(bySupplier.reduce((s, r) => s + r.received, 0)),
        openValue: round2(openValue),
        bySupplier,
      }
    })
  },

  /** GET /api/me/consumption?from=&to= — the signed-in dentist's own usage (issues − returns). */
  getMyConsumption(range: DateRange): Promise<MyConsumption> {
    return simulate(() => {
      const user = requireRole('dentist')
      const db = readDb()
      const mine = consumptionMovements(db, range, user.id)
      const dentists = activeDentists(db)
      return {
        range,
        totalCost: totalCost(mine),
        totalQuantity: mine.reduce((s, m) => s + consumedQty(m), 0),
        requestCount: db.issueRequests.filter(r => r.dentistId === user.id && inRange(r.requestedAt, range)).length,
        clinicAverageCost: dentists.length ? round2(totalCost(consumptionMovements(db, range)) / dentists.length) : 0,
        byMonth: byMonth(mine, range),
        byCategory: byCategory(db, mine),
        topItems: byItem(mine).slice(0, 8),
        recent: mine.slice(-15).reverse(),
      }
    })
  },
}
