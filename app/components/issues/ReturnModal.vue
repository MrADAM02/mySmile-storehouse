<script setup lang="ts">
import type { Id, Item } from '~/types'

/** Records unused stock coming back from a dentist. Closes with `true` once saved. */
const props = defineProps<{
  dentistId: Id
  item: Pick<Item, 'id' | 'nameAr' | 'nameEn' | 'unit' | 'trackBatch'>
  /** Lots the stock was issued from, with how much can still come back to each. */
  lots: { batchId: Id | null, lotNumber: string | null, max: number }[]
  issueRequestId?: Id
}>()
const emit = defineEmits<{ close: [saved: boolean] }>()

const { t } = useI18n()
const { ln } = useLocalized()
const fmt = useFormat()
const notify = useNotify()

const lotItems = computed(() => props.lots.map(l => ({
  label: `${l.lotNumber ?? '—'} · ${t('returns.upTo', { n: fmt.number(l.max) })}`,
  value: l.batchId ?? 'none',
})))
const batchKey = ref<string>(lotItems.value[0]?.value ?? 'none')
const lot = computed(() => props.lots.find(l => (l.batchId ?? 'none') === batchKey.value))
const max = computed(() => lot.value?.max ?? 0)
const qty = ref(Math.min(1, max.value))
const note = ref('')
const saving = ref(false)
watch(max, (m) => { qty.value = Math.min(qty.value, m) })

async function save() {
  if (!qty.value || qty.value <= 0) return
  saving.value = true
  try {
    await issuesService.recordReturn({
      dentistId: props.dentistId,
      itemId: props.item.id,
      batchId: lot.value?.batchId ?? null,
      quantity: qty.value,
      note: note.value,
      issueRequestId: props.issueRequestId,
    })
    notify.success(t('returns.saved', { n: fmt.number(qty.value), item: ln(props.item) }))
    emit('close', true)
  }
  catch (e) {
    notify.error(e)
  }
  finally {
    saving.value = false
  }
}
</script>

<template>
  <UModal
    :title="t('returns.title')"
    :description="ln(props.item)"
    :ui="{ footer: 'justify-end' }"
    @update:open="(open: boolean) => !open && emit('close', false)"
  >
    <template #body>
      <div class="space-y-4">
        <UFormField v-if="props.item.trackBatch" :label="t('items.lot')" required>
          <USelect v-model="batchKey" :items="lotItems" value-key="value" class="w-full" :ui="{ base: 'ltr-nums' }" />
        </UFormField>
        <UFormField :label="t('returns.quantity')" :hint="t('returns.upTo', { n: fmt.number(max) })" required>
          <div class="flex items-center gap-2">
            <UInputNumber v-model="qty" :min="1" :max="max" class="w-40" />
            <span class="text-sm text-muted">{{ t(`units.${props.item.unit}`) }}</span>
          </div>
        </UFormField>
        <UFormField :label="t('common.note')">
          <UTextarea v-model="note" :rows="2" autoresize class="w-full" :placeholder="t('returns.notePlaceholder')" />
        </UFormField>
      </div>
    </template>
    <template #footer>
      <UButton color="neutral" variant="ghost" :label="t('common.cancel')" @click="emit('close', false)" />
      <UButton icon="i-lucide-undo-2" :label="t('returns.save')" :loading="saving" :disabled="!qty || qty <= 0 || max <= 0" @click="save" />
    </template>
  </UModal>
</template>
