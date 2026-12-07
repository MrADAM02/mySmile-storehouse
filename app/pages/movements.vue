<script setup lang="ts">
import type { Id, ItemListDto, MovementDto, MovementLogQuery, MovementType } from '~/types'
import type { RangePreset } from '~/utils/ranges'
import { STATUS_STYLES } from '~/utils/constants'
import { downloadCsv } from '~/utils/csv'
import { isRangePreset, rangeOf } from '~/utils/ranges'

definePageMeta({ roles: ['owner', 'storekeeper'] })

const PAGE_SIZE = 50
const TYPES: MovementType[] = ['receive', 'issue', 'return', 'adjustment', 'expired', 'damaged']

const route = useRoute()
const router = useRouter()
const { t } = useI18n()
const { ln } = useLocalized()
const fmt = useFormat()
const lookups = useLookups()
const notify = useNotify()

// ── Filters (kept in the URL so links from the dashboard and reports land pre-filtered) ──
const q = route.query
const preset = ref<RangePreset>(isRangePreset(q.range) ? q.range : '7d')
const from = ref<string | undefined>(q.from ? String(q.from) : undefined)
const to = ref<string | undefined>(q.to ? String(q.to) : undefined)
const types = ref<MovementType[]>(String(q.types ?? '').split(',').filter((x): x is MovementType => TYPES.includes(x as MovementType)))
const dentistId = ref<Id | undefined>(q.dentist ? String(q.dentist) : undefined)
const itemId = ref<Id | undefined>(q.item ? String(q.item) : undefined)
const page = ref(Math.max(1, Number(q.page) || 1))
const pickerKey = ref(0)

const { data: items } = useAsyncData('movements:items', () => itemsService.getItems(), { default: () => [] as ItemListDto[] })
const typeItems = computed(() => TYPES.map(v => ({ label: t(`status.movement.${v}`), value: v, icon: STATUS_STYLES.movement[v].icon })))

const query = computed<MovementLogQuery>(() => {
  const range = rangeOf(preset.value, { from: from.value, to: to.value })
  return { ...range, types: types.value, dentistId: dentistId.value, itemId: itemId.value }
})
const filtered = computed(() => types.value.length > 0 || !!dentistId.value || !!itemId.value || preset.value !== '7d')

// Any filter change goes back to page 1.
watch([preset, from, to, types, dentistId, itemId], () => { page.value = 1 })
watch([preset, from, to, types, dentistId, itemId, page], () => {
  router.replace({
    query: {
      range: preset.value === '7d' ? undefined : preset.value,
      from: preset.value === 'custom' ? from.value : undefined,
      to: preset.value === 'custom' ? to.value : undefined,
      types: types.value.length ? types.value.join(',') : undefined,
      dentist: dentistId.value,
      item: itemId.value,
      page: page.value > 1 ? String(page.value) : undefined,
    },
  })
}, { deep: true })

function clearFilters() {
  preset.value = '7d'
  from.value = undefined
  to.value = undefined
  types.value = []
  dentistId.value = undefined
  itemId.value = undefined
  pickerKey.value++
}

const { data: log, status } = useAsyncData(
  'movements:log',
  () => stockService.getMovementLog({ ...query.value, page: page.value, pageSize: PAGE_SIZE }),
  { watch: [query, page] },
)
const rows = computed<MovementDto[]>(() => log.value?.items ?? [])
const refetching = computed(() => status.value === 'pending' && !!log.value)

const unitOf = (m: MovementDto) => t(`units.${lookups.item(m.itemId)?.unit ?? 'piece'}`)

// ── CSV of every matching row (not just this page) ──
const exporting = ref(false)
async function exportCsv() {
  exporting.value = true
  try {
    const all = await stockService.getMovementLog(query.value)
    downloadCsv(
      `movements-${new Date().toISOString().slice(0, 10)}`,
      [t('movements.cols.when'), t('movements.cols.type'), 'SKU', t('movements.cols.item'), t('items.lot'), t('movements.cols.qty'), t('movements.cols.unitCost'), t('movements.cols.value'), t('movements.cols.dentist'), t('movements.cols.by'), t('movements.cols.reference'), t('movements.cols.reason'), t('common.note')],
      all.items.map(m => [
        fmt.dateTime(m.createdAt),
        t(`status.movement.${m.type}`),
        lookups.item(m.itemId)?.sku,
        ln(lookups.item(m.itemId)),
        m.lotNumber,
        m.quantity,
        m.unitCost,
        Math.round(m.quantity * m.unitCost * 100) / 100,
        m.dentistId ? ln(lookups.user(m.dentistId)) : '',
        ln(lookups.user(m.userId)),
        m.referenceNumber,
        m.reasonCode ? t(`adjustmentReason.${m.reasonCode}`) : '',
        m.note,
      ]),
    )
    notify.success(t('movements.exported', { n: fmt.number(all.total) }))
  }
  catch (e) {
    notify.error(e)
  }
  finally {
    exporting.value = false
  }
}
</script>

