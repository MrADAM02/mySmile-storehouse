import type {
  CheckInCommand,
  CheckOutCommand,
  CheckoutQuery,
  EquipmentCheckout,
  EquipmentCheckoutDto,
  EquipmentQuery,
  EquipmentStatus,
  EquipmentUnit,
  EquipmentUnitDto,
  EquipmentUnitInput,
  Id,
  ReturnCondition,
} from '~/types'
import type { DbState } from '~/mocks/db.store'
import { toEquipmentUnitDto } from '~/mocks/ledger'
import { ApiError, currentUser, matchesSearch, newId, notFound, nowIso, readDb, requireRole, simulate, writeDb } from './_client'

export const equipmentService = {
  /** GET /api/equipment/units?search=&status=&itemId=&holderId=&overdueOnly= — dentists see only units they hold. */
  getEquipmentUnits(query: EquipmentQuery = {}): Promise<EquipmentUnitDto[]> {
    return simulate(() => {
      const user = currentUser()
      const db = readDb()
      const now = new Date()
      const holderId = user.role === 'dentist' ? user.id : query.holderId
      return db.equipmentUnits
        .map(u => toEquipmentUnitDto(u, db.equipmentCheckouts, now))
        .filter(u => !holderId || u.currentHolderId === holderId)
        .filter(u => !query.status || u.status === query.status)
        .filter(u => !query.itemId || u.itemId === query.itemId)
        .filter(u => !query.overdueOnly || u.isOverdue)
        .filter((u) => {
          if (!query.search) return true
          const item = db.items.find(i => i.id === u.itemId)
          return matchesSearch(query.search, u.assetTag, u.serialNumber, item?.nameAr, item?.nameEn)
        })
    })
  },

  /** GET /api/equipment/units/{id} */
  getEquipmentUnitById(id: Id): Promise<EquipmentUnitDto> {
    return simulate(() => {
      const user = currentUser()
      const db = readDb()
      const unit = db.equipmentUnits.find(u => u.id === id)
      if (!unit || (user.role === 'dentist' && unit.currentHolderId !== user.id)) throw notFound('equipmentUnit')
      return toEquipmentUnitDto(unit, db.equipmentCheckouts, new Date())
    })
  },

  /** GET /api/equipment/checkouts?equipmentUnitId=&dentistId=&openOnly= — newest first. */
  getCheckouts(query: CheckoutQuery = {}): Promise<EquipmentCheckoutDto[]> {
    return simulate(() => {
      const user = currentUser()
      const db = readDb()
      const dentistId = user.role === 'dentist' ? user.id : query.dentistId
      const units = new Map(db.equipmentUnits.map(u => [u.id, u]))
      return db.equipmentCheckouts
        .filter(c => !query.equipmentUnitId || c.equipmentUnitId === query.equipmentUnitId)
        .filter(c => !dentistId || c.dentistId === dentistId)
        .filter(c => !query.openOnly || !c.returnedAt)
        .slice()
        .sort((a, b) => b.checkedOutAt.localeCompare(a.checkedOutAt))
        .map(c => ({ ...c, itemId: units.get(c.equipmentUnitId)?.itemId ?? '', assetTag: units.get(c.equipmentUnitId)?.assetTag ?? '' }))
    })
  },

  /** POST /api/equipment/checkouts — lend an available unit to a dentist until its due time. */
  checkOut(cmd: CheckOutCommand): Promise<EquipmentCheckout> {
    return simulate(() => {
      const user = requireRole('storekeeper')
      const db = readDb()
      const unit = db.equipmentUnits.find(u => u.id === cmd.equipmentUnitId)
      if (!unit) throw notFound('equipmentUnit')
      if (unit.status !== 'available') throw new ApiError(409, 'errors.equipmentUnavailable')
      if (!db.users.some(u => u.id === cmd.dentistId && u.role === 'dentist')) throw notFound('dentist')
      const now = new Date()
      if (Number.isNaN(Date.parse(cmd.dueAt)) || new Date(cmd.dueAt).getTime() <= now.getTime()) throw new ApiError(400, 'errors.dueInPast')

      const checkout: EquipmentCheckout = {
        id: newId(),
        equipmentUnitId: unit.id,
        dentistId: cmd.dentistId,
        checkedOutAt: now.toISOString(),
        dueAt: new Date(cmd.dueAt).toISOString(),
        returnedAt: null,
        returnCondition: null,
        issuedBy: user.id,
        receivedBy: null,
        note: cmd.note.trim(),
      }
      writeDb((d) => {
        d.equipmentCheckouts.push(checkout)
        const u = d.equipmentUnits.find(x => x.id === unit.id)!
        u.status = 'checked_out'
        u.currentHolderId = cmd.dentistId
        u.currentCheckoutId = checkout.id
      })
      return checkout
    })
  },

  /** POST /api/equipment/checkins — return a unit; its condition decides where it goes next. */
  checkIn(cmd: CheckInCommand): Promise<EquipmentCheckout> {
    return simulate(() => {
      const user = requireRole('storekeeper')
      const db = readDb()
      const unit = db.equipmentUnits.find(u => u.id === cmd.equipmentUnitId)
      if (!unit) throw notFound('equipmentUnit')
      const open = db.equipmentCheckouts.find(c => c.id === unit.currentCheckoutId && !c.returnedAt)
      if (unit.status !== 'checked_out' || !open) throw new ApiError(409, 'errors.invalidState')

      const returnedAt = nowIso()
      writeDb((d) => {
        const c = d.equipmentCheckouts.find(x => x.id === open.id)!
        c.returnedAt = returnedAt
        c.returnCondition = cmd.returnCondition
        c.receivedBy = user.id
        if (cmd.note.trim()) c.note = [c.note, cmd.note.trim()].filter(Boolean).join(' — ')
        const u = d.equipmentUnits.find(x => x.id === unit.id)!
        u.status = STATUS_AFTER_RETURN[cmd.returnCondition]
        u.currentHolderId = null
        u.currentCheckoutId = null
        if (cmd.returnCondition === 'damaged' || cmd.returnCondition === 'needs_maintenance') u.notes = cmd.note.trim() || u.notes
      })
      return readDb().equipmentCheckouts.find(c => c.id === open.id)!
    })
  },

  /** GET /api/equipment/units/next-tag?itemId= — suggestion for the add-unit form. */
  getNextAssetTag(itemId: Id): Promise<string> {
    return simulate(() => {
      requireRole('storekeeper')
      return nextAssetTag(readDb(), itemId)
    })
  },

  /** POST /api/equipment/units — register a new physical unit of an equipment model. */
  createUnit(input: EquipmentUnitInput): Promise<EquipmentUnit> {
    return simulate(() => {
      requireRole('storekeeper')
      const clean = validateUnit(input, readDb())
      const unit: EquipmentUnit = { id: newId(), ...clean, status: 'available', currentHolderId: null, currentCheckoutId: null }
      writeDb(d => d.equipmentUnits.push(unit))
      return unit
    })
  },

  /** PUT /api/equipment/units/{id} — serial, asset tag and notes (the model is fixed). */
  updateUnit(id: Id, input: Omit<EquipmentUnitInput, 'itemId'>): Promise<EquipmentUnit> {
    return simulate(() => {
      requireRole('storekeeper')
      const db = readDb()
      const unit = db.equipmentUnits.find(u => u.id === id)
      if (!unit) throw notFound('equipmentUnit')
      const clean = validateUnit({ ...input, itemId: unit.itemId }, db, id)
      writeDb((d) => {
        const u = d.equipmentUnits.find(x => x.id === id)!
        u.serialNumber = clean.serialNumber
        u.assetTag = clean.assetTag
        u.notes = clean.notes
      })
      return readDb().equipmentUnits.find(u => u.id === id)!
    })
  },

  /** DELETE /api/equipment/units/{id} — only units that were never lent (a mistaken entry). */
  deleteUnit(id: Id): Promise<void> {
    return simulate(() => {
      requireRole('storekeeper')
      const db = readDb()
      if (!db.equipmentUnits.some(u => u.id === id)) throw notFound('equipmentUnit')
      if (db.equipmentCheckouts.some(c => c.equipmentUnitId === id)) throw new ApiError(409, 'errors.unitInUse')
      writeDb((d) => {
        d.equipmentUnits = d.equipmentUnits.filter(u => u.id !== id)
      })
    })
  },

  /** PATCH /api/equipment/units/{id}/status — e.g. sterilization → available, available → maintenance. */
  setUnitStatus(id: Id, status: Exclude<EquipmentStatus, 'checked_out'>, note?: string): Promise<EquipmentUnitDto> {
    return simulate(() => {
      requireRole('storekeeper')
      const db = readDb()
      const unit = db.equipmentUnits.find(u => u.id === id)
      if (!unit) throw notFound('equipmentUnit')
      if (unit.status === 'checked_out') throw new ApiError(409, 'errors.checkInFirst')
      writeDb((d) => {
        const u = d.equipmentUnits.find(x => x.id === id)!
        u.status = status
        if (note !== undefined) u.notes = note.trim()
        else if (status === 'available') u.notes = ''
      })
      const fresh = readDb()
      return toEquipmentUnitDto(fresh.equipmentUnits.find(u => u.id === id)!, fresh.equipmentCheckouts, new Date())
    })
  },
}

