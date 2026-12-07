<script setup lang="ts">
import type { AdjustmentReason, BatchDto, Id, ItemListDto, StockMovement } from '~/types'

definePageMeta({ roles: ['owner', 'storekeeper'] })

const REASONS: AdjustmentReason[] = ['count_correction', 'found', 'lost', 'damaged', 'expired', 'other']
const OUTBOUND_ONLY: AdjustmentReason[] = ['lost', 'damaged', 'expired']

const { t } = useI18n()
const { ln } = useLocalized()
const fmt = useFormat()
const route = useRoute()
const notify = useNotify()
const confirm = useConfirm()
const lookups = useLookups()
const { can, isReadOnly } = usePermissions()

/* ---------- Data ---------- */
const { data: items, refresh: refreshItems } = useAsyncData(
  'adjust:items',
  () => itemsService.getItems({ type: 'consumable' }),
  { default: () => [] as ItemListDto[] },
)
const { data: allBatches, refresh: refreshBatches } = useAsyncData('adjust:batches', () => stockService.getBatches(), { default: () => [] as BatchDto[] })
const { data: recent, status: recentStatus, refresh: refreshRecent } = useAsyncData(
  'adjust:recent',
  () => stockService.getMovements({ types: ['adjustment', 'expired', 'damaged'] }),
  { default: () => [] as StockMovement[] },
)
const expiredLots = computed(() => allBatches.value.filter(b => b.expiryStatus === 'expired' && b.onHand > 0))

/* ---------- Form ---------- */
const itemId = ref<Id | undefined>(route.query.item ? String(route.query.item) : undefined)
const batchId = ref<Id | undefined>()
const reason = ref<AdjustmentReason>('count_correction')
const direction = ref<'in' | 'out'>('out')
const qty = ref<number>(1)
const note = ref('')
const saving = ref(false)
const attempted = ref(false)

const item = computed(() => items.value.find(i => i.id === itemId.value))
const itemBatches = computed(() => allBatches.value.filter(b => b.itemId === itemId.value))
const batch = computed(() => itemBatches.value.find(b => b.id === batchId.value))
const batchItems = computed(() => itemBatches.value
  .filter(b => b.onHand > 0 || direction.value === 'in')
  .map(b => ({
    label: `${b.lotNumber} · ${fmt.number(b.onHand)} ${t(`units.${item.value?.unit ?? 'piece'}`)}${b.expiryDate ? ` · ${fmt.day(b.expiryDate, 'short')}` : ''}`,
    value: b.id,
  })))

const reasonItems = computed(() => REASONS.map(r => ({ label: t(`adjustmentReason.${r}`), value: r })))
const directionItems = computed(() => [
  { label: t('adjustments.remove'), value: 'out', icon: 'i-lucide-minus', disabled: reason.value === 'found' },
  { label: t('adjustments.add'), value: 'in', icon: 'i-lucide-plus', disabled: OUTBOUND_ONLY.includes(reason.value) },
])

// The reason decides the direction when it only goes one way.
watch(reason, (r) => {
  if (OUTBOUND_ONLY.includes(r)) direction.value = 'out'
  else if (r === 'found') direction.value = 'in'
})
// New item → pick its first lot (FEFO order).
watch(itemId, () => {
  batchId.value = itemBatches.value.find(b => b.onHand > 0)?.id ?? itemBatches.value[0]?.id
}, { immediate: true })
watch(itemBatches, (list) => {
  if (!batchId.value && list.length) batchId.value = list.find(b => b.onHand > 0)?.id ?? list[0]!.id
})

const current = computed(() => (item.value?.trackBatch ? batch.value?.onHand ?? 0 : item.value?.onHand ?? 0))
const delta = computed(() => (direction.value === 'out' ? -1 : 1) * (qty.value || 0))
const after = computed(() => current.value + delta.value)
const maxQty = computed(() => (direction.value === 'out' ? current.value : undefined))

