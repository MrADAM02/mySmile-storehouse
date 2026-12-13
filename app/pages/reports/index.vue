<script setup lang="ts">
import type { ConsumptionOverview, PurchasingSummary, StockValuation, SupplierListDto, WasteReport } from '~/types'
import type { RankedBarRow } from '~/components/charts/RankedBars.vue'
import type { RangePreset } from '~/utils/ranges'
import { downloadCsv } from '~/utils/csv'
import { monthKey } from '~/utils/dates'
import { isRangePreset, rangeOf } from '~/utils/ranges'

definePageMeta({ roles: ['owner'] })

type Tab = 'consumption' | 'waste' | 'stock' | 'purchasing'
const TABS: Tab[] = ['consumption', 'waste', 'stock', 'purchasing']

const route = useRoute()
const router = useRouter()
const { t } = useI18n()
const { ln } = useLocalized()
const fmt = useFormat()
const lookups = useLookups()

const q = route.query
const tab = ref<Tab>(TABS.includes(q.tab as Tab) ? (q.tab as Tab) : 'consumption')
const preset = ref<RangePreset>(isRangePreset(q.range) ? q.range : 'month')
const from = ref<string | undefined>(q.from ? String(q.from) : undefined)
const to = ref<string | undefined>(q.to ? String(q.to) : undefined)
const range = computed(() => rangeOf(preset.value, { from: from.value, to: to.value }))

const tabs = computed(() => [
  { label: t('reports.tabs.consumption'), value: 'consumption' as const, icon: 'i-lucide-hand-helping' },
  { label: t('reports.tabs.waste'), value: 'waste' as const, icon: 'i-lucide-trash-2' },
  { label: t('reports.tabs.stock'), value: 'stock' as const, icon: 'i-lucide-wallet' },
  { label: t('reports.tabs.purchasing'), value: 'purchasing' as const, icon: 'i-lucide-shopping-cart' },
])

watch([tab, preset, from, to], () => {
  router.replace({
    query: {
      tab: tab.value === 'consumption' ? undefined : tab.value,
      range: preset.value === 'month' ? undefined : preset.value,
      from: preset.value === 'custom' ? from.value : undefined,
      to: preset.value === 'custom' ? to.value : undefined,
    },
  })
})

// Each report loads only while its tab is open, and reloads when the period changes.
const { data: consumption, status: consumptionStatus } = useAsyncData<ConsumptionOverview | null>(
  'reports:consumption',
  () => (tab.value === 'consumption' ? reportsService.getConsumptionOverview(range.value) : Promise.resolve(null)),
  { watch: [range, tab] },
)
const { data: waste, status: wasteStatus } = useAsyncData<WasteReport | null>(
  'reports:waste',
  () => (tab.value === 'waste' ? reportsService.getWasteReport(range.value) : Promise.resolve(null)),
  { watch: [range, tab] },
)
const { data: stock } = useAsyncData<StockValuation | null>(
  'reports:stock',
  () => (tab.value === 'stock' ? reportsService.getStockValuation() : Promise.resolve(null)),
  { watch: [tab] },
)
const { data: purchasing, status: purchasingStatus } = useAsyncData<PurchasingSummary | null>(
  'reports:purchasing',
  () => (tab.value === 'purchasing' ? reportsService.getPurchasingSummary(range.value) : Promise.resolve(null)),
  { watch: [range, tab] },
)
const refetching = computed(() =>
  (tab.value === 'consumption' && consumptionStatus.value === 'pending' && !!consumption.value)
  || (tab.value === 'waste' && wasteStatus.value === 'pending' && !!waste.value)
  || (tab.value === 'purchasing' && purchasingStatus.value === 'pending' && !!purchasing.value))

const periodLabel = computed(() => `${fmt.date(range.value.from)} – ${fmt.date(range.value.to)}`)
const stamp = () => new Date().toISOString().slice(0, 10)
const unitOf = (itemId: string) => t(`units.${lookups.item(itemId)?.unit ?? 'piece'}`)
const share = (part: number, total: number) => (total > 0 ? part / total : 0)
const specialtyOf = (id: string) => {
  const s = lookups.user(id)?.specialty
  return s ? t(`specialty.${s}`) : ''
}

