<script setup lang="ts">
import type { NotificationSeverity } from '~/types'
import type { NotificationRow } from '~/composables/useNotifications'

/** Header bell: unread count, and a list of what needs the signed-in user's attention. */
const { t } = useI18n()
const fmt = useFormat()
const { ln } = useLocalized()
const lookups = useLookups()
const session = useSessionStore()
const { rows, unreadCount, refresh, markRead, markAllRead } = useNotifications()

const open = ref(false)
// Opening the list always shows fresh data; the badge also refreshes every minute and on return to the tab.
watch(open, (v) => {
  if (v) refresh()
})
let timer: ReturnType<typeof setInterval> | undefined
function refreshIfVisible() {
  if (document.visibilityState === 'visible') refresh()
}
onMounted(() => {
  timer = setInterval(refreshIfVisible, 60_000)
  document.addEventListener('visibilitychange', refreshIfVisible)
})
onBeforeUnmount(() => {
  clearInterval(timer)
  document.removeEventListener('visibilitychange', refreshIfVisible)
})

interface View { id: string, unread: boolean, severity: NotificationSeverity, at: string | null, icon: string, title: string, description: string, to: string }

const isOwner = computed(() => session.role === 'owner')
const count = (key: string, n: number) => t(key, { n: fmt.number(n) }, n)

function present(n: NotificationRow): View {
  const base = { id: n.id, unread: n.unread, severity: n.severity, at: n.at }
  switch (n.kind) {
    case 'request_new':
      return { ...base, icon: 'i-lucide-inbox', title: t('notifications.requestNew', { number: n.number }), description: [ln(lookups.user(n.dentistId)), count('notifications.lines', n.lineCount)].filter(Boolean).join(' · '), to: `/requests/${n.requestId}` }
    case 'request_decided':
      return {
        ...base,
        icon: n.status === 'rejected' ? 'i-lucide-circle-x' : n.status === 'partial' ? 'i-lucide-package-minus' : 'i-lucide-circle-check',
        title: t(`notifications.request_${n.status}`, { number: n.number }),
        description: n.status === 'rejected' ? (n.reason ?? '') : t(`notifications.request_${n.status}Hint`),
        to: `/my/requests/${n.requestId}`,
      }
    case 'po_awaiting_approval':
      return { ...base, icon: 'i-lucide-badge-check', title: t('notifications.poAwaiting', { number: n.number }), description: [ln(n.supplier), fmt.money(n.total)].filter(Boolean).join(' · '), to: `/purchase-orders/${n.poId}` }
    case 'po_decided':
      return {
        ...base,
        icon: n.status === 'approved' ? 'i-lucide-send' : 'i-lucide-circle-x',
        title: t(`notifications.po_${n.status}`, { number: n.number }),
        description: n.status === 'approved' ? t('notifications.po_approvedHint') : (n.reason ?? ''),
        to: `/purchase-orders/${n.poId}`,
      }
    case 'stock_out':
      return { ...base, icon: 'i-lucide-package-x', title: count('notifications.stockOut', n.count), description: t('notifications.stockOutHint'), to: '/items?stock=out' }
    case 'stock_low':
      return { ...base, icon: 'i-lucide-triangle-alert', title: count('dashboard.alerts.lowStock', n.count), description: t('notifications.stockLowHint'), to: '/items?stock=low' }
    case 'lots_expired':
      return { ...base, icon: 'i-lucide-calendar-x', title: count('dashboard.alerts.expired', n.count), description: fmt.money(n.value), to: isOwner.value ? '/reports?tab=stock' : '/dashboard?expiry=expired' }
    case 'lots_expiring':
      return { ...base, icon: 'i-lucide-calendar-clock', title: count('dashboard.alerts.expiring', n.count), description: fmt.money(n.value), to: isOwner.value ? '/items' : '/dashboard?expiry=d30' }
    case 'equipment_overdue':
      return { ...base, icon: 'i-lucide-alarm-clock', title: count('dashboard.alerts.overdue', n.count), description: t('notifications.overdueHint'), to: '/equipment?tab=overdue' }
    case 'my_equipment_overdue':
      return { ...base, icon: 'i-lucide-alarm-clock', title: t('notifications.returnEquipment', { name: ln(lookups.item(n.itemId)) || n.assetTag }), description: t('notifications.wasDue', { tag: n.assetTag, date: fmt.date(n.dueAt) }), to: '/my/equipment' }
  }
}

const views = computed(() => rows.value.map(present))
const badge = computed(() => (unreadCount.value > 9 ? '9+' : fmt.number(unreadCount.value)))
const label = computed(() => (unreadCount.value
  ? t('notifications.labelUnread', { n: fmt.number(unreadCount.value) }, unreadCount.value)
  : t('notifications.title')))

const tone: Record<NotificationSeverity, string> = {
  info: 'bg-info/10 text-info',
  success: 'bg-success/10 text-success',
  warning: 'bg-warning/10 text-warning',
  error: 'bg-error/10 text-error',
}

function follow(v: View) {
  markRead(v.id)
  open.value = false
}
</script>

<template>
  <UPopover v-model:open="open" :content="{ align: 'end', sideOffset: 6, collisionPadding: 8 }" :ui="{ content: 'w-[min(24rem,calc(100vw-1rem))] overflow-hidden' }">
    <UChip :show="unreadCount > 0" :text="badge" color="error" size="3xl" inset>
      <UButton color="neutral" variant="ghost" icon="i-lucide-bell" :aria-label="label" data-testid="notification-bell" />
    </UChip>

    <template #content>
      <div class="flex items-center justify-between gap-2 border-b border-default px-4 py-2.5">
        <h2 class="font-semibold text-highlighted">
          {{ t('notifications.title') }}
        </h2>
        <UButton v-if="unreadCount > 0" size="xs" color="neutral" variant="ghost" icon="i-lucide-check-check" :label="t('notifications.markAllRead')" @click="markAllRead" />
      </div>

      <UEmpty v-if="views.length === 0" icon="i-lucide-bell-off" :title="t('notifications.empty')" :description="t('notifications.emptyHint')" variant="naked" class="py-8" />
      <ul v-else class="max-h-[min(28rem,70dvh)] divide-y divide-default overflow-y-auto" data-testid="notification-list">
        <li v-for="v in views" :key="v.id">
          <NuxtLink
            :to="v.to"
            class="flex items-start gap-3 px-4 py-3 outline-none hover:bg-elevated/50 focus-visible:bg-elevated/60"
            :class="v.unread ? 'bg-primary/5' : ''"
            @click="follow(v)"
          >
            <span class="flex size-8 shrink-0 items-center justify-center rounded-full" :class="tone[v.severity]">
              <UIcon :name="v.icon" class="size-4" />
            </span>
            <span class="min-w-0 flex-1">
              <span class="block text-sm" :class="v.unread ? 'font-semibold text-highlighted' : 'text-default'">{{ v.title }}</span>
              <span v-if="v.description" class="line-clamp-2 text-xs text-muted">{{ v.description }}</span>
              <span v-if="v.at" class="block text-xs text-dimmed">{{ fmt.relative(v.at) }}</span>
            </span>
            <span v-if="v.unread" class="mt-1.5 size-2 shrink-0 rounded-full bg-primary">
              <span class="sr-only">{{ t('notifications.unread') }}</span>
            </span>
          </NuxtLink>
        </li>
      </ul>
    </template>
  </UPopover>
</template>
