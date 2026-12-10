import { SEED_VERSION } from '~/utils/constants'
import { useDbStore } from './db.store'
import { generateSeed } from './seed'
import { imageStore } from './image-store'

/** Item photos belong to the old dataset: drop them with it. */
function clearPhotos(): Promise<void> {
  return typeof indexedDB === 'undefined' ? Promise.resolve() : imageStore.clear().catch(() => undefined)
}

/** Loads seed data on first visit (or when the seed format changed). */
export function ensureSeeded(): void {
  const db = useDbStore()
  if (db.seedVersion !== SEED_VERSION || db.users.length === 0) {
    db.$state = generateSeed(new Date())
    void clearPhotos()
  }
}

/** Throws away all local changes and regenerates the demo dataset relative to now. */
export async function reseed(): Promise<void> {
  useDbStore().$state = generateSeed(new Date())
  await clearPhotos()
}
