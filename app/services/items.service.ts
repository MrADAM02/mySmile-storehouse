import type { BatchDto, Id, Item, ItemCategory, ItemInput, ItemListDto, ItemQuery, Unit } from '~/types'
import type { DbState } from '~/mocks/db.store'
import { batchDtos, itemDtos } from '~/mocks/ledger'
import { imageStore } from '~/mocks/image-store'
import { ApiError, currentUser, matchesSearch, newId, notFound, readDb, requireRole, simulate, writeDb } from './_client'

export const UNITS: Unit[] = ['box', 'piece', 'cartridge', 'pack', 'syringe', 'bottle', 'kit', 'pair', 'roll', 'tube', 'set', 'vial', 'pouch']

/** EAN-8 / UPC-A / EAN-13 / GTIN-14 lengths; digits only. */
const BARCODE_RE = /^\d{8,14}$/
const SKU_RE = /^[A-Z0-9][A-Z0-9-]{1,23}$/

function validate(input: ItemInput, db: DbState, selfId?: Id): ItemInput {
  const clean: ItemInput = {
    nameAr: input.nameAr.trim(),
    nameEn: input.nameEn.trim(),
    sku: input.sku.trim().toUpperCase(),
    barcode: input.barcode.replace(/\s/g, ''),
    categoryId: input.categoryId,
    type: input.type,
    unit: input.unit,
    minStock: input.minStock,
    unitCost: Math.round(input.unitCost * 100) / 100,
    trackBatch: input.type === 'consumable' && input.trackBatch,
  }
  const others = db.items.filter(i => i.id !== selfId)
  if (!clean.nameAr || !clean.nameEn) throw new ApiError(400, 'errors.nameRequired', { field: !clean.nameAr ? 'nameAr' : 'nameEn' })
  if (!SKU_RE.test(clean.sku)) throw new ApiError(400, 'errors.invalidSku', { field: 'sku' })
  if (others.some(i => i.sku.toUpperCase() === clean.sku)) throw new ApiError(409, 'errors.duplicateSku', { field: 'sku' })
  if (clean.barcode && !BARCODE_RE.test(clean.barcode)) throw new ApiError(400, 'errors.invalidBarcode', { field: 'barcode' })
  if (clean.barcode && others.some(i => i.barcode === clean.barcode)) throw new ApiError(409, 'errors.duplicateBarcode', { field: 'barcode' })
  if (!db.categories.some(c => c.id === clean.categoryId)) throw new ApiError(400, 'errors.categoryRequired', { field: 'categoryId' })
  if (clean.type !== 'consumable' && clean.type !== 'equipment') throw new ApiError(400, 'errors.invalidState', { field: 'type' })
  if (!UNITS.includes(clean.unit)) throw new ApiError(400, 'errors.invalidState', { field: 'unit' })
  if (!Number.isInteger(clean.minStock) || clean.minStock < 0 || clean.minStock > 100_000) throw new ApiError(400, 'errors.invalidMinStock', { field: 'minStock' })
  if (!Number.isFinite(clean.unitCost) || clean.unitCost < 0 || clean.unitCost > 1_000_000) throw new ApiError(400, 'errors.invalidPrice', { field: 'unitCost' })
  return clean
}

/** Anything recorded against the item: it is then history and cannot be deleted. */
function hasHistory(db: DbState, id: Id): boolean {
  return db.movements.some(m => m.itemId === id)
    || db.batches.some(b => b.itemId === id)
    || db.equipmentUnits.some(u => u.itemId === id)
    || db.issueRequests.some(r => r.lines.some(l => l.itemId === id))
    || db.purchaseOrders.some(p => p.lines.some(l => l.itemId === id))
}

const imageKey = (id: Id) => `items/${id}`

