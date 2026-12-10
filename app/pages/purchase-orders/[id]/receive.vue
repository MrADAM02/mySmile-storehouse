<script setup lang="ts">
import type { Id } from '~/types'
import { isApiError } from '~/services/_client'
import { addDays, toIsoDay } from '~/utils/dates'

definePageMeta({ roles: ['storekeeper'] })

const route = useRoute()
const id = String(route.params.id)
const { t } = useI18n()
const { ln } = useLocalized()
const fmt = useFormat()
const notify = useNotify()
const lookups = useLookups()

const { data: po, error } = useAsyncData(`po:${id}:receive`, () => purchasingService.getPurchaseOrderById(id))
const receivable = computed(() => !!po.value && ['approved', 'sent', 'partially_received'].includes(po.value.status))

interface ReceiveLine { poLineId: Id, itemId: Id, remaining: number, unitCost: number, qty: number, lotNumber: string, expiryDate: string }
const lines = ref<ReceiveLine[]>([])
watch(po, (p) => {
  lines.value = (p?.lines ?? [])
    .filter(l => l.quantity - l.receivedQty > 0)
    .map(l => ({ poLineId: l.id, itemId: l.itemId, remaining: l.quantity - l.receivedQty, unitCost: l.unitCost, qty: l.quantity - l.receivedQty, lotNumber: '', expiryDate: '' }))
}, { immediate: true })

const note = ref('')
const minExpiry = toIsoDay(addDays(new Date(), 1))
const itemOf = (l: ReceiveLine) => lookups.item(l.itemId)

/** i18n key of what is missing on a line, or null. Mirrors the API rules. */
function lineError(l: ReceiveLine): string | null {
  if (!l.qty) return null
  const item = itemOf(l)
  if (l.qty > l.remaining) return 'errors.overReceive'
  if (item?.trackBatch && !l.lotNumber.trim()) return 'errors.lotRequired'
  if (item?.trackExpiry && !l.expiryDate) return 'errors.expiryRequired'
  if (l.expiryDate && l.expiryDate < minExpiry) return 'errors.expiryInPast'
  return null
}
const serverError = ref<{ poLineId: string, code: string } | null>(null)
watch(lines, () => { serverError.value = null }, { deep: true })
const errorOf = (l: ReceiveLine) => lineError(l) ?? (serverError.value?.poLineId === l.poLineId ? serverError.value.code : null)

const totalUnits = computed(() => lines.value.reduce((s, l) => s + (l.qty || 0), 0))
const totalValue = computed(() => lines.value.reduce((s, l) => s + (l.qty || 0) * l.unitCost, 0))
const completes = computed(() => lines.value.every(l => (l.qty || 0) >= l.remaining))
const attempted = ref(false)

function receiveAll() {
  for (const l of lines.value) l.qty = l.remaining
}
function receiveNone() {
  for (const l of lines.value) l.qty = 0
}

const saving = ref(false)
async function submit() {
  attempted.value = true
  if (totalUnits.value === 0 || lines.value.some(l => lineError(l))) return
  saving.value = true
  try {
    const grn = await purchasingService.receivePurchaseOrder(id, {
      note: note.value,
      lines: lines.value.filter(l => l.qty > 0).map(l => ({
        poLineId: l.poLineId,
        quantity: l.qty,
        lotNumber: l.lotNumber || undefined,
        expiryDate: l.expiryDate || undefined,
      })),
    })
    notify.success(t('receive.done', { number: grn.number }), completes.value ? t('receive.doneFull') : t('receive.donePartial'))
    await navigateTo(`/purchase-orders/${id}`)
  }
  catch (e) {
    const poLineId = isApiError(e) ? e.details?.poLineId : undefined
    if (isApiError(e) && typeof poLineId === 'string') serverError.value = { poLineId, code: e.code }
    notify.error(e)
  }
  finally {
    saving.value = false
  }
}
</script>

