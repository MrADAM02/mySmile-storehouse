<script setup lang="ts">
withDefaults(defineProps<{ collapsed?: boolean, size?: 'md' | 'lg' }>(), { collapsed: false, size: 'md' })
const { t } = useI18n()
</script>

<template>
  <NuxtLink to="/" class="flex min-w-0 items-center gap-2.5" :aria-label="t('app.fullName')">
    <img src="/logo.svg" alt="" :class="size === 'lg' ? 'size-10 sm:size-12' : 'size-8'" class="shrink-0 rounded-lg">
    <div v-if="!collapsed" class="min-w-0 leading-tight">
      <p class="truncate font-bold text-highlighted" :class="size === 'lg' ? 'text-lg sm:text-xl' : 'text-sm'">
        <span class="font-arabic">ابتسامتي</span>
        <span class="mx-1 font-normal text-dimmed">|</span>
        <span class="font-sans">mySmile</span>
      </p>
      <p class="truncate text-xs text-muted">
        {{ t('app.tagline') }}
      </p>
    </div>
  </NuxtLink>
</template>
