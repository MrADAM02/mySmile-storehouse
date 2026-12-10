import type { Id, IsoDate } from './common'

export type EquipmentStatus = 'available' | 'checked_out' | 'sterilization' | 'maintenance' | 'lost'

export type ReturnCondition = 'good' | 'needs_sterilization' | 'needs_maintenance' | 'damaged'

export interface EquipmentUnit {
  id: Id
  itemId: Id
  serialNumber: string
  assetTag: string
  status: EquipmentStatus
  currentHolderId: Id | null
  currentCheckoutId: Id | null
  notes: string
}

/** Create / update body for POST /api/equipment/units and PUT /api/equipment/units/{id}. */
export interface EquipmentUnitInput {
  itemId: Id
  serialNumber: string
  assetTag: string
  notes: string
}

export interface EquipmentUnitDto extends EquipmentUnit {
  dueAt: IsoDate | null
  isOverdue: boolean
}

export interface EquipmentCheckout {
  id: Id
  equipmentUnitId: Id
  dentistId: Id
  checkedOutAt: IsoDate
  dueAt: IsoDate
  returnedAt: IsoDate | null
  returnCondition: ReturnCondition | null
  issuedBy: Id
  receivedBy: Id | null
  note: string
}

/** Checkout list row: the loan plus the unit it is for, so lists need no extra lookups. */
export interface EquipmentCheckoutDto extends EquipmentCheckout {
  itemId: Id
  assetTag: string
}

export interface EquipmentQuery {
  search?: string
  status?: EquipmentStatus
  itemId?: Id
  holderId?: Id
  overdueOnly?: boolean
}

export interface CheckoutQuery {
  equipmentUnitId?: Id
  dentistId?: Id
  openOnly?: boolean
}

export interface CheckOutCommand {
  equipmentUnitId: Id
  dentistId: Id
  dueAt: IsoDate
  note: string
}

/** Check-in maps condition → unit status: good→available, needs_sterilization→sterilization, needs_maintenance/damaged→maintenance. */
export interface CheckInCommand {
  equipmentUnitId: Id
  returnCondition: ReturnCondition
  note: string
}
