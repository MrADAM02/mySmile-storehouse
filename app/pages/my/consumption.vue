<script setup lang="ts">
import type { DateRange, MyConsumption } from '~/types'
import { monthKey } from '~/utils/dates'

definePageMeta({ roles: ['dentist'] })

type Preset = 'month' | '3m' | '6m'

const { t } = useI18n()
const { ln } = useLocalized()
const fmt = useFormat()
const lookups = useLookups()

const preset = ref<Preset>('3m')
const presets = computed(() => (['month', '3m', '6m'] as Preset[]).map(p => ({ label: t(`consumption.presets.${p}`), value: p })))

function rangeFor(p: Preset, now = new Date()): DateRange {
  const from = new Date(now.getFullYear(), now.getMonth() - (p === 'month' ? 0 : p === '3m' ? 2 : 5), 1)
  return { from: from.toISOString(), to: now.toISOString() }
}

const { data, status } = useAsyncData(
  'my-consumption',
  () => reportsService.getMyConsumption(rangeFor(preset.value)),
  { watch: [preset] },
)
const report = computed<MyConsumption | null>(() => data.value ?? null)
// Refetch keeps the frame: show the previous render dimmed instead of a skeleton.
const refetching = computed(() => status.value === 'pending' && !!report.value)

const vsAverage = computed(() => {
  const r = report.value
  if (!r || r.clinicAverageCost <= 0) return null
  return (r.totalCost - r.clinicAverageCost) / r.clinicAverageCost
})

const monthLabel = (key: string, style: 'short' | 'long' = 'short') => {
  const [y = 1970, m = 1] = key.split('-').map(Number)
  return new Intl.DateTimeFormat(fmt.tag.value, { month: style, ...(style === 'long' ? { year: 'numeric' } : {}) }).format(new Date(y, m - 1, 1))
}
const chart = computed(() => {
  const months = report.value?.byMonth ?? []
  const current = monthKey(new Date())
  return {
    labels: months.map(m => monthLabel(m.month)),
    values: months.map(m => m.cost),
    partialIndex: months.findIndex(m => m.month === current),
  }
})
const showTable = ref(false)

const maxCategory = computed(() => Math.max(1, ...(report.value?.byCategory.map(c => c.cost) ?? [])))
const maxItem = computed(() => Math.max(1, ...(report.value?.topItems.map(c => c.cost) ?? [])))
</script>

