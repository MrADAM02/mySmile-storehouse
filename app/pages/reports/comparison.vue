<script setup lang="ts">
import type { ComparisonQuery, Id, ItemCategory, ItemListDto } from '~/types'
import type { RankedBarRow } from '~/components/charts/RankedBars.vue'
import type { RangePreset } from '~/utils/ranges'
import { downloadCsv } from '~/utils/csv'
import { isRangePreset, rangeOf } from '~/utils/ranges'

definePageMeta({ roles: ['owner'] })

type Mode = 'item' | 'category'

const route = useRoute()
const router = useRouter()
const { t, locale } = useI18n()
const { ln } = useLocalized()
const fmt = useFormat()
const lookups = useLookups()

const { data: items } = useAsyncData(
  'comparison:items',
  async () => (await itemsService.getItems({ type: 'consumable' })),
  { default: () => [] as ItemListDto[] },
)
const { data: categories } = useAsyncData('comparison:categories', () => itemsService.getCategories(), { default: () => [] as ItemCategory[] })

// ── Filters (URL-backed: the dashboard's usage alerts deep-link here) ──
const q = route.query
const mode = ref<Mode>(q.category ? 'category' : 'item')
const itemId = ref<Id | undefined>(q.item ? String(q.item) : undefined)
const categoryId = ref<Id | undefined>(q.category ? String(q.category) : undefined)
const preset = ref<RangePreset>(isRangePreset(q.range) ? q.range : '3m')
const from = ref<string | undefined>(q.from ? String(q.from) : undefined)
const to = ref<string | undefined>(q.to ? String(q.to) : undefined)

// Default to the clinic's highest-cost consumable that most dentists use: composite A2 in the demo.
watch(items, (list) => {
  if (itemId.value || categoryId.value || !list.length) return
  itemId.value = list.find(i => i.sku === 'RST-002')?.id ?? list[0]!.id
}, { immediate: true })

const modeItems = computed(() => [
  { label: t('comparison.byItem'), value: 'item' as const, icon: 'i-lucide-package' },
  { label: t('comparison.byCategory'), value: 'category' as const, icon: 'i-lucide-layers' },
])
const categoryItems = computed(() => categories.value.map(c => ({ label: ln(c), value: c.id, icon: c.icon })))
watch(mode, (m) => {
  if (m === 'category' && !categoryId.value) categoryId.value = lookups.item(itemId.value ?? '')?.categoryId ?? categories.value[0]?.id
})

const target = computed<ComparisonQuery | null>(() => {
  if (mode.value === 'item') return itemId.value ? { itemId: itemId.value } : null
  return categoryId.value ? { categoryId: categoryId.value } : null
})
const range = computed(() => rangeOf(preset.value, { from: from.value, to: to.value }))

watch([mode, itemId, categoryId, preset, from, to], () => {
  router.replace({
    query: {
      item: mode.value === 'item' ? itemId.value : undefined,
      category: mode.value === 'category' ? categoryId.value : undefined,
      range: preset.value === '3m' ? undefined : preset.value,
      from: preset.value === 'custom' ? from.value : undefined,
      to: preset.value === 'custom' ? to.value : undefined,
    },
  })
})

const { data: comparison, status } = useAsyncData(
  'comparison:data',
  () => (target.value ? reportsService.getDentistComparison(target.value, range.value) : Promise.resolve(null)),
  { watch: [target, range] },
)
const refetching = computed(() => status.value === 'pending' && !!comparison.value)

// Quantities are in the item's unit; a category mixes units, so it is compared by plain units and cost.
const unitKey = computed(() => (mode.value === 'item' && itemId.value ? lookups.item(itemId.value)?.unit : undefined))
const unit = computed(() => (unitKey.value ? t(`units.${unitKey.value}`) : t('comparison.units')))
const qtyLabel = (n: number, digits = 0) => (unitKey.value ? fmt.qty(n, unitKey.value, digits) : t('comparison.unitsCount', { n: fmt.number(n, digits) }, n === 1 ? 1 : 2))
const subject = computed(() => (mode.value === 'item' ? ln(lookups.item(itemId.value ?? '')) : ln(lookups.category(categoryId.value ?? ''))))

