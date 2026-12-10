<script setup lang="ts">
import { VAT_RATE } from '~/utils/constants'

/** Printable purchase order, to print or save as PDF and send to the supplier. */
definePageMeta({ layout: 'print', roles: ['owner', 'storekeeper'] })

// Fixed pair (not i18n): locale files load on demand, and the order shows both languages.
const TITLE = { ar: 'أمر شراء', en: 'Purchase order' } as const

const route = useRoute()
const id = String(route.params.id)
const { t, locale } = useI18n()
const { ln } = useLocalized()
const fmt = useFormat()
const lookups = useLookups()

const { data: po, status, error } = useAsyncData(`po-print:${id}`, () => purchasingService.getPurchaseOrderById(id))
const { data: supplier } = useAsyncData(
  `po-print:${id}:supplier`,
  () => (po.value ? suppliersService.getSupplierById(po.value.supplierId) : Promise.resolve(null)),
  { watch: [po] },
)

const lang = computed(() => (locale.value === 'ar' ? 'ar' : 'en'))
const preparedBy = computed(() => lookups.user(po.value?.createdBy))
const approvedBy = computed(() => lookups.user(po.value?.approvedBy))

/** Orders that may not go to a supplier get a diagonal stamp. */
const watermark = computed(() => {
  const s = po.value?.status
  if (s === 'draft' || s === 'pending_approval') return t('print.notApproved')
  if (s === 'rejected' || s === 'cancelled') return t(`status.po.${s}`)
  return undefined
})
const ready = computed(() => !!po.value && !!supplier.value && !lookups.pending.value)
</script>

