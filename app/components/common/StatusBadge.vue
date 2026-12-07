<script setup lang="ts">
import { STATUS_STYLES, type BadgeStyle, type StatusKind } from '~/utils/constants'

/** One consistent badge for every status in the app (requests, POs, equipment, stock, expiry, movements). */
const props = withDefaults(defineProps<{
  kind: StatusKind
  value: string
  size?: 'xs' | 'sm' | 'md' | 'lg'
  /** Override the label (e.g. "Overdue"). */
  label?: string
  icon?: boolean
}>(), { size: 'sm', icon: true })

const { t } = useI18n()
const style = computed<BadgeStyle>(() =>
  (STATUS_STYLES[props.kind] as Record<string, BadgeStyle>)[props.value] ?? { color: 'neutral', variant: 'subtle' })
</script>

<template>
  <UBadge
    :color="style.color"
    :variant="style.variant"
    :size="props.size"
    :icon="props.icon ? style.icon : undefined"
    :label="props.label ?? t(`status.${props.kind}.${props.value}`)"
    class="whitespace-nowrap"
  />
</template>
