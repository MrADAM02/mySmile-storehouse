import type {
  CheckInCommand,
  CheckOutCommand,
  CheckoutQuery,
  EquipmentCheckout,
  EquipmentQuery,
  EquipmentStatus,
  EquipmentUnitDto,
  Id,
} from '~/types'
import { toEquipmentUnitDto } from '~/mocks/ledger'
import { currentUser, matchesSearch, notFound, notImplemented, readDb, simulate } from './_client'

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
  getCheckouts(query: CheckoutQuery = {}): Promise<EquipmentCheckout[]> {
    return simulate(() => {
      const user = currentUser()
      const dentistId = user.role === 'dentist' ? user.id : query.dentistId
      return readDb().equipmentCheckouts
        .filter(c => !query.equipmentUnitId || c.equipmentUnitId === query.equipmentUnitId)
        .filter(c => !dentistId || c.dentistId === dentistId)
        .filter(c => !query.openOnly || !c.returnedAt)
        .slice()
        .sort((a, b) => b.checkedOutAt.localeCompare(a.checkedOutAt))
    })
  },

  /** POST /api/equipment/checkouts — Phase 2. */
  async checkOut(_cmd: CheckOutCommand): Promise<EquipmentCheckout> {
    return notImplemented()
  },
  /** POST /api/equipment/checkins — Phase 2. */
  async checkIn(_cmd: CheckInCommand): Promise<EquipmentCheckout> {
    return notImplemented()
  },
  /** PATCH /api/equipment/units/{id}/status — Phase 2. */
  async setUnitStatus(_id: Id, _status: EquipmentStatus, _note?: string): Promise<EquipmentUnitDto> {
    return notImplemented()
  },
}
