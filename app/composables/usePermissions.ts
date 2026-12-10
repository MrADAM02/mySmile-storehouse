import type { Role } from '~/types'

/** UI permissions per role. Services enforce the same rules (403), like the real API will. */
export const PERMISSIONS = {
  'requests.handle': ['storekeeper'],
  'issue.direct': ['storekeeper'],
  'equipment.manage': ['storekeeper'],
  'stock.adjust': ['storekeeper'],
  'items.manage': ['storekeeper'],
  'stock.receive': ['storekeeper'],
  'suppliers.manage': ['storekeeper'],
  'po.manage': ['storekeeper'],
  'po.approve': ['owner'],
  'reports.view': ['owner'],
  'movements.view': ['owner', 'storekeeper'],
  'request.create': ['dentist'],
} as const satisfies Record<string, readonly Role[]>

export type Permission = keyof typeof PERMISSIONS

export function usePermissions() {
  const session = useSessionStore()
  const can = (permission: Permission): boolean => {
    const role = session.role
    return !!role && (PERMISSIONS[permission] as readonly Role[]).includes(role)
  }
  const isReadOnly = computed(() => session.role === 'owner')
  return { can, isReadOnly }
}
