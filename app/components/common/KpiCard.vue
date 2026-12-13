<script setup lang="ts">
import type { UiColor } from '~/utils/constants'

const props = withDefaults(defineProps<{
  label: string
  value: string | number
  icon: string
  color?: UiColor
  to?: string
  loading?: boolean
  hint?: string
}>(), { color: 'primary' })

const NuxtLink = resolveComponent('NuxtLink')

const tone: Record<UiColor, string> = {
  primary: 'bg-primary/10 text-primary',
  secondary: 'bg-secondary/10 text-secondary',
  success: 'bg-success/10 text-success',
  info: 'bg-info/10 text-info',
  warning: 'bg-warning/10 text-warning',
  error: 'bg-error/10 text-error',
  neutral: 'bg-elevated text-muted',
}
</script>

<template>
  <component :is="props.to ? NuxtLink : 'div'" :to="props.to" class="block">
    <UCard
      class="h-full transition-colors"
      :class="props.to ? 'hover:bg-elevated/50' : ''"
      :ui="{ body: 'p-4 sm:p-4' }"
    >
      <!-- Phones: icon above the label, so a half-width card's label gets the full width (no "…"). -->
      <div class="flex flex-col items-start gap-2 sm:flex-row sm:gap-3">
        <div class="flex size-9 shrink-0 items-center justify-center rounded-lg sm:size-10" :class="tone[props.color]">
          <UIcon :name="props.icon" class="size-5" />
        </div>
        <div class="min-w-0 flex-1">
          <p class="line-clamp-2 text-sm leading-snug text-muted">
            {{ props.label }}
          </p>
          <USkeleton v-if="props.loading" class="mt-1.5 h-7 w-20" />
          <p v-else class="mt-0.5 text-2xl font-semibold text-highlighted tabular-nums">
            {{ props.value }}
          </p>
          <p v-if="props.hint && !props.loading" class="mt-0.5 text-xs text-dimmed">
            {{ props.hint }}
          </p>
        </div>
      </div>
    </UCard>
  </component>
</template>
