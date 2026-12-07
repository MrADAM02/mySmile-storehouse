import type { Id, Item, PurchaseOrder, User } from '~/types'
import { PO_APPROVAL_THRESHOLD } from '~/utils/constants'
import { addDays } from '~/utils/dates'
import type { SeedBuilder } from './builder'
import { GENERAL_FACTOR, type ItemDef } from './catalog'
import type { DentistProfile } from './users'

export const HISTORY_DAYS = 90
const OPENING_DAY = -HISTORY_DAYS - 2
const WORKING_DAYS_PER_WEEK = 6 // Sat–Thu, Friday off
const FRIDAY = 5
const SUNDAY = 0

/** SKUs deliberately left to run low for the demo (excluded from late replenishment). */
export const LOW_STOCK_STORY_SKUS = ['RST-002', 'END-007', 'INF-002', 'IMP-001']

const REJECTION_REASONS = [
  'طلب مكرر — تم صرف نفس المواد أمس',
  'يرجى استخدام المخزون المتوفر في العيادة أولاً',
  'الكمية أكبر من المعتاد — يرجى التواصل مع المستودع',
]

export function weeklyRate(def: ItemDef, dentist: User, profile: DentistProfile): number {
  const sp = dentist.specialty ?? 'general'
  let rate: number
  if (def.use.glove) rate = profile.gloveSize === def.use.glove ? (def.use.base ?? 0) : 0
  else if (def.use.spec?.[sp] !== undefined) rate = def.use.spec[sp]!
  else rate = (def.use.base ?? 0) * (def.use.universal ? 1 : GENERAL_FACTOR[sp])
  return rate * (profile.overrides?.[def.sku] ?? 1)
}