const rows = computed<RankedBarRow[]>(() => (comparison.value?.rows ?? []).map((r) => {
  const d = lookups.user(r.dentistId)
  return {
    key: r.dentistId,
    label: ln(d),
    sublabel: d?.specialty ? t(`specialty.${d.specialty}`) : undefined,
    value: r.quantity,
    display: qtyLabel(r.quantity),
    detail: fmt.money(r.cost),
    highlight: r.isOutlier,
    badge: r.isOutlier && r.ratioToMedian ? t('comparison.timesMedian', { x: fmt.number(r.ratioToMedian, 1) }) : r.isOutlier ? t('comparison.unusual') : undefined,
    to: `/movements?dentist=${r.dentistId}&range=${preset.value}${mode.value === 'item' && itemId.value ? `&item=${itemId.value}` : ''}&types=issue,return`,
  }
}))
const outliers = computed(() => comparison.value?.rows.filter(r => r.isOutlier) ?? [])
const outlierNames = computed(() => new Intl.ListFormat(locale.value === 'ar' ? 'ar' : 'en', { type: 'conjunction' }).format(outliers.value.map(r => ln(lookups.user(r.dentistId)))))
const outlierDescription = computed(() => {
  const top = outliers.value[0]
  const c = comparison.value
  if (!top || !c) return ''
  const specialty = lookups.user(top.dentistId)?.specialty
  const peers = top.specialtyMedian && specialty
    ? ` ${t('comparison.outlierPeers', { x: fmt.number(top.quantity / top.specialtyMedian, 1), median: qtyLabel(top.specialtyMedian, 1), specialty: t(`specialty.${specialty}`) })}`
    : ''
  return t('comparison.outlierDesc', {
    subject: subject.value,
    qty: qtyLabel(top.quantity),
    median: qtyLabel(c.median, 1),
    x: fmt.number(top.ratioToMedian ?? 0, 1),
  }) + peers + ` ${t('comparison.outlierAsk')}`
})
const showTable = ref(false)

function exportCsv() {
  const c = comparison.value
  if (!c) return
  downloadCsv(
    `comparison-${new Date().toISOString().slice(0, 10)}`,
    [t('comparison.cols.dentist'), t('comparison.cols.specialty'), `${t('comparison.cols.quantity')} (${unit.value})`, t('comparison.cols.perDay'), t('comparison.cols.cost'), t('comparison.cols.vsMedian'), 'z', t('comparison.cols.flag')],
    c.rows.map((r) => {
      const d = lookups.user(r.dentistId)
      return [ln(d), d?.specialty ? t(`specialty.${d.specialty}`) : '', r.quantity, r.perWorkingDay, r.cost, r.ratioToMedian, r.zScore, r.isOutlier ? t('comparison.unusual') : '']
    }),
  )
}
</script>

