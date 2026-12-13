import type { AppNotification, Id } from '~/types'
import type { DbState } from '~/mocks/db.store'
import { batchDtos, itemDtos, round2, toEquipmentUnitDto } from '~/mocks/ledger'
import { addDays } from '~/utils/dates'
import { currentUser, readDb, simulate } from './_client'
import { toPurchaseOrderDto } from './purchasing.service'

/** Decisions (approved, issued, rejected) stay in the list this long. */
const RECENT_DAYS = 7

/** Short, stable fingerprint of an id set: a condition whose set changes comes back as unread. */
function fingerprint(ids: readonly Id[]): string {
  let h = 5381
  for (const ch of [...ids].sort().join(',')) h = ((h << 5) + h + ch.charCodeAt(0)) | 0
  return (h >>> 0).toString(36)
}

const newestFirst = (a: AppNotification, b: AppNotification) =>
  (a.at === null ? 1 : 0) - (b.at === null ? 1 : 0) || (b.at ?? '').localeCompare(a.at ?? '')

/** Conditions first (they need action now), then events, newest first. */
function sorted(list: AppNotification[]): AppNotification[] {
  return [...list.filter(n => n.at === null), ...list.filter(n => n.at !== null).sort(newestFirst)]
}

/** Low stock, expiring lots and overdue equipment: shared by the owner and the storekeeper. */
function stockConditions(db: DbState, now: Date): AppNotification[] {
  const out: AppNotification[] = []
  const consumables = itemDtos(db, now).filter(i => i.type === 'consumable')
  const empty = consumables.filter(i => i.stockLevel === 'out').map(i => i.id)
  const low = consumables.filter(i => i.stockLevel === 'low').map(i => i.id)
  if (empty.length) out.push({ id: `stock_out:${fingerprint(empty)}`, kind: 'stock_out', severity: 'error', at: null, count: empty.length })
  if (low.length) out.push({ id: `stock_low:${fingerprint(low)}`, kind: 'stock_low', severity: 'warning', at: null, count: low.length })

  const onShelf = batchDtos(db, now).filter(b => b.onHand > 0)
  for (const [kind, status, severity] of [['lots_expired', 'expired', 'error'], ['lots_expiring', 'd30', 'warning']] as const) {
    const lots = onShelf.filter(b => b.expiryStatus === status)
    if (!lots.length) continue
    out.push({
      id: `${kind}:${fingerprint(lots.map(b => b.id))}`,
      kind,
      severity,
      at: null,
      count: lots.length,
      value: round2(lots.reduce((s, b) => s + b.onHand * b.costPerUnit, 0)),
    })
  }

  const overdue = db.equipmentUnits
    .map(u => toEquipmentUnitDto(u, db.equipmentCheckouts, now))
    .filter(u => u.isOverdue)
  if (overdue.length) {
    out.push({ id: `equipment_overdue:${fingerprint(overdue.map(u => u.currentCheckoutId ?? u.id))}`, kind: 'equipment_overdue', severity: 'warning', at: null, count: overdue.length })
  }
  return out
}

export const notificationsService = {
  /** GET /api/notifications — for the signed-in user's role. Conditions first, then newest events. */
  getNotifications(): Promise<AppNotification[]> {
    return simulate(() => {
      const user = currentUser()
      const db = readDb()
      const now = new Date()
      const since = addDays(now, -RECENT_DAYS).toISOString()
      const list: AppNotification[] = []

      if (user.role === 'storekeeper') {
        for (const r of db.issueRequests.filter(r => r.status === 'pending')) {
          list.push({ id: `request_new:${r.id}`, kind: 'request_new', severity: 'info', at: r.requestedAt, requestId: r.id, number: r.number, dentistId: r.dentistId, lineCount: r.lines.length })
        }
        // Approved orders wait to be sent; rejections are news for a while.
        for (const p of db.purchaseOrders) {
          const decidedAt = p.approvedAt ?? p.submittedAt ?? p.createdAt
          if (p.status === 'approved' || (p.status === 'rejected' && decidedAt >= since)) {
            list.push({
              id: `po_decided:${p.id}:${p.status}`,
              kind: 'po_decided',
              severity: p.status === 'approved' ? 'success' : 'error',
              at: decidedAt,
              poId: p.id,
              number: p.number,
              status: p.status,
              reason: p.rejectionReason,
            })
          }
        }
        list.push(...stockConditions(db, now))
      }
      else if (user.role === 'owner') {
        for (const p of db.purchaseOrders.filter(p => p.status === 'pending_approval')) {
          const supplier = db.suppliers.find(s => s.id === p.supplierId)
          list.push({
            id: `po_awaiting_approval:${p.id}:${p.submittedAt ?? p.createdAt}`,
            kind: 'po_awaiting_approval',
            severity: 'warning',
            at: p.submittedAt ?? p.createdAt,
            poId: p.id,
            number: p.number,
            supplier: supplier ? { nameAr: supplier.nameAr, nameEn: supplier.nameEn } : null,
            total: toPurchaseOrderDto(p).total,
          })
        }
        list.push(...stockConditions(db, now))
      }
      else {
        for (const r of db.issueRequests.filter(r => r.dentistId === user.id && r.handledAt && r.handledAt >= since)) {
          // A fully issued request was handed over at the counter: the dentist already knows. Only a
          // shortfall, a rejection, or a request waiting for pickup is news.
          const status = r.status === 'issued'
            ? (r.lines.some(l => l.issuedQty < l.requestedQty) ? 'partial' : null)
            : (r.status === 'approved' || r.status === 'rejected' ? r.status : null)
          if (!status) continue
          list.push({
            id: `request_decided:${r.id}:${status}`,
            kind: 'request_decided',
            severity: status === 'rejected' ? 'error' : status === 'partial' ? 'warning' : 'success',
            at: r.handledAt!,
            requestId: r.id,
            number: r.number,
            status,
            reason: r.rejectionReason,
          })
        }
        for (const u of db.equipmentUnits.filter(u => u.currentHolderId === user.id)) {
          const dto = toEquipmentUnitDto(u, db.equipmentCheckouts, now)
          if (!dto.isOverdue || !dto.dueAt) continue
          list.push({ id: `my_equipment_overdue:${u.currentCheckoutId ?? u.id}`, kind: 'my_equipment_overdue', severity: 'error', at: null, unitId: u.id, itemId: u.itemId, assetTag: u.assetTag, dueAt: dto.dueAt })
        }
      }
      return sorted(list)
    })
  },
}