<template>
  <AppPage :title="t('nav.movements')">
    <template #actions>
      <UButton
        color="neutral"
        variant="outline"
        icon="i-lucide-download"
        :loading="exporting"
        :disabled="!log?.total"
        :aria-label="t('reports.exportCsv')"
        @click="exportCsv"
      >
        <span class="hidden sm:inline">{{ t('reports.exportCsv') }}</span>
      </UButton>
    </template>

    <div class="space-y-4">
      <!-- Filters: one row above what they scope -->
      <div class="flex flex-wrap items-center gap-2">
        <RangeFilter v-model:preset="preset" v-model:from="from" v-model:to="to" :presets="['today', '7d', 'month', 'lastMonth', '3m', 'all', 'custom']" />
        <USelectMenu
          v-model="types"
          :items="typeItems"
          value-key="value"
          multiple
          icon="i-lucide-filter"
          :placeholder="t('movements.allTypes')"
          :search-input="false"
          class="w-full sm:w-52"
          :aria-label="t('movements.cols.type')"
        />
        <div class="w-full sm:w-56">
          <DentistPicker :key="`d${pickerKey}`" v-model="dentistId" :dentists="lookups.dentists.value" :placeholder="t('movements.allDentists')" />
        </div>
        <div class="w-full sm:w-64">
          <ItemPicker :key="`i${pickerKey}`" v-model="itemId" :items="items" :placeholder="t('movements.allItems')" />
        </div>
        <UButton v-if="filtered" color="neutral" variant="ghost" icon="i-lucide-x" :label="t('common.clearFilters')" @click="clearFilters" />
      </div>

      <!-- Totals over every match -->
      <div v-if="log" class="flex flex-wrap items-center gap-x-5 gap-y-1 rounded-lg bg-elevated/50 px-4 py-2.5 text-sm">
        <span class="font-medium text-highlighted">{{ t('movements.count', { n: fmt.number(log.total) }, log.total) }}</span>
        <span class="text-muted">
          {{ t('movements.in') }}
          <span class="font-medium tabular-nums text-success" dir="ltr">+{{ fmt.number(log.totals.unitsIn) }}</span>
          · {{ fmt.money(log.totals.valueIn) }}
        </span>
        <span class="text-muted">
          {{ t('movements.out') }}
          <span class="font-medium tabular-nums text-error" dir="ltr">−{{ fmt.number(log.totals.unitsOut) }}</span>
          · {{ fmt.money(log.totals.valueOut) }}
        </span>
      </div>

      <ListSkeleton v-if="!log" :rows="8" />
      <UEmpty
        v-else-if="log.total === 0"
        icon="i-lucide-history"
        :title="t('movements.none')"
        :description="t('movements.noneDesc')"
        :actions="filtered ? [{ label: t('common.clearFilters'), icon: 'i-lucide-x', color: 'neutral', variant: 'outline', onClick: clearFilters }] : []"
        variant="naked"
        class="rounded-lg border border-dashed border-default py-12"
      />

      <div v-else class="transition-opacity" :class="refetching ? 'opacity-50' : ''">
        <!-- Mobile: stacked rows -->
        <UCard class="md:hidden" :ui="{ body: 'py-0 sm:py-0' }">
          <MovementList :movements="rows" :page-size="PAGE_SIZE" />
        </UCard>

        <!-- Desktop: the audit table -->
        <div class="hidden overflow-x-auto rounded-lg border border-default md:block">
          <table class="w-full min-w-4xl text-sm">
            <thead class="bg-elevated/50 text-xs text-muted">
              <tr>
                <th class="px-3 py-2.5 text-start font-medium">
                  {{ t('movements.cols.when') }}
                </th>
                <th class="px-3 py-2.5 text-start font-medium">
                  {{ t('movements.cols.type') }}
                </th>
                <th class="px-3 py-2.5 text-start font-medium">
                  {{ t('movements.cols.item') }}
                </th>
                <th class="px-3 py-2.5 text-end font-medium">
                  {{ t('movements.cols.qty') }}
                </th>
                <th class="px-3 py-2.5 text-end font-medium">
                  {{ t('movements.cols.value') }}
                </th>
                <th class="px-3 py-2.5 text-start font-medium">
                  {{ t('movements.cols.dentist') }}
                </th>
                <th class="px-3 py-2.5 text-start font-medium">
                  {{ t('movements.cols.by') }}
                </th>
                <th class="px-3 py-2.5 text-start font-medium">
                  {{ t('movements.cols.reference') }}
                </th>
              </tr>
            </thead>
            <tbody class="divide-y divide-default">
              <tr v-for="m in rows" :key="m.id" class="align-top hover:bg-elevated/30">
                <td class="whitespace-nowrap px-3 py-2.5 text-toned">
                  <bdi>{{ fmt.date(m.createdAt) }}</bdi>
                  <span class="block text-xs text-dimmed"><bdi>{{ fmt.time(m.createdAt) }}</bdi></span>
                </td>
                <td class="px-3 py-2.5">
                  <StatusBadge kind="movement" :value="m.type" />
                  <span v-if="m.reasonCode && m.type === 'adjustment'" class="mt-1 block text-xs text-muted">{{ t(`adjustmentReason.${m.reasonCode}`) }}</span>
                </td>
                <td class="max-w-64 px-3 py-2.5">
                  <NuxtLink :to="`/items/${m.itemId}`" class="block truncate font-medium text-highlighted hover:underline">
                    {{ ln(lookups.item(m.itemId)) }}
                  </NuxtLink>
                  <span class="text-xs text-muted">
                    <bdi class="ltr-nums">{{ lookups.item(m.itemId)?.sku }}</bdi>
                    <template v-if="m.lotNumber"> · {{ t('items.lot') }} <bdi class="ltr-nums">{{ m.lotNumber }}</bdi></template>
                  </span>
                  <p v-if="m.note && m.type !== 'receive'" class="mt-0.5 truncate text-xs text-toned" :title="m.note">
                    “{{ m.note }}”
                  </p>
                </td>
                <td class="whitespace-nowrap px-3 py-2.5 text-end">
                  <span class="font-semibold tabular-nums" :class="m.quantity > 0 ? 'text-success' : 'text-error'" dir="ltr">{{ m.quantity > 0 ? '+' : '−' }}{{ fmt.number(Math.abs(m.quantity)) }}</span>
                  <span class="block text-xs text-dimmed">{{ unitOf(m) }}</span>
                </td>
                <td class="whitespace-nowrap px-3 py-2.5 text-end tabular-nums text-toned">
                  {{ fmt.money(Math.abs(m.quantity * m.unitCost)) }}
                </td>
                <td class="px-3 py-2.5 text-toned">
                  <button v-if="m.dentistId" type="button" class="text-start hover:text-primary hover:underline" @click="dentistId = m.dentistId; pickerKey++">
                    {{ ln(lookups.user(m.dentistId)) }}
                  </button>
                  <span v-else class="text-dimmed">—</span>
                </td>
                <td class="px-3 py-2.5 text-toned">
                  {{ ln(lookups.user(m.userId)) }}
                </td>
                <td class="whitespace-nowrap px-3 py-2.5">
                  <NuxtLink v-if="m.referenceType === 'issue_request' && m.referenceId" :to="`/requests/${m.referenceId}`" class="text-primary hover:underline">
                    <bdi class="ltr-nums">{{ m.referenceNumber ?? t('movements.viewRequest') }}</bdi>
                  </NuxtLink>
                  <NuxtLink v-else-if="m.purchaseOrderId" :to="`/purchase-orders/${m.purchaseOrderId}`" class="text-primary hover:underline">
                    <bdi class="ltr-nums">{{ m.referenceNumber }}</bdi>
                  </NuxtLink>
                  <span v-else class="text-xs text-dimmed">{{ m.referenceType ? t(`movements.ref.${m.referenceType}`) : '—' }}</span>
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        <div v-if="log.total > PAGE_SIZE" class="mt-4 flex flex-wrap items-center justify-between gap-3">
          <p class="text-sm text-muted">
            {{ t('movements.showing', { from: fmt.number((log.page - 1) * PAGE_SIZE + 1), to: fmt.number(Math.min(log.page * PAGE_SIZE, log.total)), total: fmt.number(log.total) }) }}
          </p>
          <UPagination v-model:page="page" :total="log.total" :items-per-page="PAGE_SIZE" :sibling-count="1" show-edges />
        </div>
      </div>
    </div>
  </AppPage>
</template>
