<script setup lang="ts">
import type { GoodsReceipt, Supplier } from '~/types'
import { VAT_RATE } from '~/utils/constants'
import { toIsoDay } from '~/utils/dates'

definePageMeta({ roles: ['owner', 'storekeeper'] })

const route = useRoute()
const id = String(route.params.id)
const { t, te } = useI18n()
const { ln } = useLocalized()
const fmt = useFormat()
const notify = useNotify()
const confirm = useConfirm()
const lookups = useLookups()
const { can, isReadOnly } = usePermissions()
const decisions = usePoDecisions()

const { data: po, status, error, refresh } = useAsyncData(`po:${id}`, () => purchasingService.getPurchaseOrderById(id))
const { data: receipts, refresh: refreshReceipts } = useAsyncData(`po:${id}:receipts`, () => purchasingService.getGoodsReceipts(id), { default: () => [] as GoodsReceipt[] })
const { data: supplier } = useAsyncData(
  `po:${id}:supplier`,
  async () => (po.value ? suppliersService.getSupplierById(po.value.supplierId) : null as Supplier | null),
  { watch: [() => po.value?.supplierId] },
)

const manage = computed(() => can('po.manage'))
const s = computed(() => po.value?.status)
const canEdit = computed(() => manage.value && (s.value === 'draft' || s.value === 'rejected'))
const canSubmit = computed(() => manage.value && s.value === 'draft')
const canSend = computed(() => manage.value && s.value === 'approved')
const canReceive = computed(() => manage.value && (s.value === 'approved' || s.value === 'sent' || s.value === 'partially_received'))
const canCancel = computed(() => manage.value && !!po.value && po.value.lines.every(l => l.receivedQty === 0)
  && ['draft', 'pending_approval', 'approved', 'sent', 'rejected'].includes(po.value.status))
const canDecide = computed(() => can('po.approve') && s.value === 'pending_approval')
const isLate = computed(() => !!po.value?.expectedDate && po.value.expectedDate < toIsoDay(new Date()) && ['approved', 'sent', 'partially_received'].includes(po.value.status))
const cityName = (c: string) => (c && te(`cities.${c}`) ? t(`cities.${c}`) : c)

const busy = ref<string | null>(null)
async function act(key: string, fn: () => Promise<unknown>, success: string) {
  busy.value = key
  try {
    await fn()
    notify.success(success)
    await Promise.all([refresh(), refreshNuxtData([PENDING_APPROVALS_KEY, NOTIFICATIONS_KEY])])
  }
  catch (e) {
    notify.error(e)
  }
  finally {
    busy.value = null
  }
}
async function submit() {
  if (!po.value) return
  busy.value = 'submit'
  try {
    const updated = await purchasingService.submitPurchaseOrder(id)
    notify.success(
      t(updated.status === 'pending_approval' ? 'purchaseOrders.submittedForApproval' : 'purchaseOrders.autoApproved', { number: updated.number }),
      updated.status === 'pending_approval' ? t('purchaseOrders.submittedForApprovalDesc') : undefined,
    )
    await Promise.all([refresh(), refreshNuxtData([PENDING_APPROVALS_KEY, NOTIFICATIONS_KEY])])
  }
  catch (e) {
    notify.error(e)
  }
  finally {
    busy.value = null
  }
}
const markSent = () => act('send', () => purchasingService.markSent(id), t('purchaseOrders.markedSent', { number: po.value?.number }))
async function cancel() {
  const ok = await confirm({
    title: t('purchaseOrders.cancelTitle', { number: po.value?.number }),
    description: t('purchaseOrders.cancelDesc'),
    confirmLabel: t('purchaseOrders.cancel'),
    color: 'error',
    icon: 'i-lucide-ban',
  })
  if (ok) await act('cancel', () => purchasingService.cancelPurchaseOrder(id), t('purchaseOrders.cancelled', { number: po.value?.number }))
}
async function decide(kind: 'approve' | 'reject') {
  if (!po.value) return
  const changed = kind === 'approve' ? await decisions.approve(po.value) : await decisions.reject(po.value)
  if (changed) await refresh()
}
</script>

