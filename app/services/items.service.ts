import type { BatchDto, Id, ItemCategory, ItemListDto, ItemQuery } from '~/types'
import { batchDtos, itemDtos } from '~/mocks/ledger'
import { currentUser, matchesSearch, notFound, readDb, simulate } from './_client'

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
}
