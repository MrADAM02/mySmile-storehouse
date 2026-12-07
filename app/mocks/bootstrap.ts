import { SEED_VERSION } from '~/utils/constants'
import { useDbStore } from './db.store'
import { generateSeed } from './seed'

/** Loads seed data on first visit (or when the seed format changed). */
export function ensureSeeded(): void {
  const db = useDbStore()
  if (db.seedVersion !== SEED_VERSION || db.users.length === 0) {
    db.$state = generateSeed(new Date())
  }
}

/** Throws away all local changes and regenerates the demo dataset relative to now. */
export function reseed(): void {
  useDbStore().$state = generateSeed(new Date())
}
