<script setup lang="ts">
/** Signature box: role label, printed name, then lines to sign and date by hand. */
const props = defineProps<{ label: string, name?: string }>()
const { t } = useI18n()
</script>

<template>
  <div class="break-inside-avoid">
    <p class="text-[11px] font-semibold uppercase tracking-wide text-gray-500">
      {{ props.label }}
    </p>
    <p class="mt-1 min-h-5 text-sm font-medium text-gray-900">
      {{ props.name }}
    </p>
    <div class="mt-8 border-t border-gray-400 pt-1 text-[11px] text-gray-500">
      {{ t('print.signature') }}
    </div>
    <div class="mt-6 border-t border-gray-400 pt-1 text-[11px] text-gray-500">
      {{ t('print.signDate') }}
    </div>
  </div>
</template>
