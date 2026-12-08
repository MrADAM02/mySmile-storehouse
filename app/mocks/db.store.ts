import { defineStore, type StateTree } from 'pinia'
import { pack, unpack } from './compact'
import type {
  Batch,
  EquipmentCheckout,
  EquipmentUnit,
  GoodsReceipt,
  IsoDate,
  IssueRequest,
  Item,
  ItemCategory,
  PurchaseOrder,
  StockMovement,
  Supplier,
  User,
} from '~/types'

/**
 * The mock "database". Only `app/services/*` may use it — it stands in for the .NET API.
 * Persisted to localStorage under `ebtisamaty:db`.
 */
export interface DbState {
  seedVersion: number | null
  seededAt: IsoDate | null
  users: User[]
  categories: ItemCategory[]
  items: Item[]
  batches: Batch[]
  movements: StockMovement[]
  issueRequests: IssueRequest[]
  equipmentUnits: EquipmentUnit[]
  equipmentCheckouts: EquipmentCheckout[]
  suppliers: Supplier[]
  purchaseOrders: PurchaseOrder[]
  goodsReceipts: GoodsReceipt[]
  /** Running counters for human-friendly document numbers. */
  counters: { request: number, purchaseOrder: number, goodsReceipt: number }
}

export function emptyDb(): DbState {
  return {
    seedVersion: null,
    seededAt: null,
    users: [],
    categories: [],
    items: [],
    batches: [],
    movements: [],
    issueRequests: [],
    equipmentUnits: [],
    equipmentCheckouts: [],
    suppliers: [],
    purchaseOrders: [],
    goodsReceipts: [],
    counters: { request: 0, purchaseOrder: 0, goodsReceipt: 0 },
  }
}

export const useDbStore = defineStore('db', {
  state: (): DbState => emptyDb(),
  persist: {
    // Column-wise + UUID-interned encoding keeps ~3 months of history well under the localStorage quota.
    serializer: { serialize: pack, deserialize: text => unpack(text) as StateTree },
  },
})
