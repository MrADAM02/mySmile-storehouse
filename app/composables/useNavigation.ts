import type { NavigationMenuItem } from '@nuxt/ui'

/** Key of the pending-requests count; refresh it after handling a request. */
export const PENDING_REQUESTS_KEY = 'nav:pending-requests'
/** Key of the owner's purchase-order approval count. */
export const PENDING_APPROVALS_KEY = 'nav:pending-approvals'

/** Sidebar / bottom-nav entries for the signed-in role. Groups are rendered with separators. */
export function useNavigation() {
  const { t } = useI18n()
  const session = useSessionStore()
  const fmt = useFormat()

  // Queue size shown as a badge on "Issue requests" for staff.
  const { data: pending } = useAsyncData(
    PENDING_REQUESTS_KEY,
    async () => (session.role === 'storekeeper' || session.role === 'owner'
      ? (await issuesService.getIssueRequests({ status: 'pending' })).length
      : 0),
    { watch: [() => session.role], default: () => 0 },
  )
  const { data: approvals } = useAsyncData(
    PENDING_APPROVALS_KEY,
    async () => (session.role === 'owner' || session.role === 'storekeeper'
      ? (await purchasingService.getPurchaseOrders({ status: 'pending_approval' })).length
      : 0),
    { watch: [() => session.role], default: () => 0 },
  )
  const approvalsBadge = computed(() => (approvals.value > 0 ? { label: fmt.number(approvals.value), color: 'warning' as const, variant: 'subtle' as const } : undefined))
  const requestsBadge = computed(() => (pending.value > 0 ? { label: fmt.number(pending.value), color: 'warning' as const, variant: 'subtle' as const } : undefined))

  const groups = computed<NavigationMenuItem[][]>(() => {
    switch (session.role) {
      case 'storekeeper':
        return [
          [
            { label: t('nav.dashboard'), icon: 'i-lucide-layout-dashboard', to: '/dashboard' },
            { label: t('nav.requests'), icon: 'i-lucide-inbox', to: '/requests', badge: requestsBadge.value },
            { label: t('nav.directIssue'), icon: 'i-lucide-hand-helping', to: '/issue' },
            { label: t('nav.items'), icon: 'i-lucide-package', to: '/items' },
            { label: t('nav.equipment'), icon: 'i-lucide-stethoscope', to: '/equipment' },
            { label: t('nav.adjustments'), icon: 'i-lucide-sliders-horizontal', to: '/adjustments' },
          ],
          [
            { label: t('nav.purchaseOrders'), icon: 'i-lucide-shopping-cart', to: '/purchase-orders' },
            { label: t('nav.suppliers'), icon: 'i-lucide-truck', to: '/suppliers' },
            { label: t('nav.movements'), icon: 'i-lucide-history', to: '/movements' },
          ],
        ]
      case 'owner':
        return [
          [
            { label: t('nav.dashboard'), icon: 'i-lucide-layout-dashboard', to: '/dashboard' },
            { label: t('nav.approvals'), icon: 'i-lucide-badge-check', to: '/approvals', badge: approvalsBadge.value },
            { label: t('nav.reports'), icon: 'i-lucide-chart-column', to: '/reports', exact: true },
            { label: t('nav.comparison'), icon: 'i-lucide-users', to: '/reports/comparison' },
            { label: t('nav.movements'), icon: 'i-lucide-history', to: '/movements' },
          ],
          [
            { label: t('nav.items'), icon: 'i-lucide-package', to: '/items' },
            { label: t('nav.requests'), icon: 'i-lucide-inbox', to: '/requests', badge: requestsBadge.value },
            { label: t('nav.equipment'), icon: 'i-lucide-stethoscope', to: '/equipment' },
            { label: t('nav.purchaseOrders'), icon: 'i-lucide-shopping-cart', to: '/purchase-orders' },
            { label: t('nav.suppliers'), icon: 'i-lucide-truck', to: '/suppliers' },
          ],
        ]
      case 'dentist':
        return [[
          { label: t('nav.newRequest'), icon: 'i-lucide-circle-plus', to: '/my/request' },
          { label: t('nav.myRequests'), icon: 'i-lucide-clipboard-list', to: '/my/requests' },
          { label: t('nav.myEquipment'), icon: 'i-lucide-stethoscope', to: '/my/equipment' },
          { label: t('nav.myConsumption'), icon: 'i-lucide-chart-pie', to: '/my/consumption' },
        ]]
      default:
        return []
    }
  })

  const footer = computed<NavigationMenuItem[]>(() => [
    { label: t('nav.settings'), icon: 'i-lucide-settings', to: '/settings' },
  ])

  return { groups, footer }
}
