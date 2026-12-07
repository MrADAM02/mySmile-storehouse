<script setup lang="ts">
import type { IsoDay } from '~/types'
import type { RangePreset } from '~/utils/ranges'
import { daysOf, rangeOf } from '~/utils/ranges'

/** Period picker: a preset select, plus two day inputs when "custom" is chosen. */
const preset = defineModel<RangePreset>('preset', { required: true })
const from = defineModel<IsoDay | undefined>('from')
const to = defineModel<IsoDay | undefined>('to')
const props = withDefaults(defineProps<{ presets?: RangePreset[], size?: 'sm' | 'md' }>(), {
  presets: () => ['month', 'lastMonth', '3m', 'custom'],
  size: 'md',
})
const { t } = useI18n()

const items = computed(() => props.presets.map(p => ({ label: t(`ranges.${p}`), value: p })))

// Switching to custom starts from the period that was showing.
watch(preset, (next, prev) => {
  if (next !== 'custom' || !prev || prev === 'custom') return
  const days = daysOf(rangeOf(prev))
  from.value ??= days.from
  to.value ??= days.to
})
</script>

<template>
  <div class="flex flex-wrap items-center gap-2">
    <USelect
      v-model="preset"
      :items="items"
      value-key="value"
      icon="i-lucide-calendar-range"
      :size="props.size"
      class="w-full sm:w-44"
      :aria-label="t('ranges.label')"
    />
    <template v-if="preset === 'custom'">
      <UInput v-model="from" type="date" :size="props.size" :max="to" class="min-w-0 flex-1 sm:w-40 sm:flex-none" :aria-label="t('ranges.from')" />
      <span class="text-sm text-muted">–</span>
      <UInput v-model="to" type="date" :size="props.size" :min="from" class="min-w-0 flex-1 sm:w-40 sm:flex-none" :aria-label="t('ranges.to')" />
    </template>
  </div>
</template>
