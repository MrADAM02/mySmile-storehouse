<script setup lang="ts">
import type { ConsumptionOverview, DashboardSummary, Id, PurchaseOrderDto, UsageAlert } from '~/types'
import type { RankedBarRow } from '~/components/charts/RankedBars.vue'
import { monthKey } from '~/utils/dates'
import { rangeOf } from '~/utils/ranges'

/** The owner's overview: where the money goes (last 3 months) and what needs a decision. */
const props = defineProps<{ summary: DashboardSummary | null, loading: boolean }>()

const { t, locale } = useI18n()
const { ln } = useLocalized()
const fmt = useFormat()
const lookups = useLookups()

const range = rangeOf('3m')
const { data: overview } = useAsyncData('dashboard:owner-overview', () => reportsService.getConsumptionOverview(range))
const { data: usageAlerts } = useAsyncData('dashboard:usage-alerts', () => reportsService.getUsageAlerts(range), { default: () => [] as UsageAlert[] })
const { data: approvals } = useAsyncData(
  'dashboard:approvals',
  () => purchasingService.getPurchaseOrders({ status: 'pending_approval' }),
  { default: () => [] as PurchaseOrderDto[] },
)

const o = computed<ConsumptionOverview | null>(() => overview.value ?? null)
const s = computed(() => props.summary)

// ── Hero: month to date vs the same days last month ──
const mtdChange = computed(() => {
  const m = o.value?.monthToDate
  if (!m || m.previousCost <= 0) return null
  return (m.cost - m.previousCost) / m.previousCost
})

// ── Alerts ──
interface Alert { key: string, icon: string, color: 'warning' | 'error' | 'info' | 'neutral', title: string, detail?: string, to: string }
const usageByDentist = computed(() => {
  const groups = new Map<Id, UsageAlert[]>()
  for (const a of usageAlerts.value) groups.set(a.dentistId, [...(groups.get(a.dentistId) ?? []), a])
  return [...groups.values()]
})
const listFormat = computed(() => new Intl.ListFormat(locale.value === 'ar' ? 'ar' : 'en', { style: 'long', type: 'conjunction' }))
const alerts = computed<Alert[]>(() => {
  const out: Alert[] = []
  const sum = s.value
  if (approvals.value.length) {
    out.push({
      key: 'approvals',
      icon: 'i-lucide-badge-check',
      color: 'warning',
      title: t('dashboard.alerts.approvals', { n: fmt.number(approvals.value.length) }, approvals.value.length),
      detail: fmt.money(approvals.value.reduce((x, p) => x + p.total, 0)),
      to: '/approvals',
    })
  }
  for (const group of usageByDentist.value) {
    const top = group[0]!
    const dentist = lookups.user(top.dentistId)
    const names = group.slice(0, 2).map(a => ln(lookups.item(a.itemId)))
    if (group.length > 2) names.push(t('dashboard.alerts.more', { n: fmt.number(group.length - 2) }))
    out.push({
      key: `usage-${top.dentistId}`,
      icon: 'i-lucide-trending-up',
      color: 'warning',
      title: t('dashboard.alerts.usage', {
        name: ln(dentist),
        ratio: fmt.number(Math.max(...group.map(a => a.ratio)), 1),
        specialty: dentist?.specialty ? t(`specialty.${dentist.specialty}`) : '',
      }),
      detail: listFormat.value.format(names),
      to: `/reports/comparison?item=${top.itemId}&range=3m`,
    })
  }
  if (sum?.expiring.expired.length) {
    const value = sum.expiring.expired.reduce((x, b) => x + b.onHand * b.costPerUnit, 0)
    out.push({ key: 'expired', icon: 'i-lucide-calendar-x', color: 'error', title: t('dashboard.alerts.expired', { n: fmt.number(sum.expiring.expired.length) }, sum.expiring.expired.length), detail: fmt.money(value), to: '/reports?tab=stock' })
  }
  if (sum?.expiring.d30.length) {
    out.push({ key: 'd30', icon: 'i-lucide-calendar-clock', color: 'warning', title: t('dashboard.alerts.expiring', { n: fmt.number(sum.expiring.d30.length) }, sum.expiring.d30.length), to: '/items' })
  }
  if (sum?.overdueEquipment.length) {
    out.push({ key: 'overdue', icon: 'i-lucide-alarm-clock', color: 'error', title: t('dashboard.alerts.overdue', { n: fmt.number(sum.overdueEquipment.length) }, sum.overdueEquipment.length), detail: listFormat.value.format(sum.overdueEquipment.map(u => ln(lookups.user(u.currentHolderId ?? '')))), to: '/equipment?tab=overdue' })
  }
  if (sum?.lowStockItems.length) {
    out.push({ key: 'low', icon: 'i-lucide-triangle-alert', color: 'neutral', title: t('dashboard.alerts.lowStock', { n: fmt.number(sum.lowStockItems.length) }, sum.lowStockItems.length), to: '/items?stock=low' })
  }
  return out
})
const tone: Record<Alert['color'], string> = {
  warning: 'bg-warning/10 text-warning',
  error: 'bg-error/10 text-error',
  info: 'bg-info/10 text-info',
  neutral: 'bg-elevated text-muted',
}

