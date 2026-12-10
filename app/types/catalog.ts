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
  /** Picture shown for items of this category that have no photo of their own. */
  illustration: string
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
  /**
   * Item photo, or null to show the category illustration. The real API returns an https URL;
   * the mock returns `idb:` URLs that `mediaService.resolve()` turns into object URLs.
   */
  imageUrl: string | null
}

/** Create / update body for POST /api/items and PUT /api/items/{id}. */
export interface ItemInput extends Localized {
  sku: string
  barcode: string
  categoryId: Id
  type: ItemType
  unit: Unit
  minStock: number
  unitCost: Money
  /** Batch + expiry tracking (both together; consumables only). */
  trackBatch: boolean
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

/** What an item form does with the photo on save (UI state, not an API shape). */
export type ImageChange = { kind: 'keep' } | { kind: 'new', blob: Blob } | { kind: 'remove' }
