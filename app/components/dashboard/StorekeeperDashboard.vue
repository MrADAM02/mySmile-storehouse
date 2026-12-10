<script setup lang="ts">
import type { BatchDto, DashboardSummary, IssueRequest } from '~/types'

/** The storekeeper's morning view: what needs doing now, oldest / most urgent first. */
const props = defineProps<{ summary: DashboardSummary | null, loading: boolean }>()

const { t } = useI18n()
const { ln } = useLocalized()
const fmt = useFormat()
const lookups = useLookups()

const { data: pending } = useAsyncData(
  'dashboard:pending-requests',
  async () => (await issuesService.getIssueRequests({ status: 'pending' }))
    .sort((a, b) => a.requestedAt.localeCompare(b.requestedAt)),
  { default: () => [] as IssueRequest[] },
)

type ExpiryTab = 'expired' | 'd30' | 'd60' | 'd90'
const EXPIRY_TABS: ExpiryTab[] = ['expired', 'd30', 'd60', 'd90']
const route = useRoute()
/** `?expiry=d30` (e.g. from a notification) picks the tab; otherwise the most urgent non-empty one. */
const requestedExpiryTab = computed(() => EXPIRY_TABS.find(k => k === route.query.expiry))
const expiryTab = ref<ExpiryTab>(requestedExpiryTab.value ?? 'd30')
const expiryTabs = computed(() => EXPIRY_TABS.map(k => ({
  label: t(`dashboard.expiryTabs.${k}`),
  value: k,
  badge: props.summary ? fmt.number(props.summary.expiring[k].length) : undefined,
})))
// Open on the most urgent non-empty bucket.
watch(() => props.summary, (s) => {
  if (!s) return
  expiryTab.value = requestedExpiryTab.value ?? (s.expiring.expired.length ? 'expired' : 'd30')
}, { immediate: true })
const expiryRows = computed<BatchDto[]>(() => props.summary?.expiring[expiryTab.value] ?? [])

const s = computed(() => props.summary)
</script>

