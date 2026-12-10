<script setup lang="ts">
import type { Id, ItemListDto, PurchaseOrderDto, SupplierListDto } from '~/types'
import { isApiError } from '~/services/_client'
import { PO_APPROVAL_THRESHOLD, VAT_RATE } from '~/utils/constants'
import { toIsoDay } from '~/utils/dates'

/** Create / edit a purchase order. Saves as draft, or saves and submits for approval. */
const props = defineProps<{ order?: PurchaseOrderDto, defaultSupplierId?: Id }>()

const { t } = useI18n()
const { ln } = useLocalized()
const fmt = useFormat()
const notify = useNotify()

const { data: suppliers } = useAsyncData('po-form:suppliers', () => suppliersService.getSuppliers(), { default: () => [] as SupplierListDto[] })
const { data: items, status: itemsStatus } = useAsyncData('po-form:items', () => itemsService.getItems({ type: 'consumable' }), { default: () => [] as ItemListDto[] })
const itemMap = computed(() => new Map(items.value.map(i => [i.id, i])))

interface FormLine { itemId: Id, quantity: number, unitCost: number }
const supplierId = ref<Id | undefined>(props.order?.supplierId ?? props.defaultSupplierId)
const expectedDate = ref<string>(props.order?.expectedDate ?? '')
const notes = ref(props.order?.notes ?? '')
const lines = ref<FormLine[]>(props.order?.lines.map(l => ({ itemId: l.itemId, quantity: l.quantity, unitCost: l.unitCost })) ?? [])

const supplierItems = computed(() => suppliers.value.map(s => ({ label: ln(s), value: s.id, description: s.city ? t(`cities.${s.city}`) : undefined })))

// Picker = "add" action; re-mount after each add so it clears.
const picking = ref<Id | undefined>()
const pickerKey = ref(0)
watch(picking, (id) => {
  if (!id) return
  addLine(id)
  picking.value = undefined
  pickerKey.value++
})

function addLine(itemId: Id, quantity?: number) {
  const item = itemMap.value.get(itemId)
  if (!item || lines.value.some(l => l.itemId === itemId)) return
  lines.value.push({ itemId, quantity: quantity ?? Math.max(1, item.minStock), unitCost: item.unitCost })
}

/** Low / out-of-stock items, ordered up to twice their minimum. */
const reorderCandidates = computed(() => items.value.filter(i => i.stockLevel !== 'ok' && !lines.value.some(l => l.itemId === i.id)))
function addLowStock() {
  for (const i of reorderCandidates.value) addLine(i.id, Math.max(i.minStock, i.minStock * 2 - Math.max(0, i.onHand)))
  notify.info(t('purchaseOrders.form.lowStockAdded'))
}

const subtotal = computed(() => Math.round(lines.value.reduce((s, l) => s + (l.quantity || 0) * (l.unitCost || 0), 0) * 100) / 100)
const vat = computed(() => Math.round(subtotal.value * VAT_RATE * 100) / 100)
const needsApproval = computed(() => subtotal.value > PO_APPROVAL_THRESHOLD)

const fieldError = ref<{ field: string, code: string } | null>(null)
watch([supplierId, expectedDate], () => { fieldError.value = null })
const attempted = ref(false)
const clientError = computed(() => {
  if (!supplierId.value) return 'errors.supplierRequired'
  if (lines.value.length === 0) return 'errors.emptyOrder'
  if (lines.value.some(l => !l.quantity || l.quantity <= 0)) return 'errors.invalidQuantity'
  if (lines.value.some(l => !l.unitCost || l.unitCost <= 0)) return 'errors.invalidCost'
  return null
})

