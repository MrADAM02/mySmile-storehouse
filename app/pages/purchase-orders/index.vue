<script setup lang="ts">
import type { PurchaseOrderDto, PurchaseOrderStatus, SupplierListDto } from '~/types'
import { toIsoDay } from '~/utils/dates'

definePageMeta({ roles: ['owner', 'storekeeper'] })

type Tab = 'open' | 'received' | 'closed' | 'all'
const TAB_STATUSES: Record<Tab, PurchaseOrderStatus[] | null> = {
  open: ['draft', 'pending_approval', 'approved', 'sent', 'partially_received'],
  received: ['received'],
  closed: ['rejected', 'cancelled'],
  all: null,
}

const { t } = useI18n()
const { ln } = useLocalized()
const fmt = useFormat()
const route = useRoute()
const router = useRouter()
const { can, isReadOnly } = usePermissions()

const tab = ref<Tab>((route.query.tab as Tab) in TAB_STATUSES ? (route.query.tab as Tab) : 'open')
const search = ref(String(route.query.q ?? ''))
const supplierId = ref<string>(route.query.supplier ? String(route.query.supplier) : 'all')
watch([tab, search, supplierId], () => router.replace({
  query: {
    tab: tab.value === 'open' ? undefined : tab.value,
    q: search.value || undefined,
    supplier: supplierId.value === 'all' ? undefined : supplierId.value,
  },
}))

const { data: orders, status } = useAsyncData('purchase-orders', () => purchasingService.getPurchaseOrders(), { default: () => [] as PurchaseOrderDto[] })
const { data: suppliers } = useAsyncData('po:suppliers', () => suppliersService.getSuppliers(), { default: () => [] as SupplierListDto[] })
const supplierMap = computed(() => new Map(suppliers.value.map(s => [s.id, s])))
const loading = computed(() => status.value === 'pending' && orders.value.length === 0)

const supplierItems = computed(() => [
  { label: t('purchaseOrders.allSuppliers'), value: 'all' },
  ...suppliers.value.map(s => ({ label: ln(s), value: s.id })),
])

const scoped = computed(() => orders.value.filter((o) => {
  if (supplierId.value !== 'all' && o.supplierId !== supplierId.value) return false
  const q = search.value.trim().toLowerCase()
  if (!q) return true
  const s = supplierMap.value.get(o.supplierId)
  return [o.number, s?.nameAr, s?.nameEn].some(f => f?.toLowerCase().includes(q))
}))
const tabs = computed(() => (['open', 'received', 'closed', 'all'] as Tab[]).map((v) => {
  const n = scoped.value.filter(o => !TAB_STATUSES[v] || TAB_STATUSES[v]!.includes(o.status)).length
  return { label: t(`purchaseOrders.tabs.${v}`), value: v, badge: v === 'open' && n ? { label: fmt.number(n), color: 'neutral' as const, variant: 'subtle' as const } : undefined }
}))
const filtered = computed(() => scoped.value.filter(o => !TAB_STATUSES[tab.value] || TAB_STATUSES[tab.value]!.includes(o.status)))

const today = toIsoDay(new Date())
const isLate = (o: PurchaseOrderDto) => !!o.expectedDate && o.expectedDate < today && ['approved', 'sent', 'partially_received'].includes(o.status)
</script>

<template>
  <AppPage :title="t('nav.purchaseOrders')" :read-only="isReadOnly">
    <template v-if="can('po.manage')" #actions>
      <UButton to="/purchase-orders/new" icon="i-lucide-plus" :aria-label="t('purchaseOrders.new')">
        <span class="hidden sm:inline">{{ t('purchaseOrders.new') }}</span>
      </UButton>
    </template>
    <template #toolbar>
      <UDashboardToolbar class="flex-wrap gap-2 py-2" :ui="{ right: 'w-full flex-wrap sm:w-auto sm:flex-nowrap' }">
        <template #left>
          <UTabs v-model="tab" :items="tabs" :content="false" size="sm" variant="link" class="-mb-px max-w-full overflow-x-auto" />
        </template>
        <template #right>
          <USelect v-model="supplierId" :items="supplierItems" value-key="value" class="w-full sm:w-56" />
          <SearchInput v-model="search" :placeholder="t('purchaseOrders.searchPlaceholder')" />
        </template>
      </UDashboardToolbar>
    </template>

    <ListSkeleton v-if="loading" :rows="6" />

    <UEmpty
      v-else-if="filtered.length === 0"
      icon="i-lucide-shopping-cart"
      :title="t('common.noResults')"
      :actions="can('po.manage') && tab === 'open' ? [{ label: t('purchaseOrders.new'), icon: 'i-lucide-plus', to: '/purchase-orders/new' }] : []"
      variant="naked"
      class="py-12"
    />

    <ul v-else class="divide-y divide-default rounded-lg border border-default">
      <li v-for="o in filtered" :key="o.id">
        <NuxtLink :to="`/purchase-orders/${o.id}`" class="flex flex-wrap items-center gap-x-4 gap-y-2 px-3 py-3 hover:bg-elevated/50 sm:flex-nowrap sm:px-4">
          <div class="min-w-0 grow basis-full sm:basis-0">
            <p class="flex flex-wrap items-center gap-x-2 text-sm">
              <span class="ltr-nums font-semibold text-highlighted">{{ o.number }}</span>
              <span class="text-toned">{{ ln(supplierMap.get(o.supplierId)) }}</span>
            </p>
            <p class="mt-0.5 text-xs text-muted">
              {{ t('requests.lines', { n: fmt.number(o.lines.length) }, o.lines.length) }}
              · {{ fmt.date(o.createdAt) }}
              <template v-if="o.expectedDate">
                · <span :class="isLate(o) ? 'font-medium text-error' : ''">{{ t('purchaseOrders.expected') }} {{ fmt.day(o.expectedDate) }}</span>
              </template>
            </p>
          </div>
          <div v-if="o.status === 'partially_received'" class="flex w-28 items-center gap-2">
            <UProgress :model-value="o.receivedPercent" size="sm" class="flex-1" />
            <span class="text-xs tabular-nums text-muted">{{ fmt.percent(o.receivedPercent / 100) }}</span>
          </div>
          <span class="text-sm font-semibold tabular-nums text-highlighted">{{ fmt.money(o.total) }}</span>
          <StatusBadge kind="po" :value="o.status" size="sm" />
          <DirIcon name="i-lucide-chevron-right" class="hidden size-4 shrink-0 text-dimmed sm:block" />
        </NuxtLink>
      </li>
    </ul>
  </AppPage>
</template>