<template>
  <div class="space-y-6">
    <div class="grid grid-cols-2 gap-3 xl:grid-cols-4">
      <KpiCard
        :label="t('dashboard.pendingRequests')"
        :value="fmt.number(s?.pendingRequests ?? 0)"
        icon="i-lucide-inbox"
        color="warning"
        to="/requests?tab=pending"
        :loading="props.loading"
      />
      <KpiCard
        :label="t('dashboard.lowStock')"
        :value="fmt.number(s?.lowStockItems.length ?? 0)"
        icon="i-lucide-triangle-alert"
        color="error"
        to="/items?stock=low"
        :loading="props.loading"
      />
      <KpiCard
        :label="t('dashboard.expiring30')"
        :value="fmt.number(s?.expiring.d30.length ?? 0)"
        :hint="s?.expiring.expired.length ? t('dashboard.expiredOnShelf', { n: fmt.number(s.expiring.expired.length) }) : undefined"
        icon="i-lucide-calendar-clock"
        color="warning"
        :loading="props.loading"
      />
      <KpiCard
        :label="t('dashboard.overdueEquipment')"
        :value="fmt.number(s?.overdueEquipment.length ?? 0)"
        icon="i-lucide-alarm-clock"
        color="error"
        to="/equipment?tab=overdue"
        :loading="props.loading"
      />
    </div>

    <div class="grid grid-cols-1 gap-4 lg:grid-cols-2">
      <!-- Requests waiting, oldest first -->
      <UCard :ui="{ body: 'p-0 sm:p-0' }">
        <template #header>
          <div class="flex items-center justify-between gap-2">
            <h2 class="font-semibold text-highlighted">
              {{ t('dashboard.waitingRequests') }}
            </h2>
            <UButton to="/requests?tab=pending" size="xs" color="neutral" variant="ghost" :label="t('common.viewAll')" trailing-icon="i-lucide-arrow-right" />
          </div>
        </template>
        <ListSkeleton v-if="props.loading && pending.length === 0" :rows="3" class="p-4" />
        <UEmpty v-else-if="pending.length === 0" icon="i-lucide-inbox" :title="t('dashboard.noPending')" variant="naked" class="py-8" />
        <ul v-else class="divide-y divide-default">
          <li v-for="r in pending.slice(0, 5)" :key="r.id">
            <NuxtLink :to="`/requests/${r.id}`" class="flex items-center gap-3 px-4 py-3 hover:bg-elevated/50">
              <UserAvatar :user="lookups.user(r.dentistId)" size="sm" />
              <div class="min-w-0 flex-1">
                <p class="truncate text-sm font-medium text-highlighted">
                  {{ ln(lookups.user(r.dentistId)) }}
                </p>
                <p class="text-xs text-muted">
                  <span class="ltr-nums">{{ r.number }}</span> · {{ t('requests.lines', { n: fmt.number(r.lines.length) }, r.lines.length) }}
                </p>
              </div>
              <span class="shrink-0 text-xs text-dimmed">{{ fmt.relative(r.requestedAt) }}</span>
              <DirIcon name="i-lucide-chevron-right" class="size-4 shrink-0 text-dimmed" />
            </NuxtLink>
          </li>
        </ul>
      </UCard>

      <!-- Low stock -->
      <UCard :ui="{ body: 'p-0 sm:p-0' }">
        <template #header>
          <div class="flex items-center justify-between gap-2">
            <h2 class="font-semibold text-highlighted">
              {{ t('dashboard.lowStock') }}
            </h2>
            <UButton
              v-if="s?.lowStockItems.length"
              to="/purchase-orders/new"
              size="xs"
              color="primary"
              variant="soft"
              icon="i-lucide-shopping-cart"
              :label="t('dashboard.reorder')"
            />
          </div>
        </template>
        <ListSkeleton v-if="props.loading" :rows="3" class="p-4" />
        <UEmpty v-else-if="!s?.lowStockItems.length" icon="i-lucide-package-check" :title="t('dashboard.noLowStock')" variant="naked" class="py-8" />
        <ul v-else class="divide-y divide-default">
          <li v-for="item in s.lowStockItems" :key="item.id">
            <NuxtLink :to="`/items/${item.id}`" class="flex items-center gap-3 px-4 py-3 hover:bg-elevated/50">
              <ItemThumb :item="item" size="sm" />
              <div class="min-w-0 flex-1">
                <p class="truncate text-sm font-medium text-highlighted">
                  {{ ln(item) }}
                </p>
                <div class="mt-1.5 flex items-center gap-2">
                  <div class="h-1.5 flex-1 rounded-full bg-elevated">
                    <div
                      class="h-full rounded-full"
                      :class="item.stockLevel === 'out' ? 'bg-error' : 'bg-warning'"
                      :style="{ width: `${Math.min(100, (item.onHand / Math.max(1, item.minStock)) * 100)}%` }"
                    />
                  </div>
                  <span class="w-28 shrink-0 text-end text-xs tabular-nums text-muted">
                    {{ t('dashboard.onHandOfMin', { n: fmt.number(item.onHand), min: fmt.number(item.minStock) }) }}
                  </span>
                </div>
              </div>
              <StatusBadge kind="stock" :value="item.stockLevel" />
            </NuxtLink>
          </li>
        </ul>
      </UCard>

      <!-- Expiring lots: 30 / 60 / 90 days + expired still on the shelf -->
      <UCard :ui="{ body: 'p-0 sm:p-0' }">
        <template #header>
          <div class="space-y-3">
            <h2 class="font-semibold text-highlighted">
              {{ t('dashboard.expiringTitle') }}
            </h2>
            <UTabs v-model="expiryTab" :items="expiryTabs" :content="false" size="xs" class="w-full" />
          </div>
        </template>
        <ListSkeleton v-if="props.loading" :rows="3" class="p-4" />
        <UEmpty v-else-if="expiryRows.length === 0" icon="i-lucide-calendar-check" :title="t('dashboard.noExpiring')" variant="naked" class="py-8" />
        <ul v-else class="max-h-80 divide-y divide-default overflow-y-auto">
          <li v-for="b in expiryRows" :key="b.id" class="flex items-center gap-3 px-4 py-3">
            <ItemThumb :item="lookups.item(b.itemId)" size="sm" />
            <div class="min-w-0 flex-1">
              <NuxtLink :to="`/items/${b.itemId}`" class="block truncate text-sm font-medium text-highlighted hover:underline">
                {{ ln(lookups.item(b.itemId)) }}
              </NuxtLink>
              <p class="text-xs text-muted">
                <bdi class="ltr-nums">{{ b.lotNumber }}</bdi>
                · {{ fmt.qty(b.onHand, lookups.item(b.itemId)?.unit) }}
                · <bdi>{{ b.expiryDate ? fmt.day(b.expiryDate) : '' }}</bdi>
              </p>
            </div>
            <UButton
              v-if="b.expiryStatus === 'expired'"
              :to="`/adjustments?item=${b.itemId}`"
              size="xs"
              color="error"
              variant="soft"
              icon="i-lucide-trash-2"
              :label="t('dashboard.writeOff')"
            />
            <span v-else class="shrink-0 text-xs font-medium tabular-nums" :class="(b.daysToExpiry ?? 99) <= 30 ? 'text-warning' : 'text-muted'">
              {{ t('dashboard.inDays', { n: fmt.number(b.daysToExpiry ?? 0) }, b.daysToExpiry ?? 0) }}
            </span>
          </li>
        </ul>
      </UCard>

      <!-- Overdue equipment -->
      <UCard :ui="{ body: 'p-0 sm:p-0' }">
        <template #header>
          <h2 class="font-semibold text-highlighted">
            {{ t('dashboard.overdueEquipment') }}
          </h2>
        </template>
        <ListSkeleton v-if="props.loading" :rows="2" class="p-4" />
        <UEmpty v-else-if="!s?.overdueEquipment.length" icon="i-lucide-badge-check" :title="t('dashboard.noOverdue')" variant="naked" class="py-8" />
        <ul v-else class="divide-y divide-default">
          <li v-for="u in s.overdueEquipment" :key="u.id">
            <NuxtLink :to="`/equipment/${u.id}`" class="flex items-center gap-3 px-4 py-3 hover:bg-elevated/50">
              <div class="flex size-9 shrink-0 items-center justify-center rounded-full bg-error/10 text-error">
                <UIcon name="i-lucide-alarm-clock" class="size-4" />
              </div>
              <div class="min-w-0 flex-1">
                <p class="truncate text-sm font-medium text-highlighted">
                  {{ ln(lookups.item(u.itemId)) }}
                  <span class="ltr-nums whitespace-nowrap text-xs font-normal text-muted">{{ u.assetTag }}</span>
                </p>
                <p class="truncate text-xs text-muted">
                  {{ u.currentHolderId ? ln(lookups.user(u.currentHolderId)) : '' }}
                  <template v-if="u.dueAt">
                    · {{ t('dashboard.wasDue', { when: fmt.relative(u.dueAt) }) }}
                  </template>
                </p>
              </div>
              <OverdueBadge />
            </NuxtLink>
          </li>
        </ul>
      </UCard>
    </div>

    <!-- Today's ledger -->
    <UCard>
      <template #header>
        <div class="flex items-center justify-between gap-2">
          <h2 class="font-semibold text-highlighted">
            {{ t('dashboard.todaysMovements') }}
            <span v-if="s" class="ms-1 text-sm font-normal text-muted">({{ fmt.number(s.todaysMovements.length) }})</span>
          </h2>
          <UButton to="/movements?range=today" size="xs" color="neutral" variant="ghost" :label="t('dashboard.openLog')" trailing-icon="i-lucide-arrow-right" />
        </div>
      </template>
      <ListSkeleton v-if="props.loading" :rows="3" />
      <UEmpty v-else-if="!s?.todaysMovements.length" icon="i-lucide-history" :title="t('dashboard.noMovementsToday')" variant="naked" class="py-6" />
      <MovementList v-else :movements="s.todaysMovements" :page-size="6" />
    </UCard>
  </div>
</template>
