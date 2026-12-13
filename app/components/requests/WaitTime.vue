<script setup lang="ts">
import type { IsoDate } from '~/types'
import { HOUR_MS } from '~/utils/dates'
import { REQUEST_WAIT_WARN_HOURS } from '~/utils/constants'

/** "2 hours ago" for a request; while it is still waiting, past the threshold it turns amber with a clock. */
const props = defineProps<{ at: IsoDate, waiting?: boolean }>()
const { t } = useI18n()
const fmt = useFormat()

const long = computed(() => props.waiting && Date.now() - new Date(props.at).getTime() >= REQUEST_WAIT_WARN_HOURS * HOUR_MS)
</script>

<template>
  <span
    class="inline-flex items-center gap-1 text-xs"
    :class="long ? 'font-medium text-warning' : 'text-dimmed'"
    :title="long ? t('requests.waitingLong', { n: fmt.number(REQUEST_WAIT_WARN_HOURS) }) : undefined"
    :data-waiting-long="long || undefined"
  >
    <UIcon v-if="long" name="i-lucide-clock-alert" class="size-3.5 shrink-0" />
    {{ fmt.relative(props.at) }}
  </span>
</template>
