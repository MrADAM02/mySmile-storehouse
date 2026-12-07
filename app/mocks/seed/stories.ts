/**
 * Deliberate demo stories layered on top of the simulated history:
 * expiring / expired lots, waste, adjustments, the PO pipeline, low stock and pending requests.
 */
import type { Id, Item } from '~/types'
import { PO_APPROVAL_THRESHOLD } from '~/utils/constants'
import { addDays, toIsoDay } from '~/utils/dates'
import type { SeedBuilder } from './builder'
import { LOW_STOCK_STORY_SKUS } from './history'
import type { SupplierKey } from './suppliers'

export function applyStories(b: SeedBuilder): void {
  const { users, rng } = b
  const sk = (sku: string) => b.item(sku)
  const dentist = (key: string) => users.byKey[key]!
  const openingAt = b.at(-92, 9.5)

  // ── Short-dated lots (expiring within 30 / 60 / 90 days) ──────
  const shortDated: [string, number, number][] = [
    ['ANE-001', 12, 6], // Lidocaine — 12 days, 6 boxes
    ['RST-007', 8, 9], // Etchant — 8 days
    ['DSP-005', 17, 2], // Fluoride varnish — 17 days
    ['RST-006', 21, 2], // Bonding agent — 21 days
    ['END-008', 26, 5], // Sodium hypochlorite — 26 days
    ['PRS-002', 48, 2], // Temporary cement — 48 days
    ['IMP-003', 55, 2], // Light-body silicone — 55 days
    ['RST-003', 78, 5], // Composite A3 — 78 days
    ['INF-007', 84, 6], // Disinfectant wipes — 84 days
  ]
  for (const [sku, days, qty] of shortDated) {
    b.receive(sk(sku), qty, openingAt, {
      refType: 'opening_balance',
      expiry: toIsoDay(addDays(b.today, days)),
      note: 'رصيد افتتاحي — تشغيلة قصيرة الصلاحية',
    })
  }

  // ── Expired lot still on the shelf (needs write-off) ─────────
  b.receive(sk('ANE-002'), 4, openingAt, {
    refType: 'opening_balance',
    expiry: toIsoDay(addDays(b.today, -6)),
    note: 'رصيد افتتاحي',
  })

  // ── Historic waste: expired write-offs ───────────────────────
  const writeOff = (sku: string, expiredDaysAgo: number, qty: number) => {
    const item = sk(sku)
    const { batch } = b.receive(item, qty, openingAt, {
      refType: 'opening_balance',
      expiry: toIsoDay(addDays(b.today, -expiredDaysAgo)),
      note: 'رصيد افتتاحي',
    })
    b.move({
      item,
      batchId: batch?.id,
      type: 'expired',
      quantity: -qty,
      unitCost: batch?.costPerUnit ?? item.unitCost,
      at: b.at(-expiredDaysAgo + 1, 10.5),
      refType: 'adjustment',
      reason: 'expired',
      note: 'تشغيلة منتهية الصلاحية — تم الإتلاف حسب السياسة',
    })
  }
  writeOff('ANE-003', 41, 3)
  writeOff('IMP-001', 20, 2)

  // ── Damage & stock-count adjustments ─────────────────────────
  const adjust = (sku: string, qty: number, daysAgo: number, type: 'damaged' | 'adjustment', reason: 'damaged' | 'count_correction' | 'found', note: string) => {
    const item = sk(sku)
    const at = b.at(-daysAgo, 15.5)
    const allocations = qty < 0 ? b.allocate(item, -qty, at) : [{ batchId: b.db.batches.find(x => x.itemId === item.id)?.id ?? null, quantity: qty }]
    for (const a of allocations) {
      const batch = a.batchId ? b.db.batches.find(x => x.id === a.batchId) : undefined
      b.move({
        item,
        batchId: a.batchId,
        type,
        quantity: qty < 0 ? -a.quantity : a.quantity,
        unitCost: batch?.costPerUnit ?? item.unitCost,
        at,
        refType: 'adjustment',
        reason,
        note,
      })
    }
  }
  adjust('IMP-002', -1, 25, 'damaged', 'damaged', 'العبوة مكسورة أثناء النقل')
  adjust('INF-008', -2, 10, 'damaged', 'damaged', 'تسرب من العبوات في المستودع')
  adjust('INF-003', -3, 30, 'adjustment', 'count_correction', 'الجرد الشهري')
  adjust('END-001', 2, 30, 'adjustment', 'found', 'الجرد الشهري — عبوات وجدت في عيادة 4')

  // ── Purchase-order pipeline ──────────────────────────────────
  // Rejected by the owner three weeks ago.
  b.purchaseOrder({
    supplier: 'umc',
    lines: [{ item: sk('END-004'), qty: 30 }, { item: sk('END-001'), qty: 20 }],
    status: 'rejected',
    createdAt: b.at(-21, 10),
    submittedAt: b.at(-21, 10.2),
    rejectionReason: 'الكمية كبيرة جداً — اطلب 10 عبوات وراجع الاستهلاك أولاً',
    notes: 'مبارد دوارة لقسم العصب',
  })

  // Cancelled duplicate.
  b.purchaseOrder({
    supplier: 'elite',
    lines: [{ item: sk('INF-004'), qty: 40 }],
    status: 'cancelled',
    createdAt: b.at(-45, 9.5),
    notes: 'أُلغي — طلب مكرر',
  })

  // Partially received: gloves M back-ordered by the supplier.
  const partial = b.purchaseOrder({
    supplier: 'elite',
    lines: [
      { item: sk('INF-002'), qty: 60 },
      { item: sk('INF-001'), qty: 30 },
      { item: sk('INF-004'), qty: 40 },
      { item: sk('INF-006'), qty: 20 },
    ],
    status: 'sent',
    createdAt: b.at(-9, 9.3),
    submittedAt: b.at(-9, 9.4),
    approvedAt: b.at(-9, 9.4),
    expectedDate: b.at(-3, 0),
    notes: 'توريد مستلزمات مكافحة العدوى',
  })
  const pq = new Map<Id, number>()
  pq.set(partial.lines[1]!.id, 30)
  pq.set(partial.lines[2]!.id, 40)
  pq.set(partial.lines[3]!.id, 10)
  b.receivePo(partial, b.at(-4, 12.25), pq, 'القفازات مقاس M غير متوفرة لدى المورد — توريد لاحق')

  // Approved by owner (> threshold) and sent — composite on the way.
  b.purchaseOrder({
    supplier: 'golden',
    lines: [{ item: sk('RST-002'), qty: 40 }, { item: sk('RST-003'), qty: 20 }, { item: sk('RST-007'), qty: 30 }],
    status: 'sent',
    createdAt: b.at(-4, 10),
    submittedAt: b.at(-4, 10.1),
    approvedAt: b.at(-3, 12.5),
    approvedByOwner: true,
    expectedDate: b.at(2, 0),
    notes: 'كمبوزيت — استهلاك مرتفع هذا الشهر',
  })

  // Awaiting owner approval (> 5,000 SAR).
  b.purchaseOrder({
    supplier: 'implant',
    lines: [
      { item: sk('IMPL-001'), qty: 6 },
      { item: sk('IMPL-002'), qty: 4 },
      { item: sk('IMPL-004'), qty: 8 },
    ],
    status: 'pending_approval',
    createdAt: b.at(-1, 10),
    submittedAt: b.at(-1, 10.3),
    expectedDate: b.at(7, 0),
    notes: 'حالات زراعة مجدولة الأسبوع القادم',
  })

  // Draft being prepared.
  b.purchaseOrder({
    supplier: 'gulf',
    lines: [{ item: sk('BUR-002'), qty: 10 }, { item: sk('BUR-003'), qty: 6 }, { item: sk('ORT-001'), qty: 4 }],
    status: 'draft',
    createdAt: b.at(-1, 14),
    notes: '',
  })

  // ── Top-up so only the story items are low ──────────────────
  const topUpAt = b.at(-1, 11.5)
  const bySupplier = new Map<SupplierKey, { item: Item, qty: number }[]>()
  for (const item of b.catalog.items) {
    if (item.type !== 'consumable' || LOW_STOCK_STORY_SKUS.includes(item.sku)) continue
    const usable = usableQty(b, item)
    if (usable >= item.minStock * 1.25) continue
    const qty = Math.ceil(item.minStock * 2.5 - usable)
    const supplier = b.catalog.defBySku.get(item.sku)!.supplier
    bySupplier.set(supplier, [...(bySupplier.get(supplier) ?? []), { item, qty }])
  }
  for (const [supplier, lines] of bySupplier) {
    const po = b.purchaseOrder({
      supplier,
      lines,
      status: 'sent',
      createdAt: b.at(-5, 9.5),
      submittedAt: b.at(-5, 9.6),
      approvedAt: b.at(-5, 13),
      approvedByOwner: lines.reduce((s, l) => s + l.qty * l.item.unitCost, 0) > PO_APPROVAL_THRESHOLD,
      expectedDate: topUpAt,
      notes: 'طلب تعبئة أسبوعي',
    })
    if (b.isPast(topUpAt)) b.receivePo(po, topUpAt, 'all')
  }

  // ── Force the low-stock story items down via recent issues ──
  const lowTargets: [string, number, string[]][] = [
    ['RST-002', 7, ['turki', 'sarah', 'yousef']],
    ['END-007', 3, ['noura', 'abdullah']],
    ['INF-002', 9, ['turki', 'hind', 'amal', 'yousef']],
    ['IMP-001', 4, ['reem', 'faisal']],
  ]
  lowTargets.forEach(([sku, target, keys], idx) => {
    const item = sk(sku)
    let excess = usableQty(b, item) - target
    let k = 0
    while (excess > 0) {
      const qty = Math.min(excess, rng.int(2, 5))
      const daysAgo = k % 3
      let at = b.at(-daysAgo, 9 + idx * 0.7 + k * 0.15)
      if (!b.isPast(at)) at = new Date(b.now.getTime() - (20 + idx * 7 + k) * 60_000)
      b.request({
        dentistId: dentist(keys[k % keys.length]!).id,
        lines: [{ item, qty }],
        requestedAt: new Date(at.getTime() - 25 * 60_000),
        status: 'issued',
        handledAt: at,
      })
      excess -= qty
      k++
    }
  })

  // ── Something on today's movement log ────────────────────────
  const todayAt = new Date(b.now.getTime() - 35 * 60_000)
  b.issue(sk('INF-004'), 2, todayAt, dentist('yousef').id, 'direct_issue', rng.uuid())
  b.issue(sk('DSP-001'), 1, todayAt, dentist('yousef').id, 'direct_issue', rng.uuid())

  // ── Open requests ────────────────────────────────────────────
  const ago = (minutes: number) => new Date(b.now.getTime() - minutes * 60_000)
  b.request({
    dentistId: dentist('turki').id,
    lines: [
      { item: sk('RST-002'), qty: 4 },
      { item: sk('RST-003'), qty: 2 },
      { item: sk('RST-005'), qty: 2 },
      { item: sk('RST-007'), qty: 2 },
      { item: sk('RST-006'), qty: 1 },
    ],
    requestedAt: ago(40),
    status: 'pending',
    note: 'أسبوع مزدحم — عدة حشوات كبيرة من الصنف الثاني',
  })
  b.request({
    dentistId: dentist('hind').id,
    lines: [
      { item: sk('DSP-005'), qty: 1 },
      { item: sk('RST-008'), qty: 1 },
      { item: sk('ANE-004'), qty: 2 },
      { item: sk('DSP-006'), qty: 1 },
      { item: sk('ANE-003'), qty: 1 },
    ],
    requestedAt: ago(125),
    status: 'pending',
    note: 'عيادة الأطفال — جلسات فلورايد غداً',
  })
  b.request({
    dentistId: dentist('noura').id,
    lines: [
      { item: sk('END-007'), qty: 3 },
      { item: sk('END-005'), qty: 2 },
      { item: sk('END-008'), qty: 3 },
      { item: sk('END-004'), qty: 1 },
      { item: sk('END-001'), qty: 2 },
    ],
    requestedAt: ago(300),
    status: 'pending',
  })
  b.request({
    dentistId: dentist('lama').id,
    lines: [
      { item: sk('IMPL-001'), qty: 2 },
      { item: sk('IMPL-004'), qty: 2 },
      { item: sk('IMPL-005'), qty: 1 },
      { item: sk('DSP-004'), qty: 1 },
    ],
    requestedAt: ago(20 * 60),
    status: 'pending',
    note: 'حالتا زراعة يوم الأحد',
  })
  b.request({
    dentistId: dentist('faisal').id,
    lines: [
      { item: sk('PRS-001'), qty: 1 },
      { item: sk('IMP-003'), qty: 1 },
      { item: sk('IMP-002'), qty: 1 },
      { item: sk('BUR-002'), qty: 2 },
    ],
    requestedAt: ago(180),
    status: 'approved',
    handledAt: ago(150),
    note: 'تجهيز جسر ثلاثي الوحدات',
  })
}

/** Non-expired quantity on hand (what could actually be issued). */
function usableQty(b: SeedBuilder, item: Item): number {
  if (!item.trackBatch) return b.itemBal.get(item.id) ?? 0
  const today = toIsoDay(b.today)
  return b.db.batches
    .filter(x => x.itemId === item.id && (!x.expiryDate || x.expiryDate >= today))
    .reduce((s, x) => s + Math.max(0, b.batchBal.get(x.id) ?? 0), 0)
}