// ── Consumption charts ──
const periodLabel = computed(() => `${fmt.date(range.from)} – ${fmt.date(range.to)}`)
const dentistRows = computed<RankedBarRow[]>(() => (o.value?.byDentist ?? []).map((r) => {
  const d = lookups.user(r.dentistId)
  return {
    key: r.dentistId,
    label: ln(d),
    sublabel: d?.specialty ? t(`specialty.${d.specialty}`) : undefined,
    value: r.cost,
    display: fmt.money(r.cost),
    to: `/movements?dentist=${r.dentistId}&range=3m&types=issue,return`,
  }
}))
const dentistAverage = computed(() => {
  const rows = o.value?.byDentist ?? []
  return rows.length ? rows.reduce((x, r) => x + r.cost, 0) / rows.length : 0
})
const topItemRows = computed<RankedBarRow[]>(() => (o.value?.topItems ?? []).slice(0, 8).map((r) => {
  const item = lookups.item(r.itemId)
  return {
    key: r.itemId,
    label: ln(item),
    value: r.cost,
    display: fmt.money(r.cost),
    detail: fmt.qty(r.quantity, item?.unit),
  }
}))
const monthLabel = (key: string) => {
  const [y = 1970, m = 1] = key.split('-').map(Number)
  return new Intl.DateTimeFormat(fmt.tag.value, { month: 'short' }).format(new Date(y, m - 1, 1))
}
const trend = computed(() => {
  const months = o.value?.byMonth ?? []
  const current = monthKey(new Date())
  return {
    labels: months.map(m => monthLabel(m.month)),
    values: months.map(m => m.cost),
    partialIndex: months.findIndex(m => m.month === current),
  }
})
</script>

