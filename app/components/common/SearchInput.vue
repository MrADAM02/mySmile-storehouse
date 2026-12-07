<script setup lang="ts">
/** Debounced search box. */
const model = defineModel<string>({ default: '' })
const props = withDefaults(defineProps<{ placeholder?: string, delay?: number, size?: 'sm' | 'md' | 'lg' | 'xl', wide?: boolean }>(), { delay: 250, size: 'md', wide: false })
const { t } = useI18n()

const local = ref(model.value)
let timer: ReturnType<typeof setTimeout> | undefined
watch(local, (v) => {
  clearTimeout(timer)
  timer = setTimeout(() => { model.value = v }, props.delay)
})
watch(model, (v) => {
  if (v !== local.value) local.value = v
})
onBeforeUnmount(() => clearTimeout(timer))
</script>

<template>
  <UInput
    v-model="local"
    icon="i-lucide-search"
    :placeholder="props.placeholder ?? t('common.searchPlaceholder')"
    :size="props.size"
    :class="props.wide ? 'w-full' : 'w-full sm:w-72'"
    :ui="{ trailing: 'pe-1' }"
  >
    <template v-if="local" #trailing>
      <UButton color="neutral" variant="link" size="sm" icon="i-lucide-x" :aria-label="t('common.clear')" @click="local = ''" />
    </template>
  </UInput>
</template>
