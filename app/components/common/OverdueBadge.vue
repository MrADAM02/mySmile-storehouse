<script setup lang="ts">
withDefaults(defineProps<{ size?: 'xs' | 'sm' | 'md' }>(), { size: 'sm' })
const { t } = useI18n()
</script>

<template>
  <UBadge color="error" variant="solid" icon="i-lucide-alarm-clock" :size="size" :label="t('status.overdue')" class="whitespace-nowrap" />
</template>
