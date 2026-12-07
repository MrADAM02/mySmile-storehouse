<script setup lang="ts">
import type { EquipmentStatus, EquipmentUnitDto } from '~/types'

definePageMeta({ roles: ['owner', 'storekeeper'] })

type Tab = 'all' | 'overdue' | EquipmentStatus
const TABS: Tab[] = ['all', 'checked_out', 'overdue', 'available', 'sterilization', 'maintenance', 'lost']

const { t } = useI18n()
const { ln } = useLocalized()
const fmt = useFormat()
const route = useRoute()
const router = useRouter()
const lookups = useLookups()
const { isReadOnly } = usePermissions()
const actions = useEquipmentActions()

const tab = ref<Tab>(TABS.includes(route.query.tab as Tab) ? (route.query.tab as Tab) : 'all')
const search = ref(String(route.query.q ?? ''))
watch([tab, search], () => router.replace({ query: { tab: tab.value === 'all' ? undefined : tab.value, q: search.value || undefined } }))

// ~15 units: fetch once, filter on the client (gives the tab counts too).
const { data: units, status, refresh } = useAsyncData('equipment-units', () => equipmentService.getEquipmentUnits(), { default: () => [] as EquipmentUnitDto[] })
const loading = computed(() => status.value === 'pending' && units.value.length === 0)

const matchesTab = (u: EquipmentUnitDto, tb: Tab) => tb === 'all' || (tb === 'overdue' ? u.isOverdue : u.status === tb)

const tabs = computed(() => TABS.map((v) => {
  const n = units.value.filter(u => matchesTab(u, v)).length
  return {
    label: v === 'all' ? t('common.all') : v === 'overdue' ? t('status.overdue') : t(`status.equipment.${v}`),
    value: v,
    badge: v !== 'all' && n > 0 ? { label: fmt.number(n), color: v === 'overdue' ? 'error' as const : 'neutral' as const, variant: 'subtle' as const } : undefined,
  }
}))

const filtered = computed(() => {
  const q = search.value.trim().toLowerCase()
  return units.value
    .filter(u => matchesTab(u, tab.value))
    .filter((u) => {
      if (!q) return true
      const item = lookups.item(u.itemId)
      const holder = lookups.user(u.currentHolderId)
      return [u.assetTag, u.serialNumber, item?.nameAr, item?.nameEn, holder?.nameAr, holder?.nameEn].some(f => f?.toLowerCase().includes(q))
    })
    // Overdue first, then due soonest, then by tag.
    .sort((a, b) => Number(b.isOverdue) - Number(a.isOverdue) || (a.dueAt ?? '~').localeCompare(b.dueAt ?? '~') || a.assetTag.localeCompare(b.assetTag))
})

const running = ref<string | null>(null)
async function runPrimary(u: EquipmentUnitDto) {
  const action = actions.primaryAction(u)
  if (!action) return
  running.value = u.id
  try {
    if (await action.run()) await refresh()
  }
  finally {
    running.value = null
  }
}
const afterChange = (changed: boolean) => changed && refresh()
</script>

<template>
  <AppPage :title="t('nav.equipment')" :read-only="isReadOnly">
    <template #toolbar>
      <UDashboardToolbar class="flex-wrap gap-2 py-2" :ui="{ right: 'w-full flex-wrap sm:w-auto sm:flex-nowrap' }">
        <template #left>
          <UTabs v-model="tab" :items="tabs" :content="false" size="sm" variant="link" class="-mb-px max-w-full overflow-x-auto" />
        </template>
        <template #right>
          <SearchInput v-model="search" :placeholder="t('equipment.searchPlaceholder')" />
        </template>
      </UDashboardToolbar>
    </template>

    <ListSkeleton v-if="loading" :rows="6" />

    <UEmpty
      v-else-if="filtered.length === 0"
      :icon="tab === 'overdue' ? 'i-lucide-alarm-clock-check' : 'i-lucide-search-x'"
      :title="tab === 'overdue' && !search ? t('equipment.noOverdue') : t('common.noResults')"
      variant="naked"
      class="py-12"
    />

    <ul v-else class="divide-y divide-default rounded-lg border border-default">
      <li v-for="u in filtered" :key="u.id" class="flex flex-wrap items-center gap-x-3 gap-y-2 px-3 py-3 sm:flex-nowrap sm:px-4" :class="u.isOverdue ? 'bg-error/5' : ''">
        <NuxtLink :to="`/equipment/${u.id}`" class="flex min-w-0 grow basis-full items-center gap-3 sm:basis-0">
          <div class="flex size-10 shrink-0 items-center justify-center rounded-lg bg-elevated text-muted">
            <UIcon name="i-lucide-stethoscope" class="size-5" />
          </div>
          <div class="min-w-0 flex-1">
            <p class="flex flex-wrap items-center gap-x-2 text-sm">
              <span class="font-medium text-highlighted">{{ ln(lookups.item(u.itemId)) }}</span>
              <span class="ltr-nums text-xs text-dimmed">{{ u.assetTag }}</span>
            </p>
            <p v-if="u.currentHolderId" class="truncate text-xs" :class="u.isOverdue ? 'text-error' : 'text-muted'">
              {{ ln(lookups.user(u.currentHolderId)) }}
              <template v-if="u.dueAt">
                · {{ t('equipment.due') }} {{ fmt.relative(u.dueAt) }}
              </template>
            </p>
            <p v-else-if="u.notes" class="truncate text-xs text-muted">
              {{ u.notes }}
            </p>
            <p v-else class="ltr-nums truncate text-xs text-dimmed">
              {{ u.serialNumber }}
            </p>
          </div>
        </NuxtLink>
        <div class="flex items-center gap-2 ms-13 sm:ms-0">
          <OverdueBadge v-if="u.isOverdue" size="xs" />
          <StatusBadge kind="equipment" :value="u.status" size="xs" />
          <template v-if="actions.primaryAction(u)">
            <UButton
              size="sm"
              :color="u.status === 'available' ? 'primary' : 'neutral'"
              :variant="u.status === 'available' ? 'soft' : 'outline'"
              :icon="actions.primaryAction(u)!.icon"
              :label="actions.primaryAction(u)!.label"
              :loading="running === u.id"
              @click="runPrimary(u)"
            />
          </template>
          <UDropdownMenu v-if="actions.moreActions(u, afterChange).length" :items="actions.moreActions(u, afterChange)" :content="{ align: 'end' }">
            <UButton size="sm" color="neutral" variant="ghost" icon="i-lucide-ellipsis-vertical" :aria-label="t('common.more')" />
          </UDropdownMenu>
        </div>
      </li>
    </ul>
  </AppPage>
</template>