<template>
  <div class="space-y-6">
    <!-- KPI row: one hero figure, three supporting tiles -->
    <div class="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
      <div class="rounded-lg sm:col-span-2 border border-default bg-default p-4">
        <p class="text-sm text-muted">
          {{ t('dashboard.mtd') }}
        </p>
        <USkeleton v-if="!o" class="mt-2 h-10 w-48" />
        <template v-else>
          <p class="mt-1 text-4xl font-semibold tabular-nums text-highlighted">
            {{ fmt.money(o.monthToDate.cost) }}
          </p>
          <p v-if="mtdChange !== null" class="mt-2 flex items-center gap-1.5 text-sm" :class="mtdChange > 0.1 ? 'text-warning' : 'text-muted'">
            <UIcon :name="mtdChange >= 0 ? 'i-lucide-trending-up' : 'i-lucide-trending-down'" class="size-4" />
            {{ mtdChange >= 0
              ? t('dashboard.mtdUp', { pct: fmt.percent(mtdChange) })
              : t('dashboard.mtdDown', { pct: fmt.percent(-mtdChange) }) }}
            <span class="text-dimmed">({{ fmt.money(o.monthToDate.previousCost) }})</span>
          </p>
        </template>
      </div>
      <KpiCard
        :label="t('dashboard.stockValue')"
        :value="fmt.money(s?.stockValue ?? 0)"
        icon="i-lucide-wallet"
        color="primary"
        to="/reports?tab=stock"
        :loading="props.loading"
      />
      <KpiCard
        :label="t('dashboard.waste30')"
        :value="fmt.money(s?.wasteValue30d ?? 0)"
        icon="i-lucide-trash-2"
        color="neutral"
        to="/reports?tab=waste"
        :loading="props.loading"
      />
    </div>

    <!-- Needs attention -->
    <UCard :ui="{ body: 'p-0 sm:p-0' }">
      <template #header>
        <h2 class="font-semibold text-highlighted">
          {{ t('dashboard.attention') }}
        </h2>
      </template>
      <ListSkeleton v-if="props.loading" :rows="3" class="p-4" />
      <div v-else-if="alerts.length === 0" class="flex items-center gap-3 px-4 py-6 text-sm text-muted">
        <UIcon name="i-lucide-circle-check" class="size-5 text-success" />
        {{ t('dashboard.allClear') }}
      </div>
      <ul v-else class="divide-y divide-default">
        <li v-for="a in alerts" :key="a.key">
          <NuxtLink :to="a.to" class="flex items-center gap-3 px-4 py-3 hover:bg-elevated/50">
            <div class="flex size-9 shrink-0 items-center justify-center rounded-full" :class="tone[a.color]">
              <UIcon :name="a.icon" class="size-4" />
            </div>
            <div class="min-w-0 flex-1">
              <p class="text-sm font-medium text-highlighted">
                {{ a.title }}
              </p>
              <p v-if="a.detail" class="truncate text-xs text-muted">
                {{ a.detail }}
              </p>
            </div>
            <DirIcon name="i-lucide-chevron-right" class="size-4 shrink-0 text-dimmed" />
          </NuxtLink>
        </li>
      </ul>
    </UCard>

    <!-- Consumption, last 3 months -->
    <section class="space-y-3">
      <div class="flex flex-wrap items-baseline justify-between gap-2">
        <div>
          <h2 class="font-semibold text-highlighted">
            {{ t('dashboard.consumptionTitle') }}
          </h2>
          <p class="text-xs text-muted">
            <bdi>{{ periodLabel }}</bdi> · {{ t('dashboard.consumptionNote') }}
          </p>
        </div>
        <UButton to="/reports" size="sm" color="neutral" variant="ghost" icon="i-lucide-chart-column" :label="t('dashboard.openReports')" />
      </div>

      <div class="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <UCard>
          <template #header>
            <div class="flex items-baseline justify-between gap-2">
              <h3 class="font-semibold text-highlighted">
                {{ t('dashboard.costPerDentist') }}
              </h3>
              <span v-if="o" class="text-sm tabular-nums text-muted">{{ fmt.money(o.totalCost) }}</span>
            </div>
          </template>
          <ListSkeleton v-if="!o" :rows="6" />
          <RankedBars
            v-else
            :rows="dentistRows"
            :reference="dentistAverage"
            :reference-label="t('dashboard.averagePerDentist', { amount: fmt.money(dentistAverage) })"
          />
        </UCard>

        <div class="space-y-4">
          <UCard>
            <template #header>
              <h3 class="font-semibold text-highlighted">
                {{ t('dashboard.monthlyTrend') }}
              </h3>
            </template>
            <USkeleton v-if="!o" class="h-56 rounded-lg" />
            <ColumnChart
              v-else
              :labels="trend.labels"
              :values="trend.values"
              :partial-index="trend.partialIndex >= 0 ? trend.partialIndex : undefined"
              :partial-note="t('consumption.monthToDate')"
              :format="fmt.money"
              :format-tick="fmt.moneyCompact"
              :label="t('dashboard.monthlyTrend')"
              :height="220"
            />
          </UCard>

          <UCard>
            <template #header>
              <h3 class="font-semibold text-highlighted">
                {{ t('dashboard.topItems') }}
              </h3>
            </template>
            <ListSkeleton v-if="!o" :rows="5" />
            <RankedBars v-else :rows="topItemRows" />
          </UCard>
        </div>
      </div>
    </section>
  </div>
</template>
