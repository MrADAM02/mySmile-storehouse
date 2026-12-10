<script setup lang="ts">
import type { EquipmentUnit, EquipmentUnitInput, Id } from '~/types'
import { isApiError } from '~/services/_client'

/**
 * Add a unit to an equipment model, or edit one. Closes with
 * `{ action: 'saved', unit }`, `{ action: 'deleted' }`, or null when cancelled.
 */
const props = defineProps<{ itemId: Id, unit?: EquipmentUnit }>()
const emit = defineEmits<{ close: [result: { action: 'saved', unit: EquipmentUnit } | { action: 'deleted' } | null] }>()

const { t } = useI18n()
const { ln } = useLocalized()
const notify = useNotify()
const confirm = useConfirm()
const lookups = useLookups()

const editing = computed(() => !!props.unit)
const item = computed(() => lookups.item(props.itemId))

const form = reactive<EquipmentUnitInput>({
  itemId: props.itemId,
  assetTag: props.unit?.assetTag ?? '',
  serialNumber: props.unit?.serialNumber ?? '',
  notes: props.unit?.notes ?? '',
})

onMounted(async () => {
  if (editing.value) return
  try {
    const tag = await equipmentService.getNextAssetTag(props.itemId)
    if (!form.assetTag) form.assetTag = tag
  }
  catch { /* a suggestion only */ }
})

const fieldError = ref<{ field: string, code: string } | null>(null)
const errorFor = (field: keyof EquipmentUnitInput) => (fieldError.value?.field === field ? t(fieldError.value.code) : undefined)
watch(form, () => { fieldError.value = null })

const saving = ref(false)
async function save() {
  saving.value = true
  try {
    const saved = props.unit
      ? await equipmentService.updateUnit(props.unit.id, { assetTag: form.assetTag, serialNumber: form.serialNumber, notes: form.notes })
      : await equipmentService.createUnit({ ...form })
    notify.success(t(props.unit ? 'equipment.unitUpdated' : 'equipment.unitCreated', { tag: saved.assetTag }))
    emit('close', { action: 'saved', unit: saved })
  }
  catch (e) {
    const field = isApiError(e) ? e.details?.field : undefined
    if (isApiError(e) && typeof field === 'string') fieldError.value = { field, code: e.code }
    else notify.error(e)
  }
  finally {
    saving.value = false
  }
}

const deleting = ref(false)
async function remove() {
  if (!props.unit) return
  const ok = await confirm({
    title: t('equipment.unitDeleteTitle', { tag: props.unit.assetTag }),
    description: t('equipment.unitDeleteDesc'),
    confirmLabel: t('common.delete'),
    color: 'error',
    icon: 'i-lucide-trash-2',
  })
  if (!ok) return
  deleting.value = true
  try {
    await equipmentService.deleteUnit(props.unit.id)
    notify.success(t('equipment.unitDeleted', { tag: props.unit.assetTag }))
    emit('close', { action: 'deleted' })
  }
  catch (e) {
    notify.error(e)
  }
  finally {
    deleting.value = false
  }
}
</script>

<template>
  <UModal
    :title="editing ? t('equipment.unitEditTitle') : t('equipment.unitNewTitle')"
    :description="item ? ln(item) : undefined"
    :ui="{ footer: 'justify-end' }"
    @update:open="(open: boolean) => !open && emit('close', null)"
  >
    <template #body>
      <form id="unit-form" class="grid grid-cols-1 gap-4 sm:grid-cols-2" @submit.prevent="save">
        <UFormField :label="t('equipment.assetTag')" required :hint="editing ? undefined : t('equipment.assetTagHint')" :error="errorFor('assetTag')">
          <UInput v-model="form.assetTag" dir="ltr" icon="i-lucide-tag" class="ltr-nums w-full uppercase" maxlength="24" />
        </UFormField>
        <UFormField :label="t('equipment.serialNumber')" required :error="errorFor('serialNumber')">
          <UInput v-model="form.serialNumber" dir="ltr" class="ltr-nums w-full" maxlength="40" autofocus />
        </UFormField>
        <UFormField :label="t('equipment.notes')" class="sm:col-span-2">
          <UTextarea v-model="form.notes" :rows="2" autoresize class="w-full" />
        </UFormField>
      </form>
    </template>
    <template #footer>
      <UButton
        v-if="editing"
        color="error"
        variant="ghost"
        icon="i-lucide-trash-2"
        :label="t('common.delete')"
        :loading="deleting"
        class="me-auto"
        @click="remove"
      />
      <UButton color="neutral" variant="ghost" :label="t('common.cancel')" @click="emit('close', null)" />
      <UButton type="submit" form="unit-form" icon="i-lucide-check" :label="t('common.save')" :loading="saving" />
    </template>
  </UModal>
</template>
