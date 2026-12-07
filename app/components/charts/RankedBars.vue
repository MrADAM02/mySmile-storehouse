<script setup lang="ts">
/**
 * Ranked horizontal bars in HTML: one hue, value printed beside each bar, optional reference
 * marker (average / median) and highlighted rows (e.g. outliers, in warning colour + badge).
 * Logical properties only, so the bars grow from the start edge in both RTL and LTR.
 */
export interface RankedBarRow {
  key: string
  label: string
  sublabel?: string
  value: number
  /** Printed value; defaults to the raw number. */
  display?: string
  /** Secondary value under the main one (e.g. units). */
  detail?: string
  highlight?: boolean
  badge?: string
  to?: string
}

const props = withDefaults(defineProps<{
  rows: RankedBarRow[]
  /** Reference value drawn as a dashed marker on every bar track. */
  reference?: number
  referenceLabel?: string
  /** Max rows before "show all". */
  limit?: number
}>(), { limit: 0 })

const { t } = useI18n()
const fmt = useFormat()
const expanded = ref(false)
const max = computed(() => Math.max(1, props.reference ?? 0, ...props.rows.map(r => r.value)))
const visible = computed(() => (props.limit && !expanded.value ? props.rows.slice(0, props.limit) : props.rows))
const pct = (v: number) => `${Math.max(0, Math.min(100, (v / max.value) * 100))}%`
const NuxtLink = resolveComponent('NuxtLink')
</script>

<template>
  <div>
    <p v-if="props.reference !== undefined && props.referenceLabel" class="mb-3 flex items-center gap-2 text-xs text-muted">
      <span class="inline-block h-3 border-s-2 border-dashed border-(--ui-text-muted)" aria-hidden="true" />
      {{ props.referenceLabel }}
    </p>
    <ul class="space-y-3">
      <li v-for="r in visible" :key="r.key">
        <component
          :is="r.to ? NuxtLink : 'div'"
          :to="r.to"
          class="-mx-2 block rounded-md px-2 py-1"
          :class="r.to ? 'hover:bg-elevated/60' : ''"
        >
          <div class="flex items-baseline justify-between gap-3 text-sm">
            <span class="flex min-w-0 flex-wrap items-baseline gap-x-2 gap-y-0.5">
              <span class="max-w-full truncate" :class="r.highlight ? 'font-medium text-highlighted' : 'text-toned'">{{ r.label }}</span>
              <span v-if="r.sublabel" class="hidden truncate text-xs text-dimmed sm:inline">{{ r.sublabel }}</span>
              <UBadge v-if="r.badge" color="warning" variant="subtle" size="sm" icon="i-lucide-triangle-alert" :label="r.badge" class="shrink-0" />
            </span>
            <span class="shrink-0 text-end">
              <span class="font-medium tabular-nums text-highlighted">{{ r.display ?? fmt.number(r.value) }}</span>
              <span v-if="r.detail" class="ms-1.5 text-xs text-muted">{{ r.detail }}</span>
            </span>
          </div>
          <div class="relative mt-1.5 h-2 rounded-full bg-elevated">
            <div
              class="h-full rounded-full transition-[width] duration-500"
              :class="r.highlight ? 'bg-warning' : 'bg-primary'"
              :style="{ width: r.value > 0 ? `max(${pct(r.value)}, 3px)` : '0' }"
            />
            <span
              v-if="props.reference !== undefined"
              class="absolute -top-1 h-4 border-s-2 border-dashed border-(--ui-text-muted)"
              :style="{ insetInlineStart: pct(props.reference) }"
              aria-hidden="true"
            />
          </div>
        </component>
      </li>
    </ul>
    <div v-if="props.limit && props.rows.length > props.limit" class="mt-3 text-center">
      <UButton
        size="xs"
        color="neutral"
        variant="ghost"
        :trailing-icon="expanded ? 'i-lucide-chevron-up' : 'i-lucide-chevron-down'"
        :label="expanded ? t('reports.showLess') : t('common.showMore', { n: fmt.number(props.rows.length - props.limit) })"
        @click="expanded = !expanded"
      />
    </div>
  </div>
</template>
