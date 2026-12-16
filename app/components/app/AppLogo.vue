<script setup lang="ts">
/**
 * Ebtisamaty logo (files in public/brand/).
 * - variant: full (tooth mark over the wordmark, Latin name and tagline), wordmark (tooth mark beside the
 *   Arabic wordmark), icon (tooth on a navy square)
 * - tone: auto = colour logo in light mode, white logo in dark mode (pure CSS, no flicker);
 *         white = always the white variant (for navy surfaces)
 */
const props = withDefaults(defineProps<{
  variant?: 'full' | 'wordmark' | 'icon'
  tone?: 'auto' | 'white'
  /** Small line under the wordmark (sidebar). */
  subtitle?: boolean
  /** Show the tooth mark beside the wordmark (off where width is tight, e.g. the phone header). */
  mark?: boolean
}>(), { variant: 'wordmark', tone: 'auto', subtitle: false, mark: true })

const { t } = useI18n()

const files = computed(() => {
  switch (props.variant) {
    case 'full': return { light: '/brand/logo-full.svg', white: '/brand/logo-full-white.svg', w: 416, h: 459 }
    case 'icon': return { light: '/brand/logo-icon.svg', white: '/brand/logo-icon.svg', w: 512, h: 512 }
    default: return { light: '/brand/logo-wordmark.svg', white: '/brand/logo-wordmark-white.svg', w: 392, h: 151 }
  }
})

const sizeClass = computed(() => ({
  full: 'h-40 w-auto sm:h-48',
  wordmark: 'h-9 w-auto',
  icon: 'size-9 rounded-[0.55rem] ring-1 ring-white/20',
}[props.variant]))
</script>

<template>
  <NuxtLink
    to="/"
    class="flex min-w-0 shrink-0 flex-col items-start gap-0.5 rounded-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
    :class="props.variant === 'full' ? 'items-center' : ''"
    :aria-label="t('app.fullName')"
  >
    <span class="flex items-center gap-2">
      <template v-if="props.variant === 'wordmark' && props.mark">
        <img v-if="props.tone === 'white'" src="/brand/logo-mark-white.svg" alt="" width="416" height="375" class="h-9 w-auto shrink-0">
        <template v-else>
          <img src="/brand/logo-mark.svg" alt="" width="416" height="375" class="h-9 w-auto shrink-0 dark:hidden">
          <img src="/brand/logo-mark-white.svg" alt="" width="416" height="375" class="hidden h-9 w-auto shrink-0 dark:block">
        </template>
      </template>
      <template v-if="props.tone === 'white' || props.variant === 'icon'">
        <img :src="files.white" alt="" :width="files.w" :height="files.h" :class="sizeClass" class="shrink-0">
      </template>
      <template v-else>
        <img :src="files.light" alt="" :width="files.w" :height="files.h" :class="sizeClass" class="shrink-0 dark:hidden">
        <img :src="files.white" alt="" :width="files.w" :height="files.h" :class="sizeClass" class="hidden shrink-0 dark:block">
      </template>
    </span>
    <span v-if="props.subtitle" :class="props.tone === 'white' ? 'text-mist-300' : 'text-muted'" class="truncate ps-1 text-xs">{{ t('app.tagline') }}</span>
  </NuxtLink>
</template>
