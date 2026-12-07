import type { Role } from '~/types'

export const STAFF_ROLES: Role[] = ['owner', 'storekeeper']
export const ALL_ROLES: Role[] = ['owner', 'storekeeper', 'dentist']

/** Landing page for each role. */
export function homeForRole(role: Role): string {
  return role === 'dentist' ? '/my/request' : '/dashboard'
}

/** Two-letter avatar initials from a display name, skipping honorifics like "Dr." / "د.". */
export function initialsOf(name: string): string {
  const parts = name
    .replace(/^(Dr\.?|د\.?)\s+/i, '')
    .split(/\s+/)
    .filter(Boolean)
    .map(p => p.replace(/^(Al-|ال)/i, ''))
  const first = parts[0]?.[0] ?? ''
  const last = parts.length > 1 ? (parts[parts.length - 1]?.[0] ?? '') : ''
  return (first + last).toUpperCase()
}
