<script setup lang="ts">
/**
 * Directional icon that mirrors in RTL. Pass the LTR icon name (e.g. "i-lucide-chevron-right" = "forward").
 */
const props = defineProps<{ name: string }>()
const { isRtl } = useAppLocale()
const swaps: Record<string, string> = { right: 'left', left: 'right' }
const resolved = computed(() =>
  isRtl.value ? props.name.replace(/-(right|left)(?=$|-)/, (_m, d: string) => `-${swaps[d]}`) : props.name)
</script>

<template>
  <UIcon :name="resolved" />
</template>