export function simulateHistory(b: SeedBuilder): void {
  const { rng, users, catalog } = b
  const consumables = catalog.items.filter(i => i.type === 'consumable')

  // Weekly rate matrix: dentistId → itemId → units/week
  const rates = new Map<Id, Map<Id, number>>()
  const clinicWeekly = new Map<Id, number>()
  for (const d of users.dentists) {
    const profile = users.profiles.get(d.id)!
    const m = new Map<Id, number>()
    for (const item of consumables) {
      const r = weeklyRate(catalog.defBySku.get(item.sku)!, d, profile)
      if (r > 0) {
        m.set(item.id, r)
        clinicWeekly.set(item.id, (clinicWeekly.get(item.id) ?? 0) + r)
      }
    }
    rates.set(d.id, m)
  }

  const reorderPoint = (item: Item) => item.minStock + (clinicWeekly.get(item.id) ?? 0) * 1.2
  const orderUpTo = (item: Item) => Math.ceil(item.minStock + (clinicWeekly.get(item.id) ?? 0) * 4.5)

  // ── Opening balance ──────────────────────────────────────────
  for (const item of consumables) {
    const total = Math.ceil((clinicWeekly.get(item.id) ?? 0) * 5) + item.minStock + rng.int(0, 3)
    const at = b.at(OPENING_DAY, 9)
    if (item.trackBatch && total > 6) {
      // Two lots with different expiries so FEFO has something to choose from.
      const first = Math.ceil(total * 0.4)
      b.receive(item, first, at, { refType: 'opening_balance', note: 'رصيد افتتاحي', expiry: b.defaultExpiry(item, addDays(b.today, -200)) })
      b.receive(item, total - first, at, { refType: 'opening_balance', note: 'رصيد افتتاحي' })
    }
    else {
      b.receive(item, total, at, { refType: 'opening_balance', note: 'رصيد افتتاحي' })
    }
  }

  // ── Daily simulation ─────────────────────────────────────────
  const need = new Map<Id, Map<Id, number>>(users.dentists.map(d => [d.id, new Map()]))
  const inbound: { po: PurchaseOrder, receiveAt: Date }[] = []
  const onOrder = new Set<Id>()

  for (let day = -HISTORY_DAYS; day <= 0; day++) {
    const date = b.at(day, 0)
    const weekday = date.getDay()
    if (weekday === FRIDAY) continue

    // 1) Deliveries due today
    for (const entry of inbound.filter(e => e.receiveAt.getTime() <= b.at(day, 23).getTime())) {
      if (!b.isPast(entry.receiveAt)) continue
      b.receivePo(entry.po, entry.receiveAt, 'all')
      entry.po.lines.forEach(l => onOrder.delete(l.itemId))
      inbound.splice(inbound.indexOf(entry), 1)
    }

    // 2) Sunday replenishment run
    const runAt = b.at(day, 9.25)
    if (weekday === SUNDAY && b.isPast(runAt)) {
      const bySupplier = new Map<string, { item: Item, qty: number }[]>()
      for (const item of consumables) {
        if (onOrder.has(item.id)) continue
        if (LOW_STOCK_STORY_SKUS.includes(item.sku) && day > -12) continue
        const onHand = b.itemBal.get(item.id) ?? 0
        if (onHand >= reorderPoint(item)) continue
        const qty = Math.max(1, orderUpTo(item) - onHand)
        const supplier = catalog.defBySku.get(item.sku)!.supplier
        const list = bySupplier.get(supplier) ?? []
        list.push({ item, qty })
        bySupplier.set(supplier, list)
      }
      for (const [supplier, lines] of bySupplier) {
        const subtotal = lines.reduce((s, l) => s + l.qty * l.item.unitCost, 0)
        const needsOwner = subtotal > PO_APPROVAL_THRESHOLD
        const approvedAt = needsOwner ? b.at(day, 13 + rng.float(0, 2)) : runAt
        const receiveAt = b.at(day + 2, 11 + rng.float(0, 1.5))
        const po = b.purchaseOrder({
          supplier: supplier as Parameters<SeedBuilder['purchaseOrder']>[0]['supplier'],
          lines,
          status: 'sent',
          createdAt: runAt,
          submittedAt: runAt,
          approvedAt,
          approvedByOwner: needsOwner,
          expectedDate: receiveAt,
          notes: 'طلب تعبئة أسبوعي',
        })
        lines.forEach(l => onOrder.add(l.item.id))
        inbound.push({ po, receiveAt })
      }
    }

    // 3) Dentists request stock
    for (const dentist of users.dentists) {
      const needs = need.get(dentist.id)!
      for (const [itemId, rate] of rates.get(dentist.id)!) {
        needs.set(itemId, (needs.get(itemId) ?? 0) + rate / WORKING_DAYS_PER_WEEK)
      }
      if (!rng.chance(0.3)) continue

      const requestedAt = b.at(day, 8 + rng.float(0, 3))
      const handledAt = new Date(requestedAt.getTime() + rng.int(8, 75) * 60_000)
      if (!b.isPast(handledAt)) continue

      const candidates = [...needs.entries()]
        .filter(([, n]) => n >= 1)
        .sort((x, y) => y[1] - x[1])
        .slice(0, 9)
      if (candidates.length === 0) continue

      const lines = candidates.map(([itemId, n]) => {
        const qty = Math.floor(n) + (rng.chance(0.1) ? 1 : 0)
        return { item: catalog.items.find(i => i.id === itemId)!, qty, itemId, n }
      })

      const roll = rng.next()
      if (roll < 0.03) {
        b.request({
          dentistId: dentist.id,
          lines,
          requestedAt,
          status: 'rejected',
          handledAt,
          rejectionReason: rng.pick(REJECTION_REASONS),
        })
        continue
      }
      if (roll < 0.045) {
        b.request({ dentistId: dentist.id, lines, requestedAt, status: 'cancelled', handledAt: new Date(requestedAt.getTime() + 6 * 60_000) })
        continue
      }

      for (const l of lines) needs.set(l.itemId, Math.max(0, l.n - l.qty))

      if (roll < 0.11) {
        // Direct issue at the counter — no prior request document.
        const refId = rng.uuid()
        for (const l of lines) b.issue(l.item, l.qty, handledAt, dentist.id, 'direct_issue', refId)
        continue
      }

      const req = b.request({ dentistId: dentist.id, lines, requestedAt, status: 'issued', handledAt })

      // Occasional return of an unopened unit the next working day.
      for (const line of req.lines) {
        if (line.issuedQty < 2 || !rng.chance(0.012)) continue
        const returnAt = b.at(day + 1, 10 + rng.float(0, 4))
        if (!b.isPast(returnAt)) continue
        const item = catalog.items.find(i => i.id === line.itemId)!
        const batchId = line.allocations[0]?.batchId ?? null
        const batch = batchId ? b.db.batches.find(x => x.id === batchId) : undefined
        b.move({
          item,
          batchId,
          type: 'return',
          quantity: 1,
          unitCost: batch?.costPerUnit ?? item.unitCost,
          at: returnAt,
          dentistId: dentist.id,
          refType: 'issue_request',
          refId: req.id,
          note: 'مرتجع — عبوة غير مفتوحة',
        })
      }
    }
  }
}