const saving = ref<'draft' | 'submit' | null>(null)
async function save(submit: boolean) {
  attempted.value = true
  if (clientError.value || !supplierId.value) return
  saving.value = submit ? 'submit' : 'draft'
  const input = { supplierId: supplierId.value, expectedDate: expectedDate.value || null, notes: notes.value, lines: lines.value }
  try {
    let po = props.order
      ? await purchasingService.updatePurchaseOrder(props.order.id, input)
      : await purchasingService.createPurchaseOrder(input)
    if (submit) {
      po = await purchasingService.submitPurchaseOrder(po.id)
      notify.success(
        t(po.status === 'pending_approval' ? 'purchaseOrders.submittedForApproval' : 'purchaseOrders.autoApproved', { number: po.number }),
        po.status === 'pending_approval' ? t('purchaseOrders.submittedForApprovalDesc') : undefined,
      )
      await refreshNuxtData([PENDING_APPROVALS_KEY, NOTIFICATIONS_KEY])
    }
    else {
      notify.success(t('purchaseOrders.draftSaved', { number: po.number }))
    }
    await navigateTo(`/purchase-orders/${po.id}`)
  }
  catch (e) {
    const field = isApiError(e) ? e.details?.field : undefined
    if (isApiError(e) && typeof field === 'string') fieldError.value = { field, code: e.code }
    else notify.error(e)
  }
  finally {
    saving.value = null
  }
}
</script>