function validateUnit(input: EquipmentUnitInput, db: DbState, selfId?: Id): EquipmentUnitInput {
  const clean: EquipmentUnitInput = {
    itemId: input.itemId,
    serialNumber: input.serialNumber.trim(),
    assetTag: input.assetTag.trim().toUpperCase(),
    notes: input.notes.trim(),
  }
  const item = db.items.find(i => i.id === clean.itemId)
  if (!item) throw notFound('item')
  if (item.type !== 'equipment') throw new ApiError(400, 'errors.notEquipment')
  const others = db.equipmentUnits.filter(u => u.id !== selfId)
  if (!clean.assetTag) throw new ApiError(400, 'errors.assetTagRequired', { field: 'assetTag' })
  if (others.some(u => u.assetTag.toUpperCase() === clean.assetTag)) throw new ApiError(409, 'errors.duplicateAssetTag', { field: 'assetTag' })
  if (!clean.serialNumber) throw new ApiError(400, 'errors.serialRequired', { field: 'serialNumber' })
  if (others.some(u => u.itemId === clean.itemId && u.serialNumber.toUpperCase() === clean.serialNumber.toUpperCase())) {
    throw new ApiError(409, 'errors.duplicateSerial', { field: 'serialNumber' })
  }
  return clean
}

/** Next free tag in the model's series ("EB-HS-05"); a new model starts one from its English initials. */
function nextAssetTag(db: DbState, itemId: Id): string {
  const tags = db.equipmentUnits.filter(u => u.itemId === itemId).map(u => u.assetTag)
  const series = tags.map(t => /^(.*?)(\d+)$/.exec(t)).find(Boolean)
  const item = db.items.find(i => i.id === itemId)
  const initials = (item?.nameEn ?? 'EQ').split(/[^A-Za-z]+/).filter(Boolean).map(w => w[0]!.toUpperCase()).join('').slice(0, 3) || 'EQ'
  const prefix = series ? series[1]! : `EB-${initials}-`
  const width = series ? series[2]!.length : 2
  const taken = new Set(db.equipmentUnits.map(u => u.assetTag.toUpperCase()))
  for (let n = 1; ; n++) {
    const tag = `${prefix}${String(n).padStart(width, '0')}`
    if (!taken.has(tag.toUpperCase())) return tag
  }
}

const STATUS_AFTER_RETURN: Record<ReturnCondition, EquipmentStatus> = {
  good: 'available',
  needs_sterilization: 'sterilization',
  needs_maintenance: 'maintenance',
  damaged: 'maintenance',
}
