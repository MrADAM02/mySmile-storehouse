<script setup lang="ts">
import type { ItemListDto, ItemType, StockLevel } from '~/types'
import ItemFormModal from '~/components/items/ItemFormModal.vue'

definePageMeta({ roles: ['owner', 'storekeeper'] })

const { t } = useI18n()
const { ln } = useLocalized()
const fmt = useFormat()
const route = useRoute()
const router = useRouter()
const { can, isReadOnly } = usePermissions()
const formModal = useOverlay().create(ItemFormModal)

async function newItem() {
  const result = await formModal.open({ categoryId: categoryId.value === 'all' ? undefined : categoryId.value }).result
  if (result?.action === 'saved') {
    await refreshNuxtData()
    navigateTo(`/items/${result.item.id}`)
  }
}

// Filters live in the URL so dashboard links (e.g. ?stock=low) and the back button work.
const search = ref(String(route.query.q ?? ''))
const categoryId = ref<string>(route.query.category ? String(route.query.category) : 'all')
const type = ref<ItemType | 'all'>(route.query.type ? (String(route.query.type) as ItemType) : 'all')
const stockLevel = ref<StockLevel | 'all'>((route.query.stock as StockLevel) ?? 'all')

watch([search, categoryId, type, stockLevel], () => {
  router.replace({
    query: {
      q: search.value || undefined,
      category: categoryId.value === 'all' ? undefined : categoryId.value,
      type: type.value === 'all' ? undefined : type.value,
      stock: stockLevel.value === 'all' ? undefined : stockLevel.value,
    },
  })
})

const { data: categories } = useAsyncData('categories', () => itemsService.getCategories(), { default: () => [] })
const { data: items, status } = useAsyncData(
  'items',
  () => itemsService.getItems({
    search: search.value,
    categoryId: categoryId.value === 'all' ? undefined : categoryId.value,
    type: type.value === 'all' ? undefined : type.value,
    stockLevel: stockLevel.value === 'all' ? undefined : stockLevel.value,
  }),
  { watch: [search, categoryId, type, stockLevel], default: () => [] as ItemListDto[] },
)
const loading = computed(() => status.value === 'pending')

const categoryMap = computed(() => new Map(categories.value.map(c => [c.id, c])))
const categoryItems = computed(() => [
  { label: t('items.allCategories'), value: 'all' },
  ...categories.value.map(c => ({ label: ln(c), value: c.id, icon: c.icon })),
])
const typeItems = computed(() => [
  { label: t('items.allTypes'), value: 'all' as const },
  { label: t('itemType.consumable'), value: 'consumable' as const },
  { label: t('itemType.equipment'), value: 'equipment' as const },
])
const stockTabs = computed(() => [
  { label: t('common.all'), value: 'all' },
  { label: t('status.stock.low'), value: 'low', icon: 'i-lucide-triangle-alert' },
  { label: t('status.stock.out'), value: 'out', icon: 'i-lucide-circle-x' },
])

const hasFilters = computed(() => !!search.value || categoryId.value !== 'all' || type.value !== 'all' || stockLevel.value !== 'all')
function clearFilters() {
  search.value = ''
  categoryId.value = 'all'
  type.value = 'all'
  stockLevel.value = 'all'
}

const columns = computed(() => [
  { accessorKey: 'name', header: t('items.item') },
  { accessorKey: 'category', header: t('items.category') },
  { accessorKey: 'onHand', header: t('items.onHand'), meta: { class: { th: 'text-end', td: 'text-end' } } },
  { accessorKey: 'value', header: t('items.value'), meta: { class: { th: 'text-end', td: 'text-end' } } },
  { accessorKey: 'expiry', header: t('items.nearestExpiry') },
  { accessorKey: 'status', header: t('items.status') },
])

function open(item: ItemListDto) {
  navigateTo(`/items/${item.id}`)
}
</script>

