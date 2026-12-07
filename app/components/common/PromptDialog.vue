<script setup lang="ts">
import type { UiColor } from '~/utils/constants'

/** Modal asking for a free-text value (e.g. rejection reason). Emits the trimmed text, or null on cancel. */
const props = defineProps<{
  title: string
  description?: string
  label?: string
  placeholder?: string
  confirmLabel?: string
  color?: UiColor
  required?: boolean
  initial?: string
}>()
const emit = defineEmits<{ close: [value: string | null] }>()
const { t } = useI18n()
const value = ref(props.initial ?? '')
const touched = ref(false)
const invalid = computed(() => !!props.required && !value.value.trim())

function submit() {
  touched.value = true
  if (invalid.value) return
  emit('close', value.value.trim())
}
</script>

<template>
  <UModal :title="props.title" :description="props.description" :ui="{ footer: 'justify-end' }" @update:open="(open: boolean) => !open && emit('close', null)">
    <template #body>
      <UFormField :label="props.label" :required="props.required" :error="touched && invalid ? t('errors.reasonRequired') : undefined">
        <UTextarea v-model="value" :placeholder="props.placeholder" :rows="3" autoresize autofocus class="w-full" />
      </UFormField>
    </template>
    <template #footer>
      <UButton color="neutral" variant="ghost" :label="t('common.cancel')" @click="emit('close', null)" />
      <UButton :color="props.color ?? 'primary'" :label="props.confirmLabel ?? t('common.confirm')" @click="submit" />
    </template>
  </UModal>
</template>
