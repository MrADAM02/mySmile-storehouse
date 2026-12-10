/**
 * Mock blob storage for item photos (stands in for the API's file storage).
 * IndexedDB, not localStorage: photos would exhaust localStorage's ~5 MB within a few dozen items.
 */
const DB_NAME = 'ebtisamaty-media'
const STORE = 'images'

let dbPromise: Promise<IDBDatabase> | null = null

function open(): Promise<IDBDatabase> {
  dbPromise ??= new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1)
    req.onupgradeneeded = () => req.result.createObjectStore(STORE)
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => {
      dbPromise = null
      reject(req.error)
    }
  })
  return dbPromise
}

async function run<T>(mode: IDBTransactionMode, op: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await open()
  return new Promise((resolve, reject) => {
    const req = op(db.transaction(STORE, mode).objectStore(STORE))
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })
}

export const imageStore = {
  put: (key: string, blob: Blob) => run('readwrite', s => s.put(blob, key)).then(() => undefined),
  get: (key: string) => run<Blob | undefined>('readonly', s => s.get(key)),
  delete: (key: string) => run('readwrite', s => s.delete(key)).then(() => undefined),
  clear: () => run('readwrite', s => s.clear()).then(() => undefined),
}

/** `idb:items/<id>?v=<n>` → `items/<id>` */
export function idbKey(url: string): string | null {
  return url.startsWith('idb:') ? url.slice(4).split('?')[0]! : null
}