// ── Consumption ──
const categoryRows = computed<RankedBarRow[]>(() => (consumption.value?.byCategory ?? []).map(c => ({
  key: c.categoryId,
  label: ln(lookups.category(c.categoryId)),
  value: c.cost,
  display: fmt.money(c.cost),
  detail: fmt.percent(share(c.cost, consumption.value?.totalCost ?? 0)),
})))
const monthLabel = (key: string) => {
  const [y = 1970, m = 1] = key.split('-').map(Number)
  return new Intl.DateTimeFormat(fmt.tag.value, { month: 'short', year: '2-digit' }).format(new Date(y, m - 1, 1))
}
const trend = computed(() => {
  const months = consumption.value?.byMonth ?? []
  return {
    labels: months.map(m => monthLabel(m.month)),
    values: months.map(m => m.cost),
    partialIndex: months.findIndex(m => m.month === monthKey(new Date())),
  }
})
const activeDentists = computed(() => consumption.value?.byDentist.filter(d => d.cost > 0).length ?? 0)
// Requests, not "units": a unit total would add syringes, boxes and bottles together.
const requestCount = computed(() => consumption.value?.byDentist.reduce((sum, d) => sum + d.requestCount, 0) ?? 0)

function exportDentists() {
  const c = consumption.value
  if (!c) return
  downloadCsv(`consumption-by-dentist-${stamp()}`,
    [t('comparison.cols.dentist'), t('comparison.cols.specialty'), t('reports.cols.requests'), t('reports.cols.units'), t('reports.cols.cost'), t('reports.cols.share')],
    c.byDentist.map(r => [ln(lookups.user(r.dentistId)), specialtyOf(r.dentistId), r.requestCount, r.quantity, r.cost, Math.round(share(r.cost, c.totalCost) * 1000) / 10]))
}
function exportItems() {
  const c = consumption.value
  if (!c) return
  downloadCsv(`consumption-by-item-${stamp()}`,
    ['SKU', t('reports.cols.item'), t('reports.cols.category'), t('reports.cols.units'), t('reports.cols.unit'), t('reports.cols.cost')],
    c.topItems.map(r => [lookups.item(r.itemId)?.sku, ln(lookups.item(r.itemId)), ln(lookups.category(lookups.item(r.itemId)?.categoryId ?? '')), r.quantity, unitOf(r.itemId), r.cost]))
}

// ── Waste ──
function exportWaste() {
  const w = waste.value
  if (!w) return
  downloadCsv(`waste-${stamp()}`,
    [t('movements.cols.when'), t('movements.cols.type'), 'SKU', t('reports.cols.item'), t('items.lot'), t('reports.cols.units'), t('reports.cols.cost'), t('movements.cols.by'), t('common.note')],
    w.movements.map(m => [fmt.dateTime(m.createdAt), t(`status.movement.${m.type}`), lookups.item(m.itemId)?.sku, ln(lookups.item(m.itemId)), m.lotNumber, -m.quantity, Math.round(-m.quantity * m.unitCost * 100) / 100, ln(lookups.user(m.userId)), m.note]))
}

// ── Stock value ──
const stockCategoryRows = computed<RankedBarRow[]>(() => (stock.value?.byCategory ?? []).map(c => ({
  key: c.categoryId,
  label: ln(lookups.category(c.categoryId)),
  sublabel: t('reports.itemCount', { n: fmt.number(c.itemCount) }, c.itemCount),
  value: c.value,
  display: fmt.money(c.value),
  detail: fmt.percent(share(c.value, stock.value?.total ?? 0)),
})))
function exportStock() {
  const s = stock.value
  if (!s) return
  downloadCsv(`stock-value-${stamp()}`,
    [t('reports.cols.category'), t('reports.cols.items'), t('reports.cols.value'), t('reports.cols.share')],
    s.byCategory.map(c => [ln(lookups.category(c.categoryId)), c.itemCount, c.value, Math.round(share(c.value, s.total) * 1000) / 10]))
}

// ── Purchasing ──
const supplierName = ref(new Map<string, string>())
const { data: suppliers } = useAsyncData('reports:suppliers', () => suppliersService.getSuppliers(), { default: () => [] as SupplierListDto[] })
watch(suppliers, (list) => { supplierName.value = new Map(list.map(s => [s.id, ln(s)])) }, { immediate: true })
function exportPurchasing() {
  const p = purchasing.value
  if (!p) return
  downloadCsv(`purchasing-${stamp()}`,
    [t('reports.cols.supplier'), t('reports.cols.orders'), t('reports.cols.ordered'), t('reports.cols.received')],
    p.bySupplier.map(r => [supplierName.value.get(r.supplierId) ?? '', r.orders, r.ordered, r.received]))
}