export const itemsService = {
  /** GET /api/items?search=&categoryId=&type=&stockLevel= */
  getItems(query: ItemQuery = {}): Promise<ItemListDto[]> {
    return simulate(() => {
      currentUser()
      return itemDtos(readDb(), new Date())
        .filter(i => i.isActive)
        .filter(i => !query.categoryId || i.categoryId === query.categoryId)
        .filter(i => !query.type || i.type === query.type)
        .filter(i => !query.stockLevel || i.stockLevel === query.stockLevel)
        .filter(i => matchesSearch(query.search, i.nameAr, i.nameEn, i.sku, i.barcode))
    })
  },

  /** GET /api/items/{id} */
  getItemById(id: Id): Promise<ItemListDto> {
    return simulate(() => {
      currentUser()
      const item = itemDtos(readDb(), new Date()).find(i => i.id === id)
      if (!item) throw notFound('item')
      return item
    })
  },

  /** GET /api/categories */
  getCategories(): Promise<ItemCategory[]> {
    return simulate(() => {
      currentUser()
      return readDb().categories
    })
  },

  /** GET /api/items/{id}/batches?includeEmpty= — sorted by expiry (FEFO order). */
  getBatches(itemId: Id, includeEmpty = false): Promise<BatchDto[]> {
    return simulate(() => {
      currentUser()
      return batchDtos(readDb(), new Date(), itemId)
        .filter(b => includeEmpty || b.onHand > 0)
        .sort((a, b) => (a.expiryDate ?? '9999').localeCompare(b.expiryDate ?? '9999'))
    })
  },

  /** GET /api/items/next-sku?categoryId= — next number in the category's SKU series ("RST-016"). */
  getNextSku(categoryId: Id): Promise<string> {
    return simulate(() => {
      requireRole('storekeeper')
      const db = readDb()
      const counts = new Map<string, number>()
      let max = 0
      for (const i of db.items.filter(x => x.categoryId === categoryId)) {
        const m = /^([A-Z]+)-(\d+)$/.exec(i.sku)
        if (m) counts.set(m[1]!, (counts.get(m[1]!) ?? 0) + 1)
      }
      const prefix = [...counts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0]
        ?? (db.categories.find(c => c.id === categoryId)?.nameEn ?? 'ITM').replace(/[^A-Za-z]/g, '').slice(0, 3).toUpperCase().padEnd(3, 'X')
      for (const i of db.items) {
        const m = new RegExp(`^${prefix}-(\\d+)$`).exec(i.sku)
        if (m) max = Math.max(max, Number(m[1]))
      }
      return `${prefix}-${String(max + 1).padStart(3, '0')}`
    })
  },

  /** POST /api/items — storekeeper adds a catalogue item (consumable or equipment model). */
  createItem(input: ItemInput): Promise<Item> {
    return simulate(() => {
      requireRole('storekeeper')
      const clean = validate(input, readDb())
      const item: Item = { id: newId(), ...clean, trackExpiry: clean.trackBatch, isActive: true, imageUrl: null }
      writeDb(d => d.items.push(item))
      return item
    })
  },

  /** PUT /api/items/{id} — type and batch tracking are fixed once stock or units exist. */
  updateItem(id: Id, input: ItemInput): Promise<Item> {
    return simulate(() => {
      requireRole('storekeeper')
      const db = readDb()
      const current = db.items.find(i => i.id === id)
      if (!current) throw notFound('item')
      const clean = validate(input, db, id)
      const used = hasHistory(db, id)
      if (used && clean.type !== current.type) throw new ApiError(409, 'errors.itemTypeLocked', { field: 'type' })
      if (used && clean.trackBatch !== current.trackBatch) throw new ApiError(409, 'errors.batchTrackingLocked', { field: 'trackBatch' })
      writeDb((d) => {
        Object.assign(d.items.find(i => i.id === id)!, clean, { trackExpiry: clean.trackBatch })
      })
      return readDb().items.find(i => i.id === id)!
    })
  },

  /** DELETE /api/items/{id} — only items with no history (a mistaken entry). */
  deleteItem(id: Id): Promise<void> {
    return simulate(async () => {
      requireRole('storekeeper')
      const db = readDb()
      if (!db.items.some(i => i.id === id)) throw notFound('item')
      if (hasHistory(db, id)) throw new ApiError(409, 'errors.itemInUse')
      await imageStore.delete(imageKey(id)).catch(() => undefined)
      writeDb((d) => {
        d.items = d.items.filter(i => i.id !== id)
      })
    })
  },

  /** PUT /api/items/{id}/image (multipart) — `image` is the already-resized thumbnail. */
  setItemImage(id: Id, image: Blob): Promise<Item> {
    return simulate(async () => {
      requireRole('storekeeper')
      if (!readDb().items.some(i => i.id === id)) throw notFound('item')
      await imageStore.put(imageKey(id), image)
      writeDb((d) => {
        d.items.find(i => i.id === id)!.imageUrl = `idb:${imageKey(id)}?v=${Date.now()}`
      })
      return readDb().items.find(i => i.id === id)!
    })
  },

  /** DELETE /api/items/{id}/image — back to the category illustration. */
  removeItemImage(id: Id): Promise<Item> {
    return simulate(async () => {
      requireRole('storekeeper')
      if (!readDb().items.some(i => i.id === id)) throw notFound('item')
      await imageStore.delete(imageKey(id)).catch(() => undefined)
      writeDb((d) => {
        d.items.find(i => i.id === id)!.imageUrl = null
      })
      return readDb().items.find(i => i.id === id)!
    })
  },
}
