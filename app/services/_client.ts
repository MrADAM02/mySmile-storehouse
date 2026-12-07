/**
 * Mock transport for the service layer. Each service function wraps its work in `simulate()`,
 * which adds network-like latency and returns plain cloned DTOs — exactly what `$fetch` will
 * return once the ASP.NET Core API exists.
 */
import { toRaw } from 'vue'
import type { ApiErrorBody, Role, User } from '~/types'
import { MOCK_LATENCY } from '~/utils/constants'
import { type DbState, useDbStore } from '~/mocks/db.store'
import { useSessionStore } from '~/stores/session.store'

export class ApiError extends Error implements ApiErrorBody {
  constructor(
    public status: number,
    /** i18n key, e.g. "errors.insufficientStock". */
    public code: string,
    public details?: Record<string, unknown>,
  ) {
    super(code)
    this.name = 'ApiError'
  }
}

export function isApiError(e: unknown): e is ApiError {
  return e instanceof ApiError || (typeof e === 'object' && e !== null && (e as { name?: string }).name === 'ApiError')
}

function sleep(): Promise<void> {
  const ms = MOCK_LATENCY.min + Math.random() * (MOCK_LATENCY.max - MOCK_LATENCY.min)
  return new Promise(resolve => setTimeout(resolve, ms))
}

/** Deep-copies a result so callers never hold references into the store. */
function clone<T>(value: T): T {
  return value === undefined ? value : JSON.parse(JSON.stringify(value)) as T
}

/** Runs `fn` after simulated latency and returns a detached copy of its result. */
export async function simulate<T>(fn: () => T | Promise<T>): Promise<T> {
  await sleep()
  return clone(await fn())
}

/** Raw (non-reactive) tables for fast reads. Never mutate the result — use `writeDb`. */
export function readDb(): DbState {
  return toRaw(useDbStore().$state) as DbState
}

/** Mutates the DB through the reactive store so persistence picks it up. */
export function writeDb(mutate: (db: DbState) => void): void {
  useDbStore().$patch(state => mutate(state as DbState))
}

/** Current user, like the API would resolve from a bearer token. */
export function currentUser(): User {
  const user = useSessionStore().user
  if (!user) throw new ApiError(401, 'errors.unauthorized')
  return user
}

/** Throws 403 unless the current user has one of the roles. */
export function requireRole(...roles: Role[]): User {
  const user = currentUser()
  if (!roles.includes(user.role)) throw new ApiError(403, 'errors.forbidden')
  return user
}

export function notFound(entity: string): ApiError {
  return new ApiError(404, 'errors.notFound', { entity })
}

/** Placeholder for endpoints built in a later phase. */
export function notImplemented(): never {
  throw new ApiError(501, 'errors.notImplemented')
}

/** RFC 4122 v4 UUID; falls back to getRandomValues on insecure origins (e.g. phone over LAN IP). */
export function newId(): string {
  if (typeof crypto.randomUUID === 'function') return crypto.randomUUID()
  const b = crypto.getRandomValues(new Uint8Array(16))
  b[6] = (b[6]! & 0x0F) | 0x40
  b[8] = (b[8]! & 0x3F) | 0x80
  const h = [...b].map(x => x.toString(16).padStart(2, '0')).join('')
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`
}

export function nowIso(): string {
  return new Date().toISOString()
}

/** Case-insensitive match against any of the given fields (Arabic + English names, codes…). */
export function matchesSearch(search: string | undefined, ...fields: (string | null | undefined)[]): boolean {
  const q = search?.trim().toLowerCase()
  if (!q) return true
  return fields.some(f => f?.toLowerCase().includes(q))
}