function print() {
  window.print()
}
</script>

<template>
  <AppPage :title="t('nav.reports')">
    <template #actions>
      <UButton color="neutral" variant="ghost" icon="i-lucide-printer" :aria-label="t('reports.print')" class="hidden sm:inline-flex" @click="print">
        {{ t('reports.print') }}
      </UButton>
    </template>

    <div class="mx-auto max-w-6xl space-y-5">
      <div class="flex flex-wrap items-center justify-between gap-3 print:hidden">
        <UTabs v-model="tab" :items="tabs" :content="false" class="w-full lg:w-auto" :ui="{ list: 'overflow-x-auto', trigger: 'shrink-0', leadingIcon: 'hidden sm:inline-flex' }" />
        <RangeFilter v-if="tab !== 'stock'" v-model:preset="preset" v-model:from="from" v-model:to="to" />
        <p v-else class="text-sm text-muted">
          {{ t('reports.asOfNow') }}
        </p>
      </div>
      <p class="hidden text-sm text-muted print:block">
        {{ t(`reports.tabs.${tab}`) }} · <bdi>{{ tab === 'stock' ? fmt.dateTime(new Date()) : periodLabel }}</bdi>
      </p>

      <div class="transition-opacity" :class="refetching ? 'opacity-50' : ''">
        <!-- ═══ Consumption ═══ -->
        <template v-if="tab === 'consumption'">
          <div v-if="!consumption" class="space-y-4">
            <div class="grid grid-cols-2 gap-3 lg:grid-cols-4">
              <USkeleton v-for="i in 4" :key="i" class="h-24 rounded-lg" />
            </div>
            <USkeleton class="h-72 rounded-lg" />
          </div>
          <div v-else class="space-y-5">
            <div class="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <div class="rounded-lg border border-default p-4 sm:col-span-2">
                <p class="text-sm text-muted">
                  {{ t('reports.totalUsed') }}
                </p>
                <p class="mt-1 text-4xl font-semibold tabular-nums text-highlighted">
                  {{ fmt.money(consumption.totalCost) }}
                </p>
                <p class="mt-1 text-xs text-muted">
                  <bdi>{{ periodLabel }}</bdi>
                </p>
              </div>
              <div class="rounded-lg border border-default p-4">
                <p class="text-sm text-muted">
                  {{ t('consumption.requests') }}
                </p>
                <p class="mt-1 text-2xl font-semibold tabular-nums text-highlighted">
                  {{ fmt.number(requestCount) }}
                </p>
              </div>
              <div class="rounded-lg border border-default p-4">
                <p class="text-sm text-muted">
                  {{ t('reports.perDentist') }}
                </p>
                <p class="mt-1 text-2xl font-semibold tabular-nums text-highlighted">
                  {{ fmt.money(activeDentists ? consumption.totalCost / activeDentists : 0) }}
                </p>
              </div>
            </div>

            <!-- By dentist: the table the owner asked for -->
            <UCard :ui="{ body: 'p-0 sm:p-0' }">
              <template #header>
                <div class="flex items-center justify-between gap-2">
                  <h2 class="font-semibold text-highlighted">
                    {{ t('reports.byDentist') }}
                  </h2>
                  <UButton size="xs" color="neutral" variant="ghost" icon="i-lucide-download" label="CSV" class="print:hidden" @click="exportDentists" />
                </div>
              </template>
              <div class="overflow-x-auto">
                <table class="w-full text-sm sm:min-w-xl">
                  <thead class="text-xs text-muted">
                    <tr>
                      <th class="px-4 py-2 text-start font-medium">
                        {{ t('comparison.cols.dentist') }}
                      </th>
                      <th class="hidden px-2 py-2 text-end font-medium sm:table-cell">
                        {{ t('reports.cols.requests') }}
                      </th>
                      <th class="px-2 py-2 text-end font-medium">
                        {{ t('reports.cols.units') }}
                      </th>
                      <th class="px-2 py-2 text-end font-medium">
                        {{ t('reports.cols.cost') }}
                      </th>
                      <th class="hidden w-1/4 px-4 py-2 text-start font-medium sm:table-cell">
                        {{ t('reports.cols.share') }}
                      </th>
                    </tr>
                  </thead>
                  <tbody class="divide-y divide-default">
                    <tr v-for="r in consumption.byDentist" :key="r.dentistId" class="hover:bg-elevated/30">
                      <td class="px-4 py-2.5">
                        <NuxtLink :to="`/movements?dentist=${r.dentistId}&range=${preset}&types=issue,return`" class="font-medium text-highlighted hover:underline">
                          {{ ln(lookups.user(r.dentistId)) }}
                        </NuxtLink>
                        <span class="block text-xs text-muted">{{ specialtyOf(r.dentistId) }}</span>
                      </td>
                      <td class="hidden px-2 py-2.5 text-end tabular-nums text-toned sm:table-cell">
                        {{ fmt.number(r.requestCount) }}
                      </td>
                      <td class="px-2 py-2.5 text-end tabular-nums text-toned">
                        {{ fmt.number(r.quantity) }}
                      </td>
                      <td class="px-2 py-2.5 text-end font-medium tabular-nums text-highlighted">
                        {{ fmt.money(r.cost) }}
                      </td>
                      <td class="hidden px-4 py-2.5 sm:table-cell">
                        <div class="flex items-center gap-2">
                          <div class="h-1.5 flex-1 rounded-full bg-elevated">
                            <div class="h-full rounded-full bg-primary" :style="{ width: `${share(r.cost, consumption.totalCost) * 100}%` }" />
                          </div>
                          <span class="w-10 shrink-0 text-end text-xs tabular-nums text-muted">{{ fmt.percent(share(r.cost, consumption.totalCost)) }}</span>
                        </div>
                      </td>
                    </tr>
                  </tbody>
                  <tfoot class="border-t border-default font-medium">
                    <tr>
                      <td class="px-4 py-2.5 text-highlighted">
                        {{ t('reports.total') }}
                      </td>
                      <td class="hidden px-2 py-2.5 text-end tabular-nums sm:table-cell">
                        {{ fmt.number(consumption.byDentist.reduce((s, r) => s + r.requestCount, 0)) }}
                      </td>
                      <td class="px-2 py-2.5 text-end tabular-nums">
                        {{ fmt.number(consumption.totalQuantity) }}
                      </td>
                      <td class="px-2 py-2.5 text-end tabular-nums text-highlighted">
                        {{ fmt.money(consumption.totalCost) }}
                      </td>
                      <td class="hidden sm:table-cell" />
                    </tr>
                  </tfoot>
                </table>
              </div>
            </UCard>

            <div class="grid grid-cols-1 gap-5 lg:grid-cols-2">
              <UCard>
                <template #header>
                  <h2 class="font-semibold text-highlighted">
                    {{ t('consumption.byCategory') }}
                  </h2>
                </template>
                <UEmpty v-if="categoryRows.length === 0" icon="i-lucide-chart-bar" :title="t('consumption.noData')" variant="naked" class="py-6" />
                <RankedBars v-else :rows="categoryRows" />
              </UCard>
              <UCard>
                <template #header>
                  <h2 class="font-semibold text-highlighted">
                    {{ t('consumption.byMonth') }}
                  </h2>
                </template>
                <ColumnChart
                  :labels="trend.labels"
                  :values="trend.values"
                  :partial-index="trend.partialIndex >= 0 ? trend.partialIndex : undefined"
                  :partial-note="t('consumption.monthToDate')"
                  :format="fmt.money"
                  :format-tick="fmt.moneyCompact"
                  :label="t('consumption.byMonth')"
                />
              </UCard>
            </div>

            <UCard :ui="{ body: 'p-0 sm:p-0' }">
              <template #header>
                <div class="flex items-center justify-between gap-2">
                  <h2 class="font-semibold text-highlighted">
                    {{ t('reports.byItem') }}
                    <span class="ms-1 text-sm font-normal text-muted">({{ fmt.number(consumption.topItems.length) }})</span>
                  </h2>
                  <UButton size="xs" color="neutral" variant="ghost" icon="i-lucide-download" label="CSV" class="print:hidden" @click="exportItems" />
                </div>
              </template>
              <UEmpty v-if="consumption.topItems.length === 0" icon="i-lucide-package" :title="t('consumption.noData')" variant="naked" class="py-6" />
              <div v-else class="max-h-112 overflow-auto print:max-h-none">
                <table class="w-full min-w-lg text-sm">
                  <thead class="sticky top-0 bg-default text-xs text-muted">
                    <tr>
                      <th class="px-4 py-2 text-start font-medium">
                        {{ t('reports.cols.item') }}
                      </th>
                      <th class="px-2 py-2 text-end font-medium">
                        {{ t('reports.cols.units') }}
                      </th>
                      <th class="px-4 py-2 text-end font-medium">
                        {{ t('reports.cols.cost') }}
                      </th>
                    </tr>
                  </thead>
                  <tbody class="divide-y divide-default">
                    <tr v-for="r in consumption.topItems" :key="r.itemId">
                      <td class="px-4 py-2">
                        <NuxtLink :to="`/reports/comparison?item=${r.itemId}&range=${preset}`" class="text-highlighted hover:underline">
                          {{ ln(lookups.item(r.itemId)) }}
                        </NuxtLink>
                        <span class="block text-xs text-muted"><bdi class="ltr-nums">{{ lookups.item(r.itemId)?.sku }}</bdi> · {{ ln(lookups.category(lookups.item(r.itemId)?.categoryId ?? '')) }}</span>
                      </td>
                      <td class="whitespace-nowrap px-2 py-2 text-end tabular-nums text-toned">
                        {{ fmt.qty(r.quantity, lookups.item(r.itemId)?.unit) }}
                      </td>
                      <td class="px-4 py-2 text-end font-medium tabular-nums text-highlighted">
                        {{ fmt.money(r.cost) }}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </UCard>
          </div>
        </template>

        <!-- ═══ Waste ═══ -->
        <template v-else-if="tab === 'waste'">
          <ListSkeleton v-if="!waste" :rows="6" />
          <div v-else class="space-y-5">
            <div class="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <div class="rounded-lg border border-default p-4 sm:col-span-2">
                <p class="text-sm text-muted">
                  {{ t('reports.wasteTotal') }}
                </p>
                <p class="mt-1 text-4xl font-semibold tabular-nums text-highlighted">
                  {{ fmt.money(waste.total) }}
                </p>
                <p class="mt-1 text-xs text-muted">
                  <bdi>{{ periodLabel }}</bdi>
                </p>
              </div>
              <div class="rounded-lg border border-default p-4">
                <p class="flex items-center gap-1.5 text-sm text-muted">
                  <UIcon name="i-lucide-calendar-x" class="size-4 text-error" />{{ t('status.movement.expired') }}
                </p>
                <p class="mt-1 text-2xl font-semibold tabular-nums text-highlighted">
                  {{ fmt.money(waste.expired) }}
                </p>
              </div>
              <div class="rounded-lg border border-default p-4">
                <p class="flex items-center gap-1.5 text-sm text-muted">
                  <UIcon name="i-lucide-hammer" class="size-4 text-warning" />{{ t('status.movement.damaged') }}
                </p>
                <p class="mt-1 text-2xl font-semibold tabular-nums text-highlighted">
                  {{ fmt.money(waste.damaged) }}
                </p>
              </div>
            </div>

            <UCard :ui="{ body: 'p-0 sm:p-0' }">
              <template #header>
                <div class="flex items-center justify-between gap-2">
                  <h2 class="font-semibold text-highlighted">
                    {{ t('reports.writeOffs') }}
                  </h2>
                  <UButton v-if="waste.movements.length" size="xs" color="neutral" variant="ghost" icon="i-lucide-download" label="CSV" class="print:hidden" @click="exportWaste" />
                </div>
              </template>
              <UEmpty v-if="waste.movements.length === 0" icon="i-lucide-badge-check" :title="t('reports.noWaste')" :description="t('reports.noWasteDesc')" variant="naked" class="py-10" />
              <div v-else class="overflow-x-auto">
                <table class="w-full min-w-2xl text-sm">
                  <thead class="text-xs text-muted">
                    <tr>
                      <th class="px-4 py-2 text-start font-medium">
                        {{ t('movements.cols.when') }}
                      </th>
                      <th class="px-2 py-2 text-start font-medium">
                        {{ t('reports.cols.item') }}
                      </th>
                      <th class="px-2 py-2 text-start font-medium">
                        {{ t('movements.cols.type') }}
                      </th>
                      <th class="px-2 py-2 text-end font-medium">
                        {{ t('reports.cols.units') }}
                      </th>
                      <th class="px-2 py-2 text-end font-medium">
                        {{ t('reports.cols.cost') }}
                      </th>
                      <th class="px-4 py-2 text-start font-medium">
                        {{ t('movements.cols.by') }}
                      </th>
                    </tr>
                  </thead>
                  <tbody class="divide-y divide-default">
                    <tr v-for="m in waste.movements" :key="m.id" class="align-top">
                      <td class="whitespace-nowrap px-4 py-2.5 text-toned">
                        <bdi>{{ fmt.date(m.createdAt) }}</bdi>
                      </td>
                      <td class="px-2 py-2.5">
                        <span class="text-highlighted">{{ ln(lookups.item(m.itemId)) }}</span>
                        <span v-if="m.lotNumber" class="block text-xs text-muted">{{ t('items.lot') }} <bdi class="ltr-nums">{{ m.lotNumber }}</bdi></span>
                        <span v-if="m.note" class="block text-xs text-toned">“{{ m.note }}”</span>
                      </td>
                      <td class="px-2 py-2.5">
                        <StatusBadge kind="movement" :value="m.type" />
                      </td>
                      <td class="whitespace-nowrap px-2 py-2.5 text-end tabular-nums text-toned">
                        {{ fmt.qty(-m.quantity, lookups.item(m.itemId)?.unit) }}
                      </td>
                      <td class="px-2 py-2.5 text-end font-medium tabular-nums text-highlighted">
                        {{ fmt.money(-m.quantity * m.unitCost) }}
                      </td>
                      <td class="px-4 py-2.5 text-toned">
                        {{ ln(lookups.user(m.userId)) }}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </UCard>
          </div>
        </template>

        <!-- ═══ Stock value (as of now) ═══ -->
        <template v-else-if="tab === 'stock'">
          <ListSkeleton v-if="!stock" :rows="6" />
          <div v-else class="space-y-5">
            <div class="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <div class="rounded-lg border border-default p-4 sm:col-span-2">
                <p class="text-sm text-muted">
                  {{ t('dashboard.stockValue') }}
                </p>
                <p class="mt-1 text-4xl font-semibold tabular-nums text-highlighted">
                  {{ fmt.money(stock.total) }}
                </p>
                <p class="mt-1 text-xs text-muted">
                  {{ t('reports.stockNote') }}
                </p>
              </div>
              <div class="rounded-lg border p-4 sm:col-span-2" :class="stock.expiredValue > 0 ? 'border-error/40 bg-error/5' : 'border-default'">
                <p class="flex items-center gap-1.5 text-sm text-muted">
                  <UIcon name="i-lucide-calendar-x" class="size-4 text-error" />{{ t('reports.expiredOnShelf') }}
                </p>
                <p class="mt-1 text-2xl font-semibold tabular-nums text-highlighted">
                  {{ fmt.money(stock.expiredValue) }}
                </p>
                <p class="mt-1 text-xs text-muted">
                  {{ t('reports.expiredOnShelfNote') }}
                </p>
              </div>
            </div>

            <div class="grid grid-cols-1 gap-5 lg:grid-cols-2">
              <UCard>
                <template #header>
                  <div class="flex items-center justify-between gap-2">
                    <h2 class="font-semibold text-highlighted">
                      {{ t('consumption.byCategory') }}
                    </h2>
                    <UButton size="xs" color="neutral" variant="ghost" icon="i-lucide-download" label="CSV" class="print:hidden" @click="exportStock" />
                  </div>
                </template>
                <RankedBars :rows="stockCategoryRows" />
              </UCard>
              <UCard :ui="{ body: 'p-0 sm:p-0' }">
                <template #header>
                  <h2 class="font-semibold text-highlighted">
                    {{ t('reports.highestValue') }}
                  </h2>
                </template>
                <ul class="divide-y divide-default">
                  <li v-for="r in stock.topItems" :key="r.itemId">
                    <NuxtLink :to="`/items/${r.itemId}`" class="flex items-center gap-3 px-4 py-2.5 text-sm hover:bg-elevated/50">
                      <span class="min-w-0 flex-1">
                        <span class="block truncate text-highlighted">{{ ln(lookups.item(r.itemId)) }}</span>
                        <span class="text-xs text-muted">{{ fmt.qty(r.onHand, lookups.item(r.itemId)?.unit) }}</span>
                      </span>
                      <span class="shrink-0 font-medium tabular-nums text-highlighted">{{ fmt.money(r.value) }}</span>
                    </NuxtLink>
                  </li>
                </ul>
              </UCard>
            </div>
          </div>
        </template>

        <!-- ═══ Purchasing ═══ -->
        <template v-else>
          <ListSkeleton v-if="!purchasing" :rows="6" />
          <div v-else class="space-y-5">
            <div class="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <div class="rounded-lg border border-default p-4 sm:col-span-2">
                <p class="text-sm text-muted">
                  {{ t('reports.ordered') }}
                </p>
                <p class="mt-1 text-4xl font-semibold tabular-nums text-highlighted">
                  {{ fmt.money(purchasing.ordered) }}
                </p>
                <p class="mt-1 text-xs text-muted">
                  {{ t('reports.orderCount', { n: fmt.number(purchasing.orderCount) }, purchasing.orderCount) }} · <bdi>{{ periodLabel }}</bdi>
                </p>
              </div>
              <div class="rounded-lg border border-default p-4">
                <p class="text-sm text-muted">
                  {{ t('reports.receivedValue') }}
                </p>
                <p class="mt-1 text-2xl font-semibold tabular-nums text-highlighted">
                  {{ fmt.money(purchasing.received) }}
                </p>
                <p class="text-xs text-dimmed">
                  {{ t('reports.exVat') }}
                </p>
              </div>
              <NuxtLink to="/purchase-orders" class="rounded-lg border border-default p-4 hover:bg-elevated/50">
                <p class="text-sm text-muted">
                  {{ t('reports.openValue') }}
                </p>
                <p class="mt-1 text-2xl font-semibold tabular-nums text-highlighted">
                  {{ fmt.money(purchasing.openValue) }}
                </p>
                <p class="text-xs text-dimmed">
                  {{ t('reports.openValueNote') }}
                </p>
              </NuxtLink>
            </div>

            <UCard :ui="{ body: 'p-0 sm:p-0' }">
              <template #header>
                <div class="flex items-center justify-between gap-2">
                  <h2 class="font-semibold text-highlighted">
                    {{ t('reports.bySupplier') }}
                  </h2>
                  <UButton v-if="purchasing.bySupplier.length" size="xs" color="neutral" variant="ghost" icon="i-lucide-download" label="CSV" class="print:hidden" @click="exportPurchasing" />
                </div>
              </template>
              <UEmpty v-if="purchasing.bySupplier.length === 0" icon="i-lucide-truck" :title="t('reports.noOrders')" variant="naked" class="py-10" />
              <div v-else class="overflow-x-auto">
                <table class="w-full min-w-xl text-sm">
                  <thead class="text-xs text-muted">
                    <tr>
                      <th class="px-4 py-2 text-start font-medium">
                        {{ t('reports.cols.supplier') }}
                      </th>
                      <th class="px-2 py-2 text-end font-medium">
                        {{ t('reports.cols.orders') }}
                      </th>
                      <th class="px-2 py-2 text-end font-medium">
                        {{ t('reports.cols.ordered') }}
                      </th>
                      <th class="px-4 py-2 text-end font-medium">
                        {{ t('reports.cols.received') }}
                      </th>
                    </tr>
                  </thead>
                  <tbody class="divide-y divide-default">
                    <tr v-for="r in purchasing.bySupplier" :key="r.supplierId">
                      <td class="px-4 py-2.5">
                        <NuxtLink :to="`/purchase-orders?supplier=${r.supplierId}&tab=all`" class="text-highlighted hover:underline">
                          {{ supplierName.get(r.supplierId) }}
                        </NuxtLink>
                      </td>
                      <td class="px-2 py-2.5 text-end tabular-nums text-toned">
                        {{ fmt.number(r.orders) }}
                      </td>
                      <td class="px-2 py-2.5 text-end font-medium tabular-nums text-highlighted">
                        {{ fmt.money(r.ordered) }}
                      </td>
                      <td class="px-4 py-2.5 text-end tabular-nums text-toned">
                        {{ fmt.money(r.received) }}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </UCard>
          </div>
        </template>
      </div>
    </div>
  </AppPage>
</template>