const errorKey = computed(() => {
  if (!item.value) return 'adjustments.pickItem'
  if (item.value.trackBatch && !batch.value) return 'errors.batchRequired'
  if (!qty.value || qty.value <= 0 || !Number.isInteger(qty.value)) return 'errors.invalidQuantity'
  if (after.value < 0) return 'errors.insufficientStock'
  if (reason.value === 'other' && !note.value.trim()) return 'errors.noteRequired'
  return null
})

/** Unicode first-strong isolate, so mixed Arabic/Latin/number fragments keep their order inside a sentence. */
const isolate = (s: string) => `⁨${s}⁩`

function resetForm() {
  qty.value = 1
  note.value = ''
  attempted.value = false
}

async function refreshAll() {
  await Promise.all([refreshItems(), refreshBatches(), refreshRecent()])
}

async function save() {
  attempted.value = true
  if (errorKey.value || !item.value) return
  saving.value = true
  try {
    await stockService.createAdjustment({
      itemId: item.value.id,
      batchId: item.value.trackBatch ? batch.value!.id : null,
      quantity: delta.value,
      reasonCode: reason.value,
      note: note.value,
    })
    notify.success(t('adjustments.saved', { item: isolate(ln(item.value)), delta: isolate(`${delta.value > 0 ? '+' : '−'}${fmt.number(Math.abs(delta.value))}`) }))
    resetForm()
    await refreshAll()
  }
  catch (e) {
    notify.error(e)
  }
  finally {
    saving.value = false
  }
}

/* ---------- Expired lots ---------- */
const writingOff = ref<Id | null>(null)
async function writeOff(b: BatchDto) {
  const it = items.value.find(i => i.id === b.itemId)
  const unit = it ? t(`units.${it.unit}`) : ''
  const ok = await confirm({
    title: t('items.writeOffTitle', { lot: b.lotNumber }),
    description: t('items.writeOffDesc', { n: fmt.number(b.onHand), unit, value: fmt.money(b.onHand * b.costPerUnit) }),
    confirmLabel: t('items.writeOff'),
    color: 'error',
    icon: 'i-lucide-calendar-x',
  })
  if (!ok) return
  writingOff.value = b.id
  try {
    await stockService.writeOffBatch(b.id, 'expired', t('items.writeOffNote'))
    notify.success(t('items.writtenOff', { lot: b.lotNumber }))
    await refreshAll()
  }
  catch (e) {
    notify.error(e)
  }
  finally {
    writingOff.value = null
  }
}
</script>