<template>
  <PrintDocument
    :title="TITLE[lang]"
    :alt-title="TITLE[lang === 'ar' ? 'en' : 'ar']"
    :number="po?.number"
    :date="po ? fmt.date(po.approvedAt ?? po.createdAt) : undefined"
    :back="`/purchase-orders/${id}`"
    :watermark="watermark"
    :ready="ready"
  >
    <template #state>
      <div v-if="error" class="mx-auto max-w-[210mm] p-6">
        <UEmpty icon="i-lucide-file-x" :title="t('errors.notFound')" variant="naked" />
      </div>
      <div v-else-if="!ready || status === 'pending'" class="mx-auto max-w-[210mm] space-y-3 p-6">
        <USkeleton class="h-28 w-full" />
        <USkeleton class="h-64 w-full" />
      </div>
    </template>

    <template v-if="po && supplier">
      <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <section class="rounded-md border border-gray-200 p-4">
          <h2 class="text-[11px] font-semibold uppercase tracking-wide text-gray-500">
            {{ t('print.supplier') }}
          </h2>
          <p class="mt-1 font-semibold">
            {{ ln(supplier) }}
          </p>
          <p class="text-xs text-gray-500">
            {{ lang === 'ar' ? supplier.nameEn : supplier.nameAr }}
          </p>
          <dl class="mt-2 space-y-0.5 text-xs">
            <div v-if="supplier.contactPerson" class="flex gap-2">
              <dt class="w-24 shrink-0 text-gray-500">
                {{ t('print.contact') }}
              </dt>
              <dd>{{ supplier.contactPerson }}</dd>
            </div>
            <div v-if="supplier.phone" class="flex gap-2">
              <dt class="w-24 shrink-0 text-gray-500">
                {{ t('print.phone') }}
              </dt>
              <dd><bdi class="ltr-nums">{{ supplier.phone }}</bdi></dd>
            </div>
            <div v-if="supplier.email" class="flex gap-2">
              <dt class="w-24 shrink-0 text-gray-500">
                {{ t('print.email') }}
              </dt>
              <dd><bdi>{{ supplier.email }}</bdi></dd>
            </div>
            <div v-if="supplier.city" class="flex gap-2">
              <dt class="w-24 shrink-0 text-gray-500">
                {{ t('suppliers.city') }}
              </dt>
              <dd>{{ t(`cities.${supplier.city}`) }}</dd>
            </div>
            <div v-if="supplier.vatNumber" class="flex gap-2">
              <dt class="w-24 shrink-0 text-gray-500">
                {{ t('print.vatNo') }}
              </dt>
              <dd><bdi class="ltr-nums">{{ supplier.vatNumber }}</bdi></dd>
            </div>
          </dl>
        </section>

        <section class="rounded-md border border-gray-200 p-4">
          <h2 class="text-[11px] font-semibold uppercase tracking-wide text-gray-500">
            {{ t('print.orderDetails') }}
          </h2>
          <dl class="mt-2 space-y-0.5 text-xs">
            <div class="flex gap-2">
              <dt class="w-28 shrink-0 text-gray-500">
                {{ t('print.orderDate') }}
              </dt>
              <dd>{{ fmt.date(po.createdAt) }}</dd>
            </div>
            <div class="flex gap-2">
              <dt class="w-28 shrink-0 text-gray-500">
                {{ t('print.expected') }}
              </dt>
              <dd>{{ po.expectedDate ? fmt.day(po.expectedDate) : '—' }}</dd>
            </div>
            <div class="flex gap-2">
              <dt class="w-28 shrink-0 text-gray-500">
                {{ t('print.status') }}
              </dt>
              <dd>{{ t(`status.po.${po.status}`) }}</dd>
            </div>
            <div class="flex gap-2">
              <dt class="w-28 shrink-0 text-gray-500">
                {{ t('print.preparedBy') }}
              </dt>
              <dd>{{ ln(preparedBy) }}</dd>
            </div>
            <div v-if="po.approvedBy" class="flex gap-2">
              <dt class="w-28 shrink-0 text-gray-500">
                {{ t('print.approvedBy') }}
              </dt>
              <dd>{{ ln(approvedBy) }}<template v-if="po.approvedAt"> · {{ fmt.date(po.approvedAt) }}</template></dd>
            </div>
          </dl>
        </section>
      </div>

      <!-- Phones scroll the table sideways; on paper the A4 width fits it. -->
      <div class="-mx-2 overflow-x-auto print:mx-0 print:overflow-visible">
        <table class="w-full min-w-[30rem] border-collapse">
          <thead>
            <tr class="border-y border-gray-300 bg-gray-50 text-[11px] text-gray-600">
              <th class="w-8 px-2 py-2 text-start font-semibold">
                #
              </th>
              <th class="px-2 py-2 text-start font-semibold">
                {{ t('print.item') }}
              </th>
              <th class="px-2 py-2 text-end font-semibold">
                {{ t('print.qty') }}
              </th>
              <th class="px-2 py-2 text-end font-semibold">
                {{ t('print.unitPrice') }}
              </th>
              <th class="px-2 py-2 text-end font-semibold">
                {{ t('print.lineTotal') }}
              </th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="(l, i) in po.lines" :key="l.id" class="border-b border-gray-200 align-top">
              <td class="px-2 py-2 tabular-nums text-gray-500">
                {{ fmt.number(i + 1) }}
              </td>
              <td class="px-2 py-2">
                <p class="font-medium">
                  {{ ln(lookups.item(l.itemId)) }}
                </p>
                <p class="text-[11px] text-gray-500">
                  <bdi class="ltr-nums">{{ lookups.item(l.itemId)?.sku }}</bdi>
                  <template v-if="lookups.item(l.itemId)?.barcode">
                    · <bdi class="ltr-nums">{{ lookups.item(l.itemId)?.barcode }}</bdi>
                  </template>
                </p>
              </td>
              <td class="whitespace-nowrap px-2 py-2 text-end">
                <b class="tabular-nums">{{ fmt.number(l.quantity) }}</b>
                <span class="ms-1 text-xs text-gray-500">{{ t(`units.${lookups.item(l.itemId)?.unit ?? 'piece'}`) }}</span>
              </td>
              <td class="whitespace-nowrap px-2 py-2 text-end tabular-nums">
                {{ fmt.money(l.unitCost) }}
              </td>
              <td class="whitespace-nowrap px-2 py-2 text-end font-medium tabular-nums">
                {{ fmt.money(l.quantity * l.unitCost) }}
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <div class="flex flex-wrap items-start justify-between gap-4">
        <p class="text-xs text-gray-500">
          {{ t('print.currency') }}
        </p>
        <dl class="w-full max-w-72 space-y-1 text-sm">
          <div class="flex justify-between gap-4">
            <dt class="text-gray-600">
              {{ t('print.subtotal') }}
            </dt>
            <dd class="tabular-nums">
              {{ fmt.money(po.subtotal) }}
            </dd>
          </div>
          <div class="flex justify-between gap-4">
            <dt class="text-gray-600">
              {{ t('print.vat', { rate: fmt.percent(VAT_RATE) }) }}
            </dt>
            <dd class="tabular-nums">
              {{ fmt.money(po.vat) }}
            </dd>
          </div>
          <div class="flex justify-between gap-4 border-t-2 border-navy-900 pt-1.5 text-base font-bold text-navy-900">
            <dt>{{ t('print.total') }}</dt>
            <dd class="tabular-nums">
              {{ fmt.money(po.total) }}
            </dd>
          </div>
        </dl>
      </div>

      <div v-if="po.notes" class="rounded-md border border-gray-200 p-3">
        <p class="text-[11px] text-gray-500">
          {{ t('print.note') }}
        </p>
        <p class="whitespace-pre-line">
          {{ po.notes }}
        </p>
      </div>

      <div class="grid grid-cols-1 gap-6 pt-6 sm:grid-cols-3 print:grid-cols-3">
        <PrintSignature :label="t('print.preparedBy')" :name="ln(preparedBy)" />
        <PrintSignature :label="t('print.approvedBy')" :name="po.approvedBy ? ln(approvedBy) : ''" />
        <PrintSignature :label="t('print.supplierAck')" />
      </div>
    </template>
  </PrintDocument>
</template>
