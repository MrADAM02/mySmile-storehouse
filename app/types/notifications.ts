import type { Id, IsoDate, Localized, Money } from './common'

export type NotificationSeverity = 'info' | 'success' | 'warning' | 'error'

interface NotificationBase {
  /**
   * Stable for as long as the notification means the same thing, so read state survives a refresh.
   * Conditions (low stock, expiring lots …) fold the affected ids into it: when the set changes, the
   * notification comes back as unread.
   */
  id: string
  severity: NotificationSeverity
  /** When it happened; `null` for an ongoing condition (shown first, without a time). */
  at: IsoDate | null
}

/**
 * GET /api/notifications — what the signed-in user should look at, worked out from the current data
 * (the real API may store them instead). Text is built on the client from `kind` and its fields.
 */
export type AppNotification = NotificationBase & (
  /** Storekeeper: a dentist sent a request. */
  | { kind: 'request_new', requestId: Id, number: string, dentistId: Id, lineCount: number }
  /** Dentist: the storekeeper handled one of my requests. */
  | { kind: 'request_decided', requestId: Id, number: string, status: 'approved' | 'partial' | 'rejected', reason: string | null }
  /** Owner: a purchase order waits for approval. */
  | { kind: 'po_awaiting_approval', poId: Id, number: string, supplier: Localized | null, total: Money }
  /** Storekeeper: the owner approved or rejected a purchase order. */
  | { kind: 'po_decided', poId: Id, number: string, status: 'approved' | 'rejected', reason: string | null }
  /** Staff: consumables at zero, or under their minimum. */
  | { kind: 'stock_out' | 'stock_low', count: number }
  /** Staff: expired lots still on the shelf, or lots expiring within 30 days. */
  | { kind: 'lots_expired' | 'lots_expiring', count: number, value: Money }
  /** Staff: equipment not returned on time. */
  | { kind: 'equipment_overdue', count: number }
  /** Dentist: equipment I hold is past its return date. */
  | { kind: 'my_equipment_overdue', unitId: Id, itemId: Id, assetTag: string, dueAt: IsoDate }
)

export type NotificationKind = AppNotification['kind']