<template>
  <AppPage :title="t('nav.adjustments')" :read-only="isReadOnly">
    <div class="grid grid-cols-1 gap-6 lg:grid-cols-5">
      <!-- Adjustment form (storekeeper) -->
      <UCard v-if="can('stock.adjust')" class="lg:col-span-3">
        <template #header>
          <h2 class="font-semibold text-highlighted">
            {{ t('adjustments.new') }}
          </h2>
          <p class="text-sm text-muted">
            {{ t('adjustments.intro') }}
          </p>
        </template>

        <div class="space-y-4">
          <UFormField :label="t('items.item')" required>
            <ItemPicker v-model="itemId" :items="items" />
          </UFormField>

          <UFormField v-if="item?.trackBatch" :label="t('items.lot')" required>
            <USelect v-model="batchId" :items="batchItems" value-key="value" class="w-full" :ui="{ base: 'ltr-nums' }" :placeholder="t('adjustments.pickLot')" />
          </UFormField>

          <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <UFormField :label="t('adjustments.reason')" required>
              <USelect v-model="reason" :items="reasonItems" value-key="value" class="w-full" />
            </UFormField>
            <UFormField :label="t('adjustments.direction')" required>
              <UTabs v-model="direction" :items="directionItems" :content="false" size="sm" class="w-full" />
            </UFormField>
          </div>

          <div class="flex flex-wrap items-end gap-4">
            <UFormField :label="t('adjustments.quantity')" required>
              <UInputNumber v-model="qty" :min="1" :max="maxQty" class="w-40" />
            </UFormField>
            <div v-if="item" class="pb-2 text-sm">
              <span class="text-muted">{{ t('items.onHand') }}:</span>
              <bdi class="ms-1 font-medium tabular-nums text-highlighted">{{ fmt.number(current) }}</bdi>
              <UIcon name="i-lucide-arrow-right" class="mx-1.5 inline size-4 align-middle text-dimmed" />
              <bdi class="font-semibold tabular-nums" :class="after < 0 ? 'text-error' : delta < 0 ? 'text-warning' : 'text-success'">{{ fmt.number(after) }}</bdi>
              <span class="ms-1 text-muted">{{ t(`units.${item.unit}`) }}</span>
            </div>
          </div>

          <UFormField :label="t('common.note')" :required="reason === 'other'">
            <UTextarea v-model="note" :rows="2" autoresize class="w-full" :placeholder="t('adjustments.notePlaceholder')" />
          </UFormField>

          <p v-if="attempted && errorKey" class="flex items-center gap-1.5 text-sm text-error">
            <UIcon name="i-lucide-circle-alert" class="size-4" />
            {{ t(errorKey) }}
          </p>
        </div>

        <template #footer>
          <div class="flex justify-end">
            <UButton icon="i-lucide-check" :label="t('adjustments.save')" :loading="saving" @click="save" />
          </div>
        </template>
      </UCard>

      <!-- Expired lots still on the shelf -->
      <UCard :class="can('stock.adjust') ? 'lg:col-span-2' : 'lg:col-span-5'" :ui="{ body: 'p-0 sm:p-0' }">
        <template #header>
          <h2 class="flex items-center gap-2 font-semibold text-highlighted">
            <UIcon name="i-lucide-calendar-x" class="size-5 text-error" />
            {{ t('adjustments.expiredLots') }}
          </h2>
          <p class="text-sm text-muted">
            {{ t('adjustments.expiredLotsDesc') }}
          </p>
        </template>
        <UEmpty v-if="expiredLots.length === 0" icon="i-lucide-circle-check" :title="t('adjustments.noExpired')" variant="naked" class="py-8" />
        <ul v-else class="divide-y divide-default">
          <li v-for="b in expiredLots" :key="b.id" class="flex flex-wrap items-center gap-3 px-4 py-3">
            <div class="min-w-0 flex-1">
              <NuxtLink :to="`/items/${b.itemId}`" class="text-sm font-medium text-highlighted hover:underline">
                {{ ln(lookups.item(b.itemId)) }}
              </NuxtLink>
              <p class="text-xs text-muted">
                <span class="ltr-nums">{{ b.lotNumber }}</span>
                · {{ b.expiryDate ? fmt.day(b.expiryDate, 'short') : '' }}
                · {{ fmt.number(b.onHand) }} {{ t(`units.${lookups.item(b.itemId)?.unit ?? 'piece'}`) }}
                · {{ fmt.money(b.onHand * b.costPerUnit) }}
              </p>
            </div>
            <UButton
              v-if="can('stock.adjust')"
              color="error"
              variant="soft"
              size="sm"
              icon="i-lucide-trash-2"
              :label="t('items.writeOff')"
              :loading="writingOff === b.id"
              @click="writeOff(b)"
            />
          </li>
        </ul>
      </UCard>
    </div>

    <section class="mt-8 space-y-2">
      <h2 class="font-semibold text-highlighted">
        {{ t('adjustments.recent') }}
      </h2>
      <ListSkeleton v-if="recentStatus === 'pending' && recent.length === 0" :rows="5" />
      <UEmpty v-else-if="recent.length === 0" icon="i-lucide-history" :title="t('items.noMovements')" variant="naked" class="py-8" />
      <MovementList v-else :movements="recent" :batches="allBatches" :page-size="15" />
    </section>
  </AppPage>
</template>
