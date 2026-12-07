<script setup lang="ts">
defineProps<{ phase: number, icon?: string }>()
const { t } = useI18n()
</script>

<template>
  <UEmpty
    :icon="icon ?? 'i-lucide-hammer'"
    :title="t('common.comingSoon')"
    :description="t('common.comingSoonDesc', { phase })"
    variant="naked"
    class="py-16"
  />
</template>
