import type {
  CheckInCommand,
  CheckOutCommand,
  CheckoutQuery,
  EquipmentCheckout,
  EquipmentCheckoutDto,
  EquipmentQuery,
  EquipmentStatus,
  EquipmentUnitDto,
  Id,
  ReturnCondition,
} from '~/types'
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

const STATUS_AFTER_RETURN: Record<ReturnCondition, EquipmentStatus> = {
  good: 'available',
  needs_sterilization: 'sterilization',
  needs_maintenance: 'maintenance',
  damaged: 'maintenance',
}
