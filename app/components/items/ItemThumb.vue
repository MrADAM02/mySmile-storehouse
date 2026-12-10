<script setup lang="ts">
import type { Id } from '~/types'

/**
 * Square item picture: the item's photo, or its category illustration when it has none.
 * Decorative by default (the item name is always shown next to it); pass `alt` when it stands alone.
 */
const props = withDefaults(defineProps<{
  item: { categoryId: Id, imageUrl?: string | null } | null | undefined
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl'
  alt?: string
}>(), { size: 'sm', alt: '' })

const lookups = useLookups()

const SIZES = {
  xs: 'size-8 rounded-md',
  sm: 'size-10 rounded-lg',
  md: 'size-12 rounded-lg',
  lg: 'size-20 rounded-xl',
  xl: 'size-28 rounded-2xl sm:size-32',
} as const

const photo = ref<string | null>(null)
watch(() => props.item?.imageUrl, async (url) => {
  photo.value = null
  const resolved = await mediaService.resolve(url)
  if (url === props.item?.imageUrl) photo.value = resolved
}, { immediate: true })

const illustration = computed(() => lookups.category(props.item?.categoryId)?.illustration)
const src = computed(() => photo.value ?? illustration.value)
</script>

<template>
  <span class="relative inline-flex shrink-0 items-center justify-center overflow-hidden bg-elevated ring-1 ring-default" :class="SIZES[props.size]">
    <UIcon v-if="!src" name="i-lucide-image" class="size-2/5 text-dimmed" />
    <img
      v-else
      :src="src"
      :alt="props.alt"
      loading="lazy"
      decoding="async"
      draggable="false"
      class="size-full object-cover"
    >
  </span>
</template>
