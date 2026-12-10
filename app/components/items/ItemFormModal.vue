<script setup lang="ts">
import type { ImageChange, Item, ItemInput, ItemType } from '~/types'
import { isApiError } from '~/services/_client'
import { UNITS } from '~/services/items.service'


/**
 * Create or edit a catalogue item, including its photo. Closes with
 * `{ action: 'saved', item }`, `{ action: 'deleted' }`, or null when cancelled.
 */
const props = defineProps<{ item?: Item, categoryId?: string }>()
const emit = defineEmits<{ close: [result: { action: 'saved', item: Item } | { action: 'deleted' } | null] }>()

const { t } = useI18n()
const { ln } = useLocalized()
const notify = useNotify()
const confirm = useConfirm()
const lookups = useLookups()

const editing = computed(() => !!props.item)

const form = reactive<ItemInput>({
  nameAr: props.item?.nameAr ?? '',
  nameEn: props.item?.nameEn ?? '',
  sku: props.item?.sku ?? '',
  barcode: props.item?.barcode ?? '',
  categoryId: props.item?.categoryId ?? props.categoryId ?? '',
  type: props.item?.type ?? 'consumable',
  unit: props.item?.unit ?? 'box',
  minStock: props.item?.minStock ?? 0,
  unitCost: props.item?.unitCost ?? 0,
  trackBatch: props.item?.trackBatch ?? false,
})
const image = ref<ImageChange>({ kind: 'keep' })

const categoryItems = computed(() => lookups.categories.value.map(c => ({ label: ln(c), value: c.id, icon: c.icon })))
const typeItems = computed(() => (['consumable', 'equipment'] as ItemType[]).map(v => ({ label: t(`itemType.${v}`), value: v })))
const unitItems = computed(() => UNITS.map(u => ({ label: t(`units.${u}`), value: u })))

// New items: suggest the next SKU in the category's series until the user types their own.
let suggestedSku = ''
watch(() => form.categoryId, async (categoryId) => {
  if (editing.value || !categoryId || (form.sku && form.sku !== suggestedSku)) return
  try {
    const sku = await itemsService.getNextSku(categoryId)
    if (form.categoryId === categoryId && (!form.sku || form.sku === suggestedSku)) form.sku = suggestedSku = sku
  }
  catch { /* a suggestion only */ }
}, { immediate: true })

// Equipment is counted in pieces and never lot-tracked.
watch(() => form.type, (type) => {
  if (type === 'equipment') {
    form.unit = 'piece'
    form.trackBatch = false
  }
})

// Field errors come from the API (`details.field`), so client and server rules never drift apart.
const fieldError = ref<{ field: string, code: string } | null>(null)
const errorFor = (field: keyof ItemInput) => (fieldError.value?.field === field ? t(fieldError.value.code) : undefined)
watch(form, () => { fieldError.value = null })

const saving = ref(false)
async function save() {
  saving.value = true
  try {
    let saved = props.item
      ? await itemsService.updateItem(props.item.id, { ...form })
      : await itemsService.createItem({ ...form })
    try {
      if (image.value.kind === 'new') saved = await itemsService.setItemImage(saved.id, image.value.blob)
      else if (image.value.kind === 'remove') saved = await itemsService.removeItemImage(saved.id)
    }
    catch {
      notify.warning(t('items.photoSaveFailed'))
    }
    notify.success(t(props.item ? 'items.updated' : 'items.created', { name: ln(saved) }))
    emit('close', { action: 'saved', item: saved })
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
  if (!props.item) return
  const ok = await confirm({
    title: t('items.deleteTitle', { name: ln(props.item) }),
    description: t('items.deleteDesc'),
    confirmLabel: t('common.delete'),
    color: 'error',
    icon: 'i-lucide-trash-2',
  })
  if (!ok) return
  deleting.value = true
  try {
    await itemsService.deleteItem(props.item.id)
    notify.success(t('items.deleted', { name: ln(props.item) }))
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
    :title="editing ? t('items.editTitle') : t('items.newTitle')"
    :ui="{ footer: 'justify-end', content: 'sm:max-w-2xl' }"
    @update:open="(open: boolean) => !open && emit('close', null)"
  >
    <template #body>
      <form id="item-form" class="grid grid-cols-1 gap-4 sm:grid-cols-2" @submit.prevent="save">
        <UFormField :label="t('items.photo')" class="sm:col-span-2">
          <ItemImageField v-model="image" :category-id="form.categoryId" :image-url="props.item?.imageUrl ?? null" />
        </UFormField>

        <UFormField :label="t('items.nameAr')" required :error="errorFor('nameAr')">
          <UInput v-model="form.nameAr" dir="rtl" lang="ar" class="w-full" />
        </UFormField>
        <UFormField :label="t('items.nameEn')" required :error="errorFor('nameEn')">
          <UInput v-model="form.nameEn" dir="ltr" lang="en" class="w-full" />
        </UFormField>

        <UFormField :label="t('items.category')" required :error="errorFor('categoryId')">
          <USelect v-model="form.categoryId" :items="categoryItems" value-key="value" class="w-full" :placeholder="t('items.chooseCategory')" />
        </UFormField>
        <UFormField :label="t('items.type')" :error="errorFor('type')">
          <USelect v-model="form.type" :items="typeItems" value-key="value" class="w-full" />
        </UFormField>

        <UFormField :label="t('items.sku')" required :help="editing ? undefined : t('items.skuHint')" :error="errorFor('sku')">
          <UInput v-model="form.sku" dir="ltr" class="ltr-nums w-full uppercase" maxlength="24" autocapitalize="characters" />
        </UFormField>
        <UFormField :label="t('items.barcode')" :hint="t('items.barcodeHint')" :error="errorFor('barcode')">
          <UInput v-model="form.barcode" dir="ltr" inputmode="numeric" maxlength="14" icon="i-lucide-barcode" class="ltr-nums w-full" />
        </UFormField>

        <UFormField :label="t('items.unit')" :error="errorFor('unit')">
          <USelect v-model="form.unit" :items="unitItems" value-key="value" class="w-full" :disabled="form.type === 'equipment'" />
        </UFormField>
        <UFormField :label="t('items.minStock')" :help="t('items.minStockHint')" :error="errorFor('minStock')">
          <UInputNumber v-model="form.minStock" :min="0" :max="100000" :step="1" class="w-full" />
        </UFormField>

        <UFormField :label="`${t('items.unitCost')} (${t('common.sar')})`" :error="errorFor('unitCost')">
          <UInputNumber v-model="form.unitCost" :min="0" :max="1000000" :step="0.5" :format-options="{ minimumFractionDigits: 2, maximumFractionDigits: 2 }" class="w-full" />
        </UFormField>

        <div class="sm:col-span-2">
          <UFormField v-if="form.type === 'consumable'" :error="errorFor('trackBatch')">
            <USwitch v-model="form.trackBatch" :label="t('items.trackBatch')" :description="t('items.trackBatchHint')" />
          </UFormField>
          <UAlert v-else color="neutral" variant="subtle" icon="i-lucide-info" :description="t('items.equipmentHint')" />
        </div>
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
      <UButton type="submit" form="item-form" icon="i-lucide-check" :label="t('common.save')" :loading="saving" />
    </template>
  </UModal>
</template>