<template>
  <AppPage :title="po ? t('receive.title', { number: po.number }) : t('purchaseOrders.receive')" :back="`/purchase-orders/${id}`">
    <UEmpty v-if="error" icon="i-lucide-file-x" :title="t('errors.notFound')" variant="naked" />
    <ListSkeleton v-else-if="!po" :rows="4" />
    <UEmpty
      v-else-if="!receivable"
      icon="i-lucide-lock"
      :title="t('receive.notReceivable')"
      :actions="[{ label: t('common.back'), to: `/purchase-orders/${id}`, icon: 'i-lucide-arrow-left' }]"
      variant="naked"
    />

    <div v-else class="mx-auto max-w-4xl space-y-4">
      <div class="flex flex-wrap items-center gap-2">
        <p class="me-auto text-sm text-muted">
          {{ t('receive.intro') }}
        </p>
        <UButton size="sm" color="neutral" variant="outline" icon="i-lucide-check-check" :label="t('receive.all')" @click="receiveAll" />
        <UButton size="sm" color="neutral" variant="ghost" icon="i-lucide-eraser" :label="t('receive.none')" @click="receiveNone" />
      </div>

      <ul class="space-y-3">
        <li
          v-for="l in lines"
          :key="l.poLineId"
          class="rounded-lg border p-3 sm:p-4"
          :class="attempted && errorOf(l) ? 'border-error/50 bg-error/5' : l.qty ? 'border-primary/40' : 'border-default opacity-80'"
        >
          <div class="flex flex-wrap items-start gap-2">
            <ItemThumb :item="itemOf(l)" size="sm" class="me-1" />
            <div class="min-w-0 flex-1">
              <p class="font-medium text-highlighted">
                {{ ln(itemOf(l)) }}
              </p>
              <p class="text-xs text-muted">
                <span class="ltr-nums">{{ itemOf(l)?.sku }}</span>
                · {{ t('receive.remaining', { n: fmt.qty(l.remaining, itemOf(l)?.unit) }) }}
                · {{ fmt.money(l.unitCost) }}
              </p>
            </div>
            <UBadge v-if="itemOf(l)?.trackBatch" color="neutral" variant="outline" size="sm" icon="i-lucide-layers" :label="t('items.batchTracked')" />
          </div>
          <div class="mt-3 grid gap-3 sm:grid-cols-3">
            <UFormField :label="t('receive.qty')" :ui="{ label: 'text-xs' }">
              <UInputNumber v-model="l.qty" :min="0" :max="l.remaining" class="w-full" />
            </UFormField>
            <UFormField v-if="itemOf(l)?.trackBatch" :label="t('items.lot')" :required="l.qty > 0" :ui="{ label: 'text-xs' }">
              <UInput v-model="l.lotNumber" dir="ltr" :placeholder="t('receive.lotPlaceholder')" class="ltr-nums w-full uppercase" :disabled="!l.qty" />
            </UFormField>
            <UFormField v-if="itemOf(l)?.trackExpiry" :label="t('receive.expiry')" :required="l.qty > 0" :ui="{ label: 'text-xs' }">
              <UInput v-model="l.expiryDate" type="date" :min="minExpiry" class="w-full" :disabled="!l.qty" />
            </UFormField>
          </div>
          <p v-if="attempted && errorOf(l)" class="mt-2 flex items-center gap-1.5 text-sm text-error">
            <UIcon name="i-lucide-circle-alert" class="size-4" />
            {{ t(errorOf(l)!) }}
          </p>
        </li>
      </ul>

      <UFormField :label="t('common.note')">
        <UTextarea v-model="note" :rows="2" autoresize class="w-full" :placeholder="t('receive.notePlaceholder')" />
      </UFormField>

      <div class="sticky bottom-0 z-10 -mx-4 flex flex-wrap items-center gap-3 border-t border-default bg-default/95 px-4 py-3 backdrop-blur sm:mx-0 sm:rounded-lg sm:border">
        <div class="me-auto text-sm">
          <p class="text-muted">
            {{ t('receive.summary', { n: fmt.number(totalUnits) }) }}
            <UBadge :color="completes ? 'success' : 'warning'" variant="subtle" size="sm" class="ms-1" :label="completes ? t('receive.willComplete') : t('receive.willBePartial')" />
          </p>
          <p class="font-semibold tabular-nums text-highlighted">
            {{ fmt.money(totalValue) }}
          </p>
        </div>
        <p v-if="attempted && totalUnits === 0" class="text-sm text-error">
          {{ t('errors.nothingToReceive') }}
        </p>
        <UButton size="lg" icon="i-lucide-package-check" :label="t('receive.submit')" :loading="saving" @click="submit" />
      </div>
    </div>
  </AppPage>
</template>
