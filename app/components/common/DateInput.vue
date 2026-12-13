<script setup lang="ts">
import type { DateValue } from '@internationalized/date'
import { parseDate } from '@internationalized/date'

/**
 * Day picker that follows the app's language instead of the browser's: segments are typed
 * day / month / year (never the US month-first order), with a calendar popover beside them.
 * The model stays an ISO day string ("2027-04-03"), or '' when empty.
 * `spell` writes the chosen date out in words underneath, so a swapped day and month is obvious.
 */
defineOptions({ inheritAttrs: false })
const model = defineModel<string | undefined>()
const props = withDefaults(defineProps<{
  min?: string
  max?: string
  disabled?: boolean
  size?: 'sm' | 'md'
  spell?: boolean
}>(), { size: 'md' })
const { t } = useI18n()
const fmt = useFormat()
// `class` sizes the wrapper; everything else (aria-label …) belongs on the field itself.
const attrs = useAttrs()
const fieldAttrs = computed(() => { const { class: _c, ...rest } = attrs; return rest })

const toValue = (iso?: string) => {
  if (!iso) return undefined
  try { return parseDate(iso) }
  catch { return undefined }
}

const value = computed<DateValue | undefined>({
  get: () => toValue(model.value),
  set: v => { model.value = v ? v.toString() : '' },
})
const minValue = computed(() => toValue(props.min))
const maxValue = computed(() => toValue(props.max))

const inputDate = useTemplateRef('inputDate')
const open = ref(false)
function pick(v: unknown) {
  value.value = (v ?? undefined) as DateValue | undefined
  open.value = false
}
</script>

<template>
  <div :class="attrs.class">
    <UInputDate
      ref="inputDate"
      v-model="value"
      :locale="fmt.tag.value"
      :min-value="minValue"
      :max-value="maxValue"
      :disabled="props.disabled"
      :size="props.size"
      class="w-full"
      v-bind="fieldAttrs"
    >
      <template #trailing>
        <UPopover v-model:open="open" :reference="inputDate?.inputsRef[0]?.$el">
          <UButton
            color="neutral"
            variant="link"
            size="sm"
            icon="i-lucide-calendar"
            :disabled="props.disabled"
            :aria-label="t('common.pickDate')"
            class="px-0"
          />
          <template #content>
            <UCalendar
              :model-value="value"
              :locale="fmt.tag.value"
              :min-value="minValue"
              :max-value="maxValue"
              class="p-2"
              @update:model-value="pick"
            />
          </template>
        </UPopover>
      </template>
    </UInputDate>
    <p v-if="props.spell && model" class="mt-1 flex items-center gap-1 text-xs text-muted" data-testid="date-spelled">
      <UIcon name="i-lucide-calendar-check" class="size-3.5 shrink-0" />
      {{ fmt.day(model, 'long') }}
    </p>
  </div>
</template>
