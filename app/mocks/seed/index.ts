import type { DbState } from '../db.store'
import { SEED_VERSION } from '~/utils/constants'
import { SeedBuilder } from './builder'
import { buildCatalog } from './catalog'
import { buildEquipment } from './equipment'
import { simulateHistory } from './history'
import { createRng } from './rng'
import { applyStories } from './stories'
import { buildSuppliers } from './suppliers'
import { buildUsers } from './users'

const SEED = 20261207

/**
 * Generates the full demo dataset. Deterministic for a given seed;
 * all dates are relative to `now` so "expires in 12 days" / "overdue" stay true after every reset.
 */
export function generateSeed(now: Date = new Date()): DbState {
  const rng = createRng(SEED)
  const users = buildUsers(rng)
  const catalog = buildCatalog(rng)
  const { suppliers, byKey: supplierByKey } = buildSuppliers(rng)

  const b = new SeedBuilder(rng, now, users, catalog, supplierByKey)
  b.db.users = users.users
  b.db.categories = catalog.categories
  b.db.items = catalog.items
  b.db.suppliers = suppliers

  simulateHistory(b)
  applyStories(b)
  buildEquipment(b)

  const db = b.db
  db.movements.sort((x, y) => x.createdAt.localeCompare(y.createdAt))

  // Human-friendly document numbers in chronological order.
  db.issueRequests.sort((x, y) => x.requestedAt.localeCompare(y.requestedAt))
  db.issueRequests.forEach((r, i) => {
    r.number = `REQ-${r.requestedAt.slice(0, 4)}-${String(i + 1).padStart(4, '0')}`
  })
  db.purchaseOrders.sort((x, y) => x.createdAt.localeCompare(y.createdAt))
  db.purchaseOrders.forEach((p, i) => {
    p.number = `PO-${p.createdAt.slice(0, 4)}-${String(i + 1).padStart(4, '0')}`
  })
  db.goodsReceipts.sort((x, y) => x.receivedAt.localeCompare(y.receivedAt))
  db.goodsReceipts.forEach((g, i) => {
    g.number = `GRN-${g.receivedAt.slice(0, 4)}-${String(i + 1).padStart(4, '0')}`
  })
  db.batches.sort((x, y) => x.receivedDate.localeCompare(y.receivedDate))

  db.counters = {
    request: db.issueRequests.length,
    purchaseOrder: db.purchaseOrders.length,
    goodsReceipt: db.goodsReceipts.length,
  }
  db.seedVersion = SEED_VERSION
  db.seededAt = now.toISOString()
  return db
}