<template>
  <div class="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_20rem] lg:items-start">
    <div class="space-y-6">
      <UCard>
        <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <UFormField
            :label="t('purchaseOrders.supplier')"
            required
            :error="fieldError?.field === 'supplierId' ? t(fieldError.code) : attempted && !supplierId ? t('errors.supplierRequired') : undefined"
            class="sm:col-span-2"
          >
            <USelectMenu
              v-model="supplierId"
              :items="supplierItems"
              value-key="value"
              icon="i-lucide-truck"
              :placeholder="t('purchaseOrders.form.pickSupplier')"
              :search-input="{ placeholder: t('common.searchPlaceholder') }"
              class="w-full"
            />
          </UFormField>
          <UFormField
            :label="t('purchaseOrders.expectedDate')"
            :error="fieldError?.field === 'expectedDate' ? t(fieldError.code) : undefined"
          >
            <UInput v-model="expectedDate" type="date" :min="toIsoDay(new Date())" class="w-full" />
          </UFormField>
          <UFormField :label="t('common.note')" class="sm:col-span-2">
            <UTextarea v-model="notes" :rows="2" autoresize class="w-full" :placeholder="t('purchaseOrders.form.notesPlaceholder')" />
          </UFormField>
        </div>
      </UCard>

      <UCard :ui="{ body: 'space-y-3' }">
        <template #header>
          <div class="flex flex-wrap items-center justify-between gap-2">
            <h2 class="font-semibold text-highlighted">
              {{ t('purchaseOrders.form.lines') }}
            </h2>
            <UButton
              v-if="reorderCandidates.length"
              size="sm"
              color="warning"
              variant="soft"
              icon="i-lucide-triangle-alert"
              :label="t('purchaseOrders.form.addLowStock', { n: fmt.number(reorderCandidates.length) })"
              @click="addLowStock"
            />
          </div>
        </template>

        <ItemPicker
          :key="pickerKey"
          v-model="picking"
          :items="items"
          :exclude="lines.map(l => l.itemId)"
          :loading="itemsStatus === 'pending'"
          :placeholder="t('directIssue.addItemPlaceholder')"
        />

        <UEmpty
          v-if="lines.length === 0"
          icon="i-lucide-package-plus"
          :title="t('purchaseOrders.form.noLines')"
          :description="t('purchaseOrders.form.noLinesDesc')"
          variant="naked"
          class="rounded-lg border border-dashed border-default py-8"
        />
        <ul v-else class="divide-y divide-default rounded-lg border border-default">
          <li v-for="(l, i) in lines" :key="l.itemId" class="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-2 px-3 py-3 sm:flex">
            <div class="col-span-2 flex min-w-0 items-center gap-3 sm:flex-1">
              <ItemThumb :item="itemMap.get(l.itemId)" size="sm" />
              <div class="min-w-0">
                <p class="text-sm font-medium text-highlighted">
                  {{ ln(itemMap.get(l.itemId)) }}
                </p>
                <p class="text-xs text-muted">
                  <span class="ltr-nums">{{ itemMap.get(l.itemId)?.sku }}</span>
                  · {{ t('items.onHand') }} {{ fmt.number(itemMap.get(l.itemId)?.onHand ?? 0) }}
                  / {{ t('items.min') }} {{ fmt.number(itemMap.get(l.itemId)?.minStock ?? 0) }}
                  <StatusBadge v-if="itemMap.get(l.itemId) && itemMap.get(l.itemId)!.stockLevel !== 'ok'" kind="stock" :value="itemMap.get(l.itemId)!.stockLevel" size="xs" class="ms-1" />
                </p>
              </div>
            </div>
            <div class="flex items-center gap-2">
              <UFormField :label="t('purchaseOrders.qty')" :ui="{ label: 'text-xs' }">
                <UInputNumber v-model="lines[i]!.quantity" :min="1" class="w-28" size="sm" />
              </UFormField>
              <UFormField :label="t('purchaseOrders.unitCost')" :ui="{ label: 'text-xs' }">
                <UInputNumber
                  v-model="lines[i]!.unitCost"
                  :min="0.01"
                  :step="0.01"
                  :format-options="{ minimumFractionDigits: 2, maximumFractionDigits: 2 }"
                  class="w-32"
                  size="sm"
                />
              </UFormField>
            </div>
            <div class="flex items-center justify-end gap-1 sm:w-36">
              <span class="text-sm font-semibold tabular-nums text-highlighted">{{ fmt.money((l.quantity || 0) * (l.unitCost || 0)) }}</span>
              <UButton color="neutral" variant="ghost" size="sm" icon="i-lucide-x" :aria-label="t('common.remove')" @click="lines.splice(i, 1)" />
            </div>
          </li>
        </ul>
      </UCard>
    </div>

    <!-- Totals + approval rule -->
    <UCard class="lg:sticky lg:top-0">
      <dl class="space-y-2 text-sm">
        <div class="flex justify-between gap-2">
          <dt class="text-muted">
            {{ t('purchaseOrders.subtotal') }}
          </dt>
          <dd class="tabular-nums text-highlighted">
            {{ fmt.money(subtotal) }}
          </dd>
        </div>
        <div class="flex justify-between gap-2">
          <dt class="text-muted">
            {{ t('purchaseOrders.vat', { pct: fmt.percent(VAT_RATE) }) }}
          </dt>
          <dd class="tabular-nums text-highlighted">
            {{ fmt.money(vat) }}
          </dd>
        </div>
        <div class="flex justify-between gap-2 border-t border-default pt-2 text-base font-semibold">
          <dt class="text-highlighted">
            {{ t('purchaseOrders.total') }}
          </dt>
          <dd class="tabular-nums text-highlighted">
            {{ fmt.money(subtotal + vat) }}
          </dd>
        </div>
      </dl>

      <UAlert
        class="mt-4"
        :color="needsApproval ? 'warning' : 'info'"
        variant="subtle"
        :icon="needsApproval ? 'i-lucide-hourglass' : 'i-lucide-badge-check'"
        :title="needsApproval ? t('purchaseOrders.form.needsApproval') : t('purchaseOrders.form.autoApproval')"
        :description="t('purchaseOrders.form.thresholdNote', { amount: fmt.money(PO_APPROVAL_THRESHOLD) })"
      />

      <p v-if="attempted && clientError" class="mt-3 flex items-center gap-1.5 text-sm text-error">
        <UIcon name="i-lucide-circle-alert" class="size-4" />
        {{ t(clientError) }}
      </p>

      <div class="mt-4 flex flex-col gap-2">
        <UButton
          block
          size="lg"
          icon="i-lucide-send"
          :label="needsApproval ? t('purchaseOrders.form.saveSubmitApproval') : t('purchaseOrders.form.saveSubmit')"
          :loading="saving === 'submit'"
          :disabled="!!saving"
          @click="save(true)"
        />
        <UButton
          block
          color="neutral"
          variant="outline"
          icon="i-lucide-save"
          :label="t('purchaseOrders.form.saveDraft')"
          :loading="saving === 'draft'"
          :disabled="!!saving"
          @click="save(false)"
        />
      </div>
    </UCard>
  </div>
</template>