<template>
  <AppPage :title="po?.number ?? t('nav.purchaseOrders')" back="/purchase-orders" :read-only="isReadOnly">
    <template v-if="po" #actions>
      <UButton :to="`/print/po/${id}`" color="neutral" variant="outline" icon="i-lucide-printer" :label="t('print.print')" :aria-label="t('print.print')" :ui="{ label: 'hidden sm:inline' }" />
      <UButton v-if="canEdit" :to="`/purchase-orders/${id}/edit`" color="neutral" variant="outline" icon="i-lucide-pencil" :label="t('common.edit')" class="hidden sm:inline-flex" />
      <UButton v-if="canReceive" :to="`/purchase-orders/${id}/receive`" icon="i-lucide-package-plus" :label="t('purchaseOrders.receive')" />
    </template>

    <UEmpty
      v-if="error"
      icon="i-lucide-file-x"
      :title="t('errors.notFound')"
      :actions="[{ label: t('common.back'), to: '/purchase-orders', icon: 'i-lucide-arrow-left' }]"
      variant="naked"
    />

    <div v-else-if="!po && status === 'pending'" class="space-y-4">
      <USkeleton class="h-40 w-full rounded-xl" />
      <ListSkeleton :rows="4" />
    </div>

    <div v-else-if="po" class="space-y-6">
      <!-- Owner decision -->
      <UCard v-if="canDecide" class="ring-2 ring-warning/40">
        <div class="flex flex-wrap items-center gap-3">
          <UIcon name="i-lucide-hourglass" class="size-6 text-warning" />
          <div class="min-w-0 flex-1">
            <p class="font-semibold text-highlighted">
              {{ t('approvals.decisionTitle') }}
            </p>
            <p class="text-sm text-muted">
              {{ t('approvals.decisionDesc', { amount: fmt.money(po.subtotal) }) }}
            </p>
          </div>
          <UButton color="error" variant="soft" icon="i-lucide-x" :label="t('requests.reject')" :loading="decisions.busy.value === po.id" @click="decide('reject')" />
          <UButton color="success" icon="i-lucide-check" :label="t('approvals.approve')" :loading="decisions.busy.value === po.id" @click="decide('approve')" />
        </div>
      </UCard>

      <!-- Header -->
      <UCard>
        <div class="flex flex-wrap items-start gap-4">
          <div class="flex size-12 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
            <UIcon name="i-lucide-truck" class="size-6" />
          </div>
          <div class="min-w-0 flex-1">
            <p class="text-lg font-semibold text-highlighted">
              {{ supplier ? ln(supplier) : '…' }}
            </p>
            <p v-if="supplier" class="text-sm text-muted">
              <bdi>{{ supplier.contactPerson }}</bdi><template v-if="supplier.city">
                · {{ cityName(supplier.city) }}
              </template>
              <template v-if="supplier.phone">
                · <bdi dir="ltr" class="whitespace-nowrap">{{ supplier.phone }}</bdi>
              </template>
            </p>
          </div>
          <StatusBadge kind="po" :value="po.status" size="lg" />
        </div>

        <dl class="mt-4 grid grid-cols-2 gap-x-6 gap-y-3 text-sm sm:grid-cols-4">
          <div>
            <dt class="text-xs text-muted">
              {{ t('purchaseOrders.createdBy') }}
            </dt>
            <dd class="font-medium text-highlighted">
              {{ ln(lookups.user(po.createdBy)) }}
            </dd>
            <dd class="text-xs text-muted">
              {{ fmt.dateTime(po.createdAt) }}
            </dd>
          </div>
          <div v-if="po.approvedAt">
            <dt class="text-xs text-muted">
              {{ po.status === 'rejected' ? t('purchaseOrders.rejectedBy') : t('purchaseOrders.approvedBy') }}
            </dt>
            <dd class="font-medium text-highlighted">
              {{ po.approvedBy ? ln(lookups.user(po.approvedBy)) : t('purchaseOrders.autoApprovedLabel') }}
            </dd>
            <dd class="text-xs text-muted">
              {{ fmt.dateTime(po.approvedAt) }}
            </dd>
          </div>
          <div v-else-if="po.submittedAt">
            <dt class="text-xs text-muted">
              {{ t('purchaseOrders.submitted') }}
            </dt>
            <dd class="font-medium text-highlighted">
              {{ fmt.dateTime(po.submittedAt) }}
            </dd>
          </div>
          <div>
            <dt class="text-xs text-muted">
              {{ t('purchaseOrders.expectedDate') }}
            </dt>
            <dd class="font-medium" :class="isLate ? 'text-error' : 'text-highlighted'">
              {{ po.expectedDate ? fmt.day(po.expectedDate) : '—' }}
              <UBadge v-if="isLate" color="error" variant="subtle" size="xs" :label="t('purchaseOrders.late')" class="ms-1" />
            </dd>
          </div>
          <div>
            <dt class="text-xs text-muted">
              {{ t('purchaseOrders.total') }}
            </dt>
            <dd class="font-semibold text-highlighted">
              {{ fmt.money(po.total) }}
            </dd>
            <dd v-if="po.requiresApproval" class="text-xs text-warning">
              {{ t('purchaseOrders.overThreshold') }}
            </dd>
          </div>
        </dl>

        <UAlert
          v-if="po.status === 'rejected' && po.rejectionReason"
          class="mt-4"
          color="error"
          variant="subtle"
          icon="i-lucide-circle-x"
          :title="t('purchaseOrders.rejectedBecause')"
          :description="po.rejectionReason"
        />
        <UAlert
          v-else-if="po.status === 'pending_approval' && !canDecide"
          class="mt-4"
          color="warning"
          variant="subtle"
          icon="i-lucide-hourglass"
          :title="t('purchaseOrders.waitingApproval')"
          :description="t('purchaseOrders.waitingApprovalDesc')"
        />
        <blockquote v-if="po.notes" class="mt-4 rounded-md border-s-4 border-primary/40 bg-elevated/50 px-3 py-2 text-sm text-toned">
          {{ po.notes }}
        </blockquote>

        <div v-if="po.receivedPercent > 0" class="mt-4 flex items-center gap-3">
          <span class="text-xs text-muted">{{ t('purchaseOrders.received') }}</span>
          <UProgress :model-value="po.receivedPercent" :color="po.receivedPercent === 100 ? 'success' : 'primary'" class="flex-1" />
          <span class="text-sm font-medium tabular-nums text-highlighted">{{ fmt.percent(po.receivedPercent / 100) }}</span>
        </div>
      </UCard>

      <!-- Lines -->
      <section class="space-y-2">
        <h2 class="font-semibold text-highlighted">
          {{ t('purchaseOrders.form.lines') }}
        </h2>
        <div class="overflow-x-auto rounded-lg border border-default">
          <table class="w-full min-w-xl text-sm">
            <thead class="bg-elevated/50 text-xs text-muted">
              <tr>
                <th class="px-4 py-2 text-start font-medium">
                  {{ t('items.item') }}
                </th>
                <th class="px-3 py-2 text-end font-medium">
                  {{ t('purchaseOrders.ordered') }}
                </th>
                <th class="px-3 py-2 text-end font-medium">
                  {{ t('purchaseOrders.received') }}
                </th>
                <th class="px-3 py-2 text-end font-medium">
                  {{ t('purchaseOrders.unitCost') }}
                </th>
                <th class="px-4 py-2 text-end font-medium">
                  {{ t('purchaseOrders.lineTotal') }}
                </th>
              </tr>
            </thead>
            <tbody class="divide-y divide-default">
              <tr v-for="l in po.lines" :key="l.id">
                <td class="px-4 py-2.5">
                  <div class="flex items-center gap-3">
                    <ItemThumb :item="lookups.item(l.itemId)" size="xs" />
                    <div class="min-w-0">
                      <NuxtLink :to="`/items/${l.itemId}`" class="font-medium text-highlighted hover:underline">
                        {{ ln(lookups.item(l.itemId)) }}
                      </NuxtLink>
                      <p class="ltr-nums text-xs text-muted">
                        {{ lookups.item(l.itemId)?.sku }}
                      </p>
                    </div>
                  </div>
                </td>
                <td class="px-3 py-2.5 text-end tabular-nums">
                  {{ fmt.number(l.quantity) }}
                </td>
                <td class="px-3 py-2.5 text-end tabular-nums" :class="l.receivedQty >= l.quantity ? 'text-success' : l.receivedQty > 0 ? 'text-warning' : 'text-muted'">
                  {{ fmt.number(l.receivedQty) }}
                  <UIcon v-if="l.receivedQty >= l.quantity" name="i-lucide-check" class="ms-0.5 inline size-3.5 align-middle" />
                </td>
                <td class="px-3 py-2.5 text-end tabular-nums text-toned">
                  {{ fmt.money(l.unitCost) }}
                </td>
                <td class="px-4 py-2.5 text-end font-medium tabular-nums text-highlighted">
                  {{ fmt.money(l.quantity * l.unitCost) }}
                </td>
              </tr>
            </tbody>
            <tfoot class="border-t border-default text-sm">
              <tr>
                <td colspan="4" class="px-3 pt-3 text-end text-muted">
                  {{ t('purchaseOrders.subtotal') }}
                </td>
                <td class="px-4 pt-3 text-end tabular-nums">
                  {{ fmt.money(po.subtotal) }}
                </td>
              </tr>
              <tr>
                <td colspan="4" class="px-3 py-1 text-end text-muted">
                  {{ t('purchaseOrders.vat', { pct: fmt.percent(VAT_RATE) }) }}
                </td>
                <td class="px-4 py-1 text-end tabular-nums">
                  {{ fmt.money(po.vat) }}
                </td>
              </tr>
              <tr class="font-semibold text-highlighted">
                <td colspan="4" class="px-3 pb-3 text-end">
                  {{ t('purchaseOrders.total') }}
                </td>
                <td class="px-4 pb-3 text-end tabular-nums">
                  {{ fmt.money(po.total) }}
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      </section>

      <!-- Goods receipts -->
      <section v-if="receipts.length" class="space-y-2">
        <h2 class="font-semibold text-highlighted">
          {{ t('purchaseOrders.receipts') }}
        </h2>
        <ul class="space-y-3">
          <li v-for="g in receipts" :key="g.id" class="rounded-lg border border-default p-4">
            <div class="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
              <UIcon name="i-lucide-package-check" class="size-5 text-success" />
              <span class="ltr-nums font-semibold text-highlighted">{{ g.number }}</span>
              <span class="text-muted">{{ fmt.dateTime(g.receivedAt) }} · {{ ln(lookups.user(g.receivedBy)) }}</span>
            </div>
            <p v-if="g.note" class="mt-1 text-sm text-toned">
              {{ g.note }}
            </p>
            <ul class="mt-2 space-y-1 text-sm">
              <li v-for="l in g.lines" :key="l.poLineId" class="flex flex-wrap items-center gap-x-2">
                <span class="text-toned">{{ ln(lookups.item(l.itemId)) }}</span>
                <span class="font-medium tabular-nums text-highlighted">× {{ fmt.number(l.quantity) }}</span>
                <UBadge v-if="l.lotNumber" color="neutral" variant="outline" size="sm" icon="i-lucide-layers">
                  <bdi class="ltr-nums">{{ l.lotNumber }}</bdi>
                  <template v-if="l.expiryDate">
                    · <bdi>{{ fmt.day(l.expiryDate, 'short') }}</bdi>
                  </template>
                </UBadge>
              </li>
            </ul>
          </li>
        </ul>
      </section>

      <!-- Storekeeper actions -->
      <div v-if="manage && (canEdit || canSubmit || canSend || canCancel)" class="flex flex-wrap gap-2 border-t border-default pt-4">
        <UButton v-if="canCancel" color="error" variant="soft" icon="i-lucide-ban" :label="t('purchaseOrders.cancel')" :loading="busy === 'cancel'" :disabled="!!busy" @click="cancel" />
        <div class="ms-auto flex flex-wrap gap-2">
          <UButton v-if="canEdit" :to="`/purchase-orders/${id}/edit`" color="neutral" variant="outline" icon="i-lucide-pencil" :label="po.status === 'rejected' ? t('purchaseOrders.editResubmit') : t('common.edit')" />
          <UButton v-if="canSubmit" icon="i-lucide-send" :label="po.requiresApproval ? t('purchaseOrders.submitForApproval') : t('purchaseOrders.submit')" :loading="busy === 'submit'" :disabled="!!busy" @click="submit" />
          <UButton v-if="canSend" color="neutral" variant="outline" icon="i-lucide-mail-check" :label="t('purchaseOrders.markSent')" :loading="busy === 'send'" :disabled="!!busy" @click="markSent" />
        </div>
      </div>
    </div>
  </AppPage>
</template>