<template>
  <AppPage :title="t('nav.comparison')">
    <template #actions>
      <UButton color="neutral" variant="outline" icon="i-lucide-download" :disabled="!comparison" :aria-label="t('reports.exportCsv')" @click="exportCsv">
        <span class="hidden sm:inline">{{ t('reports.exportCsv') }}</span>
      </UButton>
    </template>

    <div class="mx-auto max-w-5xl space-y-5">
      <!-- Filters -->
      <div class="flex flex-wrap items-center gap-2">
        <UTabs v-model="mode" :items="modeItems" :content="false" size="sm" class="w-full sm:w-auto" />
        <div class="w-full sm:w-72">
          <ItemPicker v-if="mode === 'item'" v-model="itemId" :items="items" />
          <USelectMenu
            v-else
            v-model="categoryId"
            :items="categoryItems"
            value-key="value"
            icon="i-lucide-layers"
            class="w-full"
            :aria-label="t('comparison.byCategory')"
          />
        </div>
        <RangeFilter v-model:preset="preset" v-model:from="from" v-model:to="to" :presets="['month', 'lastMonth', '3m', 'custom']" />
      </div>

      <div v-if="!comparison" class="space-y-3">
        <USkeleton class="h-20 rounded-lg" />
        <ListSkeleton :rows="8" />
      </div>

      <div v-else class="space-y-5 transition-opacity" :class="refetching ? 'opacity-50' : ''">
        <!-- What the numbers say, in one sentence -->
        <UAlert
          v-if="outliers.length"
          color="warning"
          variant="subtle"
          icon="i-lucide-triangle-alert"
          :title="t('comparison.outlierTitle', { names: outlierNames }, outliers.length)"
          :description="outlierDescription"
        />
        <UAlert
          v-else
          color="success"
          variant="subtle"
          icon="i-lucide-circle-check"
          :title="t('comparison.noOutliers')"
          :description="t('comparison.noOutliersDesc', { subject })"
        />

        <UCard>
          <template #header>
            <div class="flex flex-wrap items-start justify-between gap-2">
              <div>
                <h2 class="font-semibold text-highlighted">
                  {{ subject }}
                </h2>
                <p class="text-xs text-muted">
                  {{ t('comparison.stats', {
                    days: fmt.number(comparison.workingDays),
                    mean: qtyLabel(comparison.mean, 1),
                    median: qtyLabel(comparison.median, 1),
                  }) }}
                </p>
              </div>
              <UButton
                size="xs"
                color="neutral"
                variant="ghost"
                :icon="showTable ? 'i-lucide-chart-bar' : 'i-lucide-table'"
                :label="showTable ? t('consumption.showChart') : t('consumption.showTable')"
                @click="showTable = !showTable"
              />
            </div>
          </template>

          <div v-if="showTable" class="-mx-4 overflow-x-auto sm:mx-0">
            <table class="w-full min-w-xl text-sm">
              <thead class="text-xs text-muted">
                <tr>
                  <th class="px-4 py-2 text-start font-medium sm:px-2">
                    {{ t('comparison.cols.dentist') }}
                  </th>
                  <th class="px-2 py-2 text-end font-medium">
                    {{ t('comparison.cols.quantity') }}
                  </th>
                  <th class="px-2 py-2 text-end font-medium">
                    {{ t('comparison.cols.perDay') }}
                  </th>
                  <th class="px-2 py-2 text-end font-medium">
                    {{ t('comparison.cols.cost') }}
                  </th>
                  <th class="px-2 py-2 text-end font-medium">
                    {{ t('comparison.cols.vsMedian') }}
                  </th>
                  <th class="px-4 py-2 text-end font-medium sm:px-2" :title="t('comparison.zHelp')">
                    z
                  </th>
                </tr>
              </thead>
              <tbody class="divide-y divide-default">
                <tr v-for="r in comparison.rows" :key="r.dentistId" :class="r.isOutlier ? 'bg-warning/5' : ''">
                  <td class="px-4 py-2 sm:px-2">
                    <span class="font-medium" :class="r.isOutlier ? 'text-warning' : 'text-highlighted'">{{ ln(lookups.user(r.dentistId)) }}</span>
                    <span class="block text-xs text-muted">{{ lookups.user(r.dentistId)?.specialty ? t(`specialty.${lookups.user(r.dentistId)!.specialty}`) : '' }}</span>
                  </td>
                  <td class="px-2 py-2 text-end tabular-nums text-highlighted">
                    {{ fmt.number(r.quantity) }}
                  </td>
                  <td class="px-2 py-2 text-end tabular-nums text-toned">
                    {{ fmt.number(r.perWorkingDay, 2) }}
                  </td>
                  <td class="px-2 py-2 text-end tabular-nums text-toned">
                    {{ fmt.money(r.cost) }}
                  </td>
                  <td class="px-2 py-2 text-end tabular-nums text-toned">
                    <span dir="ltr">{{ r.ratioToMedian !== null ? `×${fmt.number(r.ratioToMedian, 1)}` : '—' }}</span>
                  </td>
                  <td class="px-4 py-2 text-end tabular-nums sm:px-2" :class="r.isOutlier ? 'font-semibold text-warning' : 'text-toned'">
                    <span dir="ltr">{{ fmt.number(r.zScore, 1) }}</span>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
          <RankedBars
            v-else
            :rows="rows"
            :reference="comparison.median"
            :reference-label="t('comparison.medianMarker', { n: qtyLabel(comparison.median, 1) })"
          />
        </UCard>

        <p class="flex items-start gap-2 text-xs text-muted">
          <UIcon name="i-lucide-info" class="mt-0.5 size-4 shrink-0" />
          {{ t('comparison.method', { z: fmt.number(comparison.outlierZ) }) }}
        </p>
      </div>
    </div>
  </AppPage>
</template>
