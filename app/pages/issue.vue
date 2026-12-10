<script setup lang="ts">
import type { Id, ItemListDto } from '~/types'

definePageMeta({ roles: ['storekeeper'] })

const { t } = useI18n()
const { ln } = useLocalized()
const fmt = useFormat()
const route = useRoute()
const notify = useNotify()
const lookups = useLookups()

const { data: items, status: itemsStatus, refresh: refreshItems } = useAsyncData(
  'issue:items',
  () => itemsService.getItems({ type: 'consumable' }),
  { default: () => [] as ItemListDto[] },
)

const dentistId = ref<Id | undefined>(route.query.dentist ? String(route.query.dentist) : undefined)
const note = ref('')
const lines = ref<IssueLineState[]>([])
const picking = ref<Id | undefined>()
// Re-mount the picker after each add: resetting the model to undefined would leave Reka uncontrolled.
const pickerKey = ref(0)
const adding = ref(false)
const submitting = ref(false)
const attempted = ref(false)
let seq = 0

async function addItem(itemId: Id | undefined) {
  if (!itemId || lines.value.some(l => l.item.id === itemId)) return
  const item = items.value.find(i => i.id === itemId) ?? await itemsService.getItemById(itemId)
  adding.value = true
  try {
    const batches = item.trackBatch ? await itemsService.getBatches(itemId) : []
    lines.value.push(createIssueLine({ key: `line-${++seq}`, item, batches, qty: 1 }))
  }
  catch (e) {
    notify.error(e)
  }
  finally {
    adding.value = false
  }
}

// The picker is an "add" action: pick → add a line → clear.
watch(picking, async (v) => {
  if (!v) return
  await addItem(v)
  picking.value = undefined
  pickerKey.value++
})

// Deep link from item details: /issue?item=…
if (route.query.item) addItem(String(route.query.item))

const usedIds = computed(() => lines.value.map(l => l.item.id))
const totalQty = computed(() => lines.value.reduce((s, l) => s + allocatedQty(l), 0))
const totalValue = computed(() => lines.value.reduce((sum, l) => sum + l.allocations.reduce((s, a) => {
  const cost = a.batchId ? l.batches.find(b => b.id === a.batchId)?.costPerUnit : undefined
  return s + a.quantity * (cost ?? l.item.unitCost)
}, 0), 0))
const hasErrors = computed(() => lines.value.some(l => issueLineError(l) !== null))
const canSubmit = computed(() => !!dentistId.value && totalQty.value > 0 && !hasErrors.value && !submitting.value)

function removeLine(key: string) {
  lines.value = lines.value.filter(l => l.key !== key)
}

async function submit() {
  attempted.value = true
  if (!canSubmit.value || !dentistId.value) return
  submitting.value = true
  try {
    const movements = await issuesService.directIssue({
      dentistId: dentistId.value,
      note: note.value,
      lines: lines.value
        .map(l => ({ itemId: l.item.id, allocations: l.allocations.filter(a => a.quantity > 0) }))
        .filter(l => l.allocations.length > 0),
    })
    const slipId = movements[0]?.referenceId
    notify.success(
      t('directIssue.done', { n: fmt.number(totalQty.value), name: ln(lookups.user(dentistId.value)) }),
      undefined,
      slipId ? [{ label: t('print.printSlip'), icon: 'i-lucide-printer', color: 'neutral', variant: 'outline', to: `/print/issue/${slipId}` }] : undefined,
    )
    lines.value = []
    note.value = ''
    attempted.value = false
    await refreshItems()
  }
  catch (e) {
    notify.error(e)
  }
  finally {
    submitting.value = false
  }
}
</script>

<template>
  <AppPage :title="t('nav.directIssue')">
    <div class="mx-auto max-w-3xl space-y-6">
      <p class="text-sm text-muted">
        {{ t('directIssue.intro') }}
      </p>

      <UFormField :label="t('directIssue.dentist')" required :error="attempted && !dentistId ? t('directIssue.dentistRequired') : undefined">
        <DentistPicker v-model="dentistId" :dentists="lookups.dentists.value" size="lg" />
      </UFormField>

      <div class="space-y-3">
        <UFormField :label="t('directIssue.addItem')">
          <ItemPicker
            :key="pickerKey"
            v-model="picking"
            :items="items"
            :exclude="usedIds"
            :loading="itemsStatus === 'pending' || adding"
            :placeholder="t('directIssue.addItemPlaceholder')"
            size="lg"
          />
        </UFormField>

        <UEmpty
          v-if="lines.length === 0 && !adding"
          icon="i-lucide-package-plus"
          :title="t('directIssue.noLines')"
          :description="t('directIssue.noLinesDesc')"
          variant="naked"
          class="rounded-lg border border-dashed border-default py-8"
        />
        <IssueLineEditor
          v-for="(l, i) in lines"
          :key="l.key"
          v-model="lines[i]!"
          removable
          @remove="removeLine(l.key)"
        />
        <USkeleton v-if="adding" class="h-28 w-full rounded-lg" />
      </div>

      <UFormField :label="t('common.note')">
        <UTextarea v-model="note" :rows="2" autoresize class="w-full" :placeholder="t('directIssue.notePlaceholder')" />
      </UFormField>

      <div class="sticky bottom-0 z-10 -mx-4 flex flex-wrap items-center gap-3 border-t border-default bg-default/95 px-4 py-3 backdrop-blur sm:mx-0 sm:rounded-lg sm:border">
        <div class="me-auto text-sm">
          <p class="text-muted">
            {{ t('directIssue.summary', { lines: fmt.number(lines.length), n: fmt.number(totalQty) }) }}
          </p>
          <p class="font-semibold tabular-nums text-highlighted">
            {{ fmt.money(totalValue) }}
          </p>
        </div>
        <UButton
          size="lg"
          icon="i-lucide-hand-helping"
          :label="t('directIssue.submit')"
          :loading="submitting"
          :disabled="!canSubmit && attempted"
          @click="submit"
        />
      </div>
    </div>
  </AppPage>
</template>
