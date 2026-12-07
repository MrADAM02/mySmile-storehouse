import type { Id, IsoDay, Localized, Money } from './common'

export type ItemType = 'consumable' | 'equipment'

export type Unit =
  | 'box'
  | 'piece'
  | 'cartridge'
  | 'pack'
  | 'syringe'
  | 'bottle'
  | 'kit'
  | 'pair'
  | 'roll'
  | 'tube'
  | 'set'
  | 'vial'
  | 'pouch'

export interface ItemCategory extends Localized {
  id: Id
  /** Iconify name, e.g. "i-lucide-syringe". */
  icon: string
}

export interface Item extends Localized {
  id: Id
  sku: string
  barcode: string
  categoryId: Id
  type: ItemType
  unit: Unit
  minStock: number
  unitCost: Money
  trackBatch: boolean
  trackExpiry: boolean
  isActive: boolean
}

export type StockLevel = 'ok' | 'low' | 'out'

/** Item + figures computed by the service from the movement ledger. */
export interface ItemListDto extends Item {
  onHand: number
  stockLevel: StockLevel
  stockValue: Money
  nearestExpiry: IsoDay | null
  /** Present only when `type === 'equipment'`. */
  equipment?: { total: number, available: number }
}

export interface ItemQuery {
  search?: string
  categoryId?: Id
  type?: ItemType
  stockLevel?: StockLevel
}
