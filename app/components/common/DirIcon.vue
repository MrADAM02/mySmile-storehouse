<script setup lang="ts">
/**
 * Chevron that points "forward"/"back" correctly in RTL: pass the LTR name (e.g. "i-lucide-chevron-right").
 * Arrows (arrow-left/right, log-out, undo…) are mirrored globally in main.css instead — don't use them here.
 */
const props = defineProps<{ name: string }>()
const { isRtl } = useAppLocale()
const resolved = computed(() => {
  if (!isRtl.value) return props.name
  return props.name.replace(/chevron-(right|left)/, (_m, d: string) => `chevron-${d === 'right' ? 'left' : 'right'}`)
})
</script>

<template>
  <UIcon :name="resolved" />
</template>
