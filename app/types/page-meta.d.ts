import type { Role } from './users'

declare module '#app' {
  interface PageMeta {
    /** Roles allowed on this page (enforced by middleware/auth.global.ts). Omit = any signed-in user. */
    roles?: Role[]
  }
}

export {}
