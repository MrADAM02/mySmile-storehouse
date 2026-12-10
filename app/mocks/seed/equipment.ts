import type { EquipmentCheckout, EquipmentUnit, ReturnCondition, Specialty, User } from '~/types'
import type { SeedBuilder } from './builder'
import { EQUIPMENT_DEFS } from './catalog'
import { HISTORY_DAYS } from './history'

const FRIDAY = 5

/** Which specialties borrow which equipment, and how often (per working day). */
const USAGE: Record<string, { p: number, hours: number, weights: Partial<Record<Specialty, number>>, sterilize: boolean }> = {
  HS: { p: 0.55, hours: 8, sterilize: true, weights: { general: 3, prosthodontics: 3, endodontics: 2, pediatric: 2, oral_surgery: 1, implantology: 1, periodontics: 1 } },
  LS: { p: 0.45, hours: 8, sterilize: true, weights: { general: 2, prosthodontics: 2, pediatric: 2, orthodontics: 1, periodontics: 1 } },
  US: { p: 0.4, hours: 6, sterilize: true, weights: { periodontics: 4, general: 1, orthodontics: 0.5 } },
  CL: { p: 0.4, hours: 8, sterilize: false, weights: { general: 3, pediatric: 2, orthodontics: 2, prosthodontics: 1 } },
  AL: { p: 0.45, hours: 8, sterilize: false, weights: { endodontics: 4, general: 0.5 } },
  SK: { p: 0.3, hours: 4, sterilize: true, weights: { implantology: 3, oral_surgery: 2 } },
  IC: { p: 0.2, hours: 6, sterilize: false, weights: { general: 1, endodontics: 1, prosthodontics: 1, orthodontics: 1, periodontics: 1, pediatric: 1, implantology: 1, oral_surgery: 1 } },
}

export function buildEquipment(b: SeedBuilder): void {
  const { rng, users } = b
  const units: (EquipmentUnit & { prefix: string })[] = []

  for (const def of EQUIPMENT_DEFS) {
    const item = b.item(def.sku)
    for (let n = 1; n <= def.units; n++) {
      units.push({
        prefix: def.tagPrefix,
        id: rng.uuid(),
        itemId: item.id,
        serialNumber: `${def.tagPrefix}${rng.digits(2)}-${rng.digits(6)}`,
        assetTag: `EB-${def.tagPrefix}-${String(n).padStart(2, '0')}`,
        status: 'available',
        currentHolderId: null,
        currentCheckoutId: null,
        notes: '',
      })
    }
  }

  const byTag = (tag: string) => units.find(u => u.assetTag === tag)!
  const dentist = (key: string) => users.byKey[key]!
  const checkouts: EquipmentCheckout[] = []

  const pickDentist = (prefix: string): User => {
    const weights = USAGE[prefix]!.weights
    const entries = users.dentists
      .map(d => [d, weights[d.specialty ?? 'general'] ?? 0] as const)
      .filter(([, w]) => w > 0)
    return rng.weighted(entries)
  }

  // Units whose recent history must stay clear for the "current state" stories below.
  const historyEnd: Record<string, number> = { 'EB-CL-02': -7 }

  // ── Returned checkouts over the history window ──────────────
  for (const unit of units) {
    const usage = USAGE[unit.prefix]!
    const lastDay = historyEnd[unit.assetTag] ?? -2
    for (let day = -HISTORY_DAYS; day <= lastDay; day++) {
      if (b.at(day, 0).getDay() === FRIDAY || !rng.chance(usage.p * 0.6)) continue
      const out = b.at(day, 8 + rng.float(0, 2))
      const due = new Date(out.getTime() + usage.hours * 3_600_000)
      const late = rng.chance(0.08)
      const returned = late
        ? new Date(due.getTime() + rng.float(0.5, 3) * 3_600_000)
        : new Date(out.getTime() + rng.float(2, usage.hours - 0.5) * 3_600_000)
      const condition: ReturnCondition = rng.chance(0.02)
        ? 'needs_maintenance'
        : usage.sterilize && rng.chance(0.9) ? 'needs_sterilization' : 'good'
      checkouts.push({
        id: rng.uuid(),
        equipmentUnitId: unit.id,
        dentistId: pickDentist(unit.prefix).id,
        checkedOutAt: out.toISOString(),
        dueAt: due.toISOString(),
        returnedAt: returned.toISOString(),
        returnCondition: condition,
        issuedBy: users.storekeeper.id,
        receivedBy: users.storekeeper.id,
        note: '',
      })
    }
  }

  // ── Current state ────────────────────────────────────────────
  const now = b.now.getTime()
  const open = (tag: string, dentistKey: string, outAt: Date, dueAt: Date, note = '') => {
    const unit = byTag(tag)
    const c: EquipmentCheckout = {
      id: rng.uuid(),
      equipmentUnitId: unit.id,
      dentistId: dentist(dentistKey).id,
      checkedOutAt: outAt.toISOString(),
      dueAt: dueAt.toISOString(),
      returnedAt: null,
      returnCondition: null,
      issuedBy: users.storekeeper.id,
      receivedBy: null,
      note,
    }
    checkouts.push(c)
    unit.status = 'checked_out'
    unit.currentHolderId = c.dentistId
    unit.currentCheckoutId = c.id
  }
  const returned = (tag: string, dentistKey: string, outAt: Date, returnedAt: Date, condition: ReturnCondition, hours = 8) => {
    const unit = byTag(tag)
    checkouts.push({
      id: rng.uuid(),
      equipmentUnitId: unit.id,
      dentistId: dentist(dentistKey).id,
      checkedOutAt: outAt.toISOString(),
      dueAt: new Date(outAt.getTime() + hours * 3_600_000).toISOString(),
      returnedAt: returnedAt.toISOString(),
      returnCondition: condition,
      issuedBy: users.storekeeper.id,
      receivedBy: users.storekeeper.id,
      note: '',
    })
  }
  const minsAgo = (m: number) => new Date(now - m * 60_000)
  const inMins = (m: number) => new Date(now + m * 60_000)

  // Overdue: checked out yesterday morning, due yesterday afternoon, never returned.
  const yOut = b.at(-1, 9)
  open('EB-HS-02', 'mohammed', yOut, new Date(yOut.getTime() + 8 * 3_600_000))
  open('EB-HS-01', 'turki', minsAgo(70), inMins(6 * 60))
  open('EB-LS-01', 'sarah', minsAgo(130), inMins(5 * 60))
  open('EB-US-01', 'amal', minsAgo(95), inMins(4 * 60))
  open('EB-SK-01', 'lama', minsAgo(180), inMins(90), 'حالة زراعة — الكرسي 3')

  // Back from use → sterilization.
  returned('EB-HS-03', 'faisal', minsAgo(300), minsAgo(50), 'needs_sterilization')
  byTag('EB-HS-03').status = 'sterilization'
  returned('EB-LS-02', 'hind', minsAgo(240), minsAgo(30), 'needs_sterilization')
  byTag('EB-LS-02').status = 'sterilization'

  // In maintenance.
  returned('EB-CL-02', 'sarah', b.at(-6, 9), b.at(-6, 15), 'needs_maintenance')
  const cl2 = byTag('EB-CL-02')
  cl2.status = 'maintenance'
  cl2.notes = 'ضعف في شدة الضوء — أُرسل إلى شركة الخليج للصيانة'

  b.db.equipmentUnits = units.map(({ prefix: _prefix, ...u }) => u)
  b.db.equipmentCheckouts = checkouts.sort((x, y) => x.checkedOutAt.localeCompare(y.checkedOutAt))
}
