<script setup lang="ts">
import type { UiColor } from '~/utils/constants'

const props = defineProps<{
  title: string
  description?: string
  confirmLabel?: string
  color?: UiColor
  icon?: string
}>()
const emit = defineEmits<{ close: [confirmed: boolean] }>()
const { t } = useI18n()
</script>

<template>
  <UModal :dismissible="true" :close="false" :ui="{ footer: 'justify-end' }" @update:open="(open: boolean) => !open && emit('close', false)">
    <template #body>
      <div class="flex gap-4">
        <div
          v-if="props.icon"
          class="flex size-10 shrink-0 items-center justify-center rounded-full"
          :class="props.color === 'error' ? 'bg-error/10 text-error' : 'bg-primary/10 text-primary'"
        >
          <UIcon :name="props.icon" class="size-5" />
        </div>
        <div class="space-y-1">
          <h3 class="text-base font-semibold text-highlighted">
            {{ props.title }}
          </h3>
          <p v-if="props.description" class="text-sm text-muted">
            {{ props.description }}
          </p>
        </div>
      </div>
    </template>
    <template #footer>
      <UButton color="neutral" variant="ghost" :label="t('common.cancel')" @click="emit('close', false)" />
      <UButton :color="props.color ?? 'primary'" :label="props.confirmLabel ?? t('common.confirm')" @click="emit('close', true)" />
    </template>
  </UModal>
</template>