<template>
  <AppPage :title="t('nav.myConsumption')">
    <div class="mx-auto max-w-4xl space-y-6">
      <!-- Filters: one row, above everything they scope -->
      <UTabs v-model="preset" :items="presets" :content="false" class="w-full sm:w-96" />

      <div v-if="!report" class="space-y-4">
        <div class="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <USkeleton v-for="i in 4" :key="i" class="h-24 rounded-lg" />
        </div>
        <USkeleton class="h-64 rounded-lg" />
      </div>

      <div v-else class="space-y-6 transition-opacity" :class="refetching ? 'opacity-50' : ''">
        <!-- KPI row -->
        <div class="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <div class="col-span-2 rounded-lg border border-default p-4">
            <p class="text-sm text-muted">
              {{ t('consumption.totalCost') }}
            </p>
            <p class="mt-1 text-4xl font-semibold text-highlighted sm:text-5xl">
              {{ fmt.money(report.totalCost) }}
            </p>
            <p v-if="vsAverage !== null" class="mt-2 flex items-center gap-1.5 text-sm" :class="vsAverage > 0.1 ? 'text-warning' : 'text-muted'">
              <UIcon :name="vsAverage > 0 ? 'i-lucide-trending-up' : 'i-lucide-trending-down'" class="size-4" />
              {{ vsAverage > 0
                ? t('consumption.aboveAverage', { pct: fmt.percent(vsAverage) })
                : t('consumption.belowAverage', { pct: fmt.percent(-vsAverage) }) }}
              <span class="text-dimmed">({{ fmt.money(report.clinicAverageCost) }})</span>
            </p>
          </div>
          <div class="rounded-lg border border-default p-4">
            <p class="text-sm text-muted">
              {{ t('consumption.units') }}
            </p>
            <p class="mt-1 text-2xl font-semibold text-highlighted">
              {{ fmt.number(report.totalQuantity) }}
            </p>
          </div>
          <div class="rounded-lg border border-default p-4">
            <p class="text-sm text-muted">
              {{ t('consumption.requests') }}
            </p>
            <p class="mt-1 text-2xl font-semibold text-highlighted">
              {{ fmt.number(report.requestCount) }}
            </p>
          </div>
        </div>

        <!-- Monthly trend -->
        <UCard>
          <template #header>
            <div class="flex items-center justify-between gap-2">
              <div>
                <h2 class="font-semibold text-highlighted">
                  {{ t('consumption.byMonth') }}
                </h2>
                <p class="text-xs text-muted">
                  {{ t('consumption.byMonthDesc') }}
                </p>
              </div>
              <UButton
                size="xs"
                color="neutral"
                variant="ghost"
                :icon="showTable ? 'i-lucide-chart-column' : 'i-lucide-table'"
                :label="showTable ? t('consumption.showChart') : t('consumption.showTable')"
                @click="showTable = !showTable"
              />
            </div>
          </template>
          <table v-if="showTable" class="w-full text-sm">
            <thead>
              <tr class="text-xs text-muted">
                <th class="py-1.5 text-start font-medium">
                  {{ t('consumption.month') }}
                </th>
                <th class="py-1.5 text-end font-medium">
                  {{ t('consumption.cost') }}
                </th>
              </tr>
            </thead>
            <tbody class="divide-y divide-default">
              <tr v-for="(m, i) in report.byMonth" :key="m.month">
                <td class="py-2 text-toned">
                  {{ monthLabel(m.month, 'long') }}
                  <span v-if="i === chart.partialIndex" class="text-xs text-dimmed">({{ t('consumption.monthToDate') }})</span>
                </td>
                <td class="py-2 text-end tabular-nums text-highlighted">
                  {{ fmt.money(m.cost) }}
                </td>
              </tr>
            </tbody>
          </table>
          <ColumnChart
            v-else
            :labels="chart.labels"
            :values="chart.values"
            :partial-index="chart.partialIndex >= 0 ? chart.partialIndex : undefined"
            :partial-note="t('consumption.monthToDate')"
            :format="fmt.money"
            :format-tick="fmt.moneyCompact"
            :label="t('consumption.byMonth')"
          />
        </UCard>

        <div class="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <!-- By category: ranked horizontal bars, one hue -->
          <UCard>
            <template #header>
              <h2 class="font-semibold text-highlighted">
                {{ t('consumption.byCategory') }}
              </h2>
            </template>
            <UEmpty v-if="report.byCategory.length === 0" icon="i-lucide-chart-bar" :title="t('consumption.noData')" variant="naked" class="py-6" />
            <ul v-else class="space-y-3">
              <li v-for="c in report.byCategory" :key="c.categoryId">
                <div class="flex items-baseline justify-between gap-2 text-sm">
                  <span class="flex min-w-0 items-center gap-1.5 text-toned">
                    <UIcon :name="lookups.category(c.categoryId)?.icon ?? 'i-lucide-package'" class="size-4 shrink-0 text-dimmed" />
                    <span class="truncate">{{ ln(lookups.category(c.categoryId)) }}</span>
                  </span>
                  <span class="shrink-0 tabular-nums text-highlighted">{{ fmt.money(c.cost) }}</span>
                </div>
                <div class="mt-1 h-2 rounded-full bg-primary/10">
                  <div class="h-full rounded-full bg-primary" :style="{ width: `${Math.max(2, (c.cost / maxCategory) * 100)}%` }" />
                </div>
              </li>
            </ul>
          </UCard>

          <!-- Top items -->
          <UCard>
            <template #header>
              <h2 class="font-semibold text-highlighted">
                {{ t('consumption.topItems') }}
              </h2>
            </template>
            <UEmpty v-if="report.topItems.length === 0" icon="i-lucide-package" :title="t('consumption.noData')" variant="naked" class="py-6" />
            <ul v-else class="space-y-3">
              <li v-for="row in report.topItems" :key="row.itemId">
                <div class="flex items-baseline justify-between gap-2 text-sm">
                  <span class="min-w-0 truncate text-toned">{{ ln(lookups.item(row.itemId)) }}</span>
                  <span class="shrink-0 tabular-nums text-highlighted">{{ fmt.money(row.cost) }}</span>
                </div>
                <div class="mt-1 flex items-center gap-2">
                  <div class="h-2 flex-1 rounded-full bg-primary/10">
                    <div class="h-full rounded-full bg-primary" :style="{ width: `${Math.max(2, (row.cost / maxItem) * 100)}%` }" />
                  </div>
                  <span class="w-20 shrink-0 text-end text-xs text-muted">{{ fmt.number(row.quantity) }} {{ t(`units.${lookups.item(row.itemId)?.unit ?? 'piece'}`) }}</span>
                </div>
              </li>
            </ul>
          </UCard>
        </div>

        <!-- What I took (and returned) -->
        <section v-if="report.recent.length" class="space-y-2">
          <h2 class="font-semibold text-highlighted">
            {{ t('consumption.recent') }}
          </h2>
          <ul class="divide-y divide-default rounded-lg border border-default">
            <li v-for="m in report.recent" :key="m.id" class="flex items-center gap-3 px-4 py-2.5 text-sm">
              <UIcon
                :name="m.type === 'return' ? 'i-lucide-undo-2' : 'i-lucide-hand-helping'"
                class="size-4 shrink-0"
                :class="m.type === 'return' ? 'text-success' : 'text-primary'"
              />
              <div class="min-w-0 flex-1">
                <p class="truncate text-highlighted">
                  {{ ln(lookups.item(m.itemId)) }}
                </p>
                <p class="text-xs text-muted">
                  <bdi>{{ fmt.dateTime(m.createdAt) }}</bdi>
                </p>
              </div>
              <span class="shrink-0 text-end">
                <span class="block font-medium tabular-nums" :class="m.type === 'return' ? 'text-success' : 'text-highlighted'">
                  {{ m.type === 'return' ? t('consumption.returned', { n: fmt.number(m.quantity) }) : t('consumption.received', { n: fmt.number(-m.quantity) }) }}
                </span>
                <span class="text-xs tabular-nums text-muted">{{ fmt.money(Math.abs(m.quantity * m.unitCost)) }}</span>
              </span>
            </li>
          </ul>
        </section>
      </div>
    </div>
  </AppPage>
</template>