<template>
  <AppPage :title="t('nav.items')" :read-only="isReadOnly">
    <template v-if="can('items.manage')" #actions>
      <UButton icon="i-lucide-plus" :label="t('items.new')" @click="newItem" />
    </template>
    <template #toolbar>
      <UDashboardToolbar class="flex-wrap gap-2 py-2" :ui="{ left: 'w-full flex-wrap sm:w-auto sm:flex-nowrap' }">
        <template #left>
          <SearchInput v-model="search" :placeholder="t('items.searchPlaceholder')" />
          <USelect v-model="categoryId" :items="categoryItems" value-key="value" class="min-w-0 flex-1 sm:w-48 sm:flex-none" :placeholder="t('items.allCategories')" />
          <USelect v-model="type" :items="typeItems" value-key="value" class="min-w-0 flex-1 sm:w-40 sm:flex-none" :placeholder="t('items.allTypes')" />
        </template>
        <template #right>
          <UTabs v-model="stockLevel" :items="stockTabs" :content="false" size="xs" variant="pill" />
        </template>
      </UDashboardToolbar>
    </template>

    <p class="mb-3 text-sm text-muted">
      {{ loading ? t('common.loading') : t('items.count', { n: fmt.number(items.length) }) }}
    </p>

    <ListSkeleton v-if="loading && items.length === 0" :rows="8" />

    <UEmpty
      v-else-if="items.length === 0"
      icon="i-lucide-package-search"
      :title="t('common.noResults')"
      :description="t('items.emptyDesc')"
      :actions="hasFilters ? [{ label: t('common.clearFilters'), icon: 'i-lucide-filter-x', color: 'neutral', variant: 'soft', onClick: clearFilters }] : []"
      variant="naked"
      class="py-12"
    />

    <template v-else>
      <!-- Desktop table -->
      <UTable
        :data="items"
        :columns="columns"
        :loading="loading"
        class="hidden rounded-lg border border-default md:block"
        :ui="{ tr: 'cursor-pointer', td: 'py-2.5' }"
        @select="(e: Event, row: { original: ItemListDto }) => { if (!(e.target as HTMLElement | null)?.closest('a')) open(row.original) }"
      >
        <template #name-cell="{ row }">
          <div class="flex min-w-0 items-center gap-3">
            <ItemThumb :item="row.original" size="sm" />
            <div class="min-w-0">
              <NuxtLink :to="`/items/${row.original.id}`" class="block truncate font-medium text-highlighted hover:underline focus-visible:underline focus-visible:outline-none">
                {{ ln(row.original) }}
              </NuxtLink>
              <p class="text-xs text-muted">
                <span class="ltr-nums">{{ row.original.sku }}</span>
                <span v-if="row.original.trackBatch"> · {{ t('items.batchTracked') }}</span>
              </p>
            </div>
          </div>
        </template>
        <template #category-cell="{ row }">
          <span class="inline-flex items-center gap-1.5 text-sm text-toned">
            <UIcon :name="categoryMap.get(row.original.categoryId)?.icon ?? 'i-lucide-package'" class="size-4 text-dimmed" />
            {{ ln(categoryMap.get(row.original.categoryId)) }}
          </span>
        </template>
        <template #onHand-cell="{ row }">
          <span class="font-semibold tabular-nums text-highlighted">
            <template v-if="row.original.equipment">{{ fmt.number(row.original.equipment.available) }} / {{ fmt.number(row.original.equipment.total) }}</template>
            <template v-else>{{ fmt.number(row.original.onHand) }}</template>
          </span>
          <span class="ms-1 text-xs text-muted">{{ t(`units.${row.original.unit}`) }}</span>
          <p class="text-xs text-dimmed">
            {{ t('items.min') }} {{ fmt.number(row.original.minStock) }}
          </p>
        </template>
        <template #value-cell="{ row }">
          <span class="tabular-nums text-toned">{{ fmt.money(row.original.stockValue) }}</span>
        </template>
        <template #expiry-cell="{ row }">
          <span v-if="row.original.nearestExpiry" class="text-sm text-toned">{{ fmt.day(row.original.nearestExpiry) }}</span>
          <span v-else class="text-dimmed">—</span>
        </template>
        <template #status-cell="{ row }">
          <StatusBadge v-if="row.original.type === 'consumable'" kind="stock" :value="row.original.stockLevel" />
          <UBadge v-else color="neutral" variant="outline" :label="t('itemType.equipment')" icon="i-lucide-stethoscope" />
        </template>
      </UTable>

      <!-- Mobile cards -->
      <ul class="divide-y divide-default rounded-lg border border-default md:hidden">
        <li v-for="item in items" :key="item.id">
          <NuxtLink :to="`/items/${item.id}`" class="flex items-center gap-3 px-3 py-3 active:bg-elevated">
            <ItemThumb :item="item" size="md" />
            <div class="min-w-0 flex-1">
              <!-- Two lines, not truncated: the cut-off part is often the strength or pack size. -->
              <p class="line-clamp-2 text-sm font-medium text-highlighted">
                {{ ln(item) }}
              </p>
              <p class="text-xs text-muted">
                <span class="ltr-nums">{{ item.sku }}</span> ·
                <template v-if="item.equipment">{{ t('items.availableOf', { n: fmt.number(item.equipment.available), total: fmt.number(item.equipment.total) }) }}</template>
                <template v-else>
                  <span class="font-medium text-toned">{{ fmt.qty(item.onHand, item.unit) }}</span>
                  · {{ t('items.min') }} {{ fmt.number(item.minStock) }}
                </template>
              </p>
            </div>
            <StatusBadge v-if="item.type === 'consumable' && item.stockLevel !== 'ok'" kind="stock" :value="item.stockLevel" size="xs" />
            <DirIcon name="i-lucide-chevron-right" class="size-4 shrink-0 text-dimmed" />
          </NuxtLink>
        </li>
      </ul>
    </template>
  </AppPage>
</template>
