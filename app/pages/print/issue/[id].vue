<script setup lang="ts">
/** Printable material issue slip for one hand-over (an issued request or a direct issue). */
definePageMeta({ layout: 'print', roles: ['owner', 'storekeeper', 'dentist'] })

// Fixed pair (not i18n): locale files load on demand, and the slip shows both languages.
const TITLE = { ar: 'إذن صرف مواد', en: 'Material issue slip' } as const

const route = useRoute()
const id = String(route.params.id)
const { t, locale } = useI18n()
const { ln } = useLocalized()
const fmt = useFormat()
const lookups = useLookups()

const { data: slip, status, error } = useAsyncData(`slip:${id}`, () => issuesService.getIssueSlip(id))

const lang = computed(() => (locale.value === 'ar' ? 'ar' : 'en'))
const dentist = computed(() => lookups.user(slip.value?.dentistId))
const issuer = computed(() => lookups.user(slip.value?.issuedBy))
const totalUnits = computed(() => slip.value?.lines.reduce((s, l) => s + l.quantity, 0) ?? 0)
const itemCount = computed(() => new Set(slip.value?.lines.map(l => l.itemId)).size)
const back = computed(() => {
  if (slip.value?.kind !== 'request') return '/issue'
  return useSessionStore().role === 'dentist' ? `/my/requests/${id}` : `/requests/${id}`
})
</script>

<template>
  <PrintDocument
    :title="TITLE[lang]"
    :alt-title="TITLE[lang === 'ar' ? 'en' : 'ar']"
    :number="slip?.number"
    :date="slip ? fmt.dateTime(slip.issuedAt) : undefined"
    :back="back"
    :ready="!!slip && !lookups.pending.value"
  >
    <template #state>
      <div v-if="error" class="mx-auto max-w-[210mm] p-6">
        <UEmpty icon="i-lucide-file-x" :title="t('print.notFoundSlip')" variant="naked" />
      </div>
      <div v-else-if="status === 'pending' || lookups.pending.value" class="mx-auto max-w-[210mm] space-y-3 p-6">
        <USkeleton class="h-24 w-full" />
        <USkeleton class="h-64 w-full" />
      </div>
    </template>

    <template v-if="slip">
      <dl class="grid grid-cols-2 gap-x-6 gap-y-3 rounded-md bg-gray-50 p-4 sm:grid-cols-4">
        <div>
          <dt class="text-[11px] text-gray-500">
            {{ t('print.dentist') }}
          </dt>
          <dd class="font-semibold">
            {{ ln(dentist) }}
          </dd>
          <dd v-if="dentist?.specialty" class="text-xs text-gray-500">
            {{ t(`specialty.${dentist.specialty}`) }}
          </dd>
        </div>
        <div>
          <dt class="text-[11px] text-gray-500">
            {{ t('print.issuedBy') }}
          </dt>
          <dd class="font-semibold">
            {{ ln(issuer) }}
          </dd>
        </div>
        <div>
          <dt class="text-[11px] text-gray-500">
            {{ t('print.type') }}
          </dt>
          <dd>{{ slip.kind === 'request' ? t('print.kindRequest') : t('print.kindDirect') }}</dd>
        </div>
        <div v-if="slip.requestedAt">
          <dt class="text-[11px] text-gray-500">
            {{ t('print.requestedAt') }}
          </dt>
          <dd>{{ fmt.dateTime(slip.requestedAt) }}</dd>
        </div>
      </dl>

      <!-- Phones scroll the table sideways; on paper the A4 width fits it. -->
      <div class="-mx-2 overflow-x-auto print:mx-0 print:overflow-visible">
        <table class="w-full min-w-[30rem] border-collapse text-start">
          <thead>
            <tr class="border-y border-gray-300 bg-gray-50 text-[11px] text-gray-600">
              <th class="w-8 px-2 py-2 text-start font-semibold">
                #
              </th>
              <th class="px-2 py-2 text-start font-semibold">
                {{ t('print.item') }}
              </th>
              <th class="px-2 py-2 text-start font-semibold">
                {{ t('print.lot') }}
              </th>
              <th class="px-2 py-2 text-start font-semibold">
                {{ t('print.expiry') }}
              </th>
              <th class="px-2 py-2 text-end font-semibold">
                {{ t('print.qty') }}
              </th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="(l, i) in slip.lines" :key="`${l.itemId}-${l.batchId}`" class="border-b border-gray-200 align-top">
              <td class="px-2 py-2 tabular-nums text-gray-500">
                {{ fmt.number(i + 1) }}
              </td>
              <td class="px-2 py-2">
                <p class="font-medium">
                  {{ ln(lookups.item(l.itemId)) }}
                </p>
                <p class="ltr-nums text-[11px] text-gray-500">
                  {{ lookups.item(l.itemId)?.sku }}
                </p>
              </td>
              <td class="px-2 py-2">
                <bdi class="ltr-nums">{{ l.lotNumber ?? '—' }}</bdi>
              </td>
              <td class="whitespace-nowrap px-2 py-2">
                {{ l.expiryDate ? fmt.day(l.expiryDate, 'short') : '—' }}
              </td>
              <td class="whitespace-nowrap px-2 py-2 text-end">
                <b class="tabular-nums">{{ fmt.number(l.quantity) }}</b>
                <span class="ms-1 text-xs text-gray-500">{{ t(`units.${lookups.item(l.itemId)?.unit ?? 'piece'}`) }}</span>
              </td>
            </tr>
          </tbody>
          <tfoot>
            <tr class="text-sm">
              <td colspan="5" class="px-2 pt-2 text-end font-semibold">
                {{ t('print.totals', { lines: fmt.number(itemCount), units: fmt.number(totalUnits) }) }}
              </td>
            </tr>
          </tfoot>
        </table>
      </div>

      <div v-if="slip.note" class="rounded-md border border-gray-200 p-3">
        <p class="text-[11px] text-gray-500">
          {{ t('print.note') }}
        </p>
        <p>{{ slip.note }}</p>
      </div>

      <div class="grid grid-cols-2 gap-10 pt-6">
        <PrintSignature :label="t('print.receivedBy')" :name="ln(dentist)" />
        <PrintSignature :label="t('print.issuedBy')" :name="ln(issuer)" />
      </div>
    </template>
  </PrintDocument>
</template>
