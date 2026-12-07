<script setup lang="ts">
import type { Supplier, SupplierInput } from '~/types'
import { isApiError } from '~/services/_client'

/** Create or edit a supplier. Closes with the saved supplier, or null when cancelled. */
const props = defineProps<{ supplier?: Supplier }>()
const emit = defineEmits<{ close: [saved: Supplier | null] }>()

const { t } = useI18n()
const { ln } = useLocalized()
const notify = useNotify()

const form = reactive<SupplierInput>({
  nameAr: props.supplier?.nameAr ?? '',
  nameEn: props.supplier?.nameEn ?? '',
  contactPerson: props.supplier?.contactPerson ?? '',
  phone: props.supplier?.phone ?? '',
  email: props.supplier?.email ?? '',
  vatNumber: props.supplier?.vatNumber ?? '',
  city: props.supplier?.city ?? '',
  notes: props.supplier?.notes ?? '',
})
const CITIES = ['Riyadh', 'Jeddah', 'Dammam', 'Makkah', 'Madinah', 'Khobar']
const cityItems = computed(() => CITIES.map(c => ({ label: t(`cities.${c}`), value: c })))

// Field errors come from the API (`details.field`), so client and server rules never drift apart.
const fieldError = ref<{ field: string, code: string } | null>(null)
const errorFor = (field: keyof SupplierInput) => (fieldError.value?.field === field ? t(fieldError.value.code) : undefined)
watch(form, () => { fieldError.value = null })

const saving = ref(false)
async function save() {
  saving.value = true
  try {
    const saved = props.supplier
      ? await suppliersService.updateSupplier(props.supplier.id, { ...form })
      : await suppliersService.createSupplier({ ...form })
    notify.success(t(props.supplier ? 'suppliers.updated' : 'suppliers.created', { name: ln(saved) }))
    emit('close', saved)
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
</script>

<template>
  <UModal
    :title="props.supplier ? t('suppliers.editTitle') : t('suppliers.newTitle')"
    :ui="{ footer: 'justify-end', content: 'sm:max-w-2xl' }"
    @update:open="(open: boolean) => !open && emit('close', null)"
  >
    <template #body>
      <form id="supplier-form" class="grid grid-cols-1 gap-4 sm:grid-cols-2" @submit.prevent="save">
        <UFormField :label="t('suppliers.nameAr')" required :error="errorFor('nameAr')">
          <UInput v-model="form.nameAr" dir="rtl" lang="ar" class="w-full" autofocus />
        </UFormField>
        <UFormField :label="t('suppliers.nameEn')" required :error="errorFor('nameEn')">
          <UInput v-model="form.nameEn" dir="ltr" lang="en" class="w-full" />
        </UFormField>
        <UFormField :label="t('suppliers.contactPerson')">
          <UInput v-model="form.contactPerson" icon="i-lucide-user-round" class="w-full" />
        </UFormField>
        <UFormField :label="t('suppliers.city')">
          <USelect v-model="form.city" :items="cityItems" value-key="value" class="w-full" :placeholder="t('suppliers.cityPlaceholder')" />
        </UFormField>
        <UFormField :label="t('suppliers.phone')">
          <UInput v-model="form.phone" type="tel" dir="ltr" icon="i-lucide-phone" placeholder="+966 11 000 0000" class="w-full" />
        </UFormField>
        <UFormField :label="t('suppliers.email')" :error="errorFor('email')">
          <UInput v-model="form.email" type="email" dir="ltr" icon="i-lucide-mail" placeholder="orders@example.sa" class="w-full" />
        </UFormField>
        <UFormField :label="t('suppliers.vatNumber')" :hint="t('suppliers.vatHint')" :error="errorFor('vatNumber')" class="sm:col-span-2">
          <UInput v-model="form.vatNumber" dir="ltr" inputmode="numeric" maxlength="15" placeholder="3XXXXXXXXXXXXX3" class="ltr-nums w-full" />
        </UFormField>
        <UFormField :label="t('common.note')" class="sm:col-span-2">
          <UTextarea v-model="form.notes" :rows="2" autoresize class="w-full" :placeholder="t('suppliers.notesPlaceholder')" />
        </UFormField>
      </form>
    </template>
    <template #footer>
      <UButton color="neutral" variant="ghost" :label="t('common.cancel')" @click="emit('close', null)" />
      <UButton type="submit" form="supplier-form" icon="i-lucide-check" :label="t('common.save')" :loading="saving" />
    </template>
  </UModal>
</template>
