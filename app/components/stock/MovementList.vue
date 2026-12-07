<script setup lang="ts">
import type { Batch, StockMovement } from '~/types'
import { STATUS_STYLES } from '~/utils/constants'

/** Ledger rows: who / what / which lot / how much, newest first. */
const props = withDefaults(defineProps<{
  movements: StockMovement[]
  batches?: Pick<Batch, 'id' | 'lotNumber'>[]
  hideItem?: boolean
  pageSize?: number
}>(), { hideItem: false, pageSize: 25 })

const { t } = useI18n()
const { ln } = useLocalized()
const fmt = useFormat()
const lookups = useLookups()

const shown = ref(props.pageSize)
watch(() => props.movements, () => { shown.value = props.pageSize })
const visible = computed(() => props.movements.slice(0, shown.value))
const lotOf = (id: string | null) => (id ? props.batches?.find(b => b.id === id)?.lotNumber : undefined)

const tone: Record<string, string> = {
  success: 'bg-success/10 text-success',
  info: 'bg-info/10 text-info',
  primary: 'bg-primary/10 text-primary',
  neutral: 'bg-elevated text-muted',
  error: 'bg-error/10 text-error',
  warning: 'bg-warning/10 text-warning',
}
</script>

<template>
  <ul class="divide-y divide-default">
    <li v-for="m in visible" :key="m.id" class="flex items-start gap-3 py-3">
      <div class="flex size-9 shrink-0 items-center justify-center rounded-full" :class="tone[STATUS_STYLES.movement[m.type].color]">
        <UIcon :name="STATUS_STYLES.movement[m.type].icon ?? 'i-lucide-circle'" class="size-4" />
      </div>
      <div class="min-w-0 flex-1">
        <p class="truncate text-sm font-medium text-highlighted">
          <template v-if="!props.hideItem">
            {{ ln(lookups.item(m.itemId)) }}
          </template>
          <template v-else>
            {{ t(`status.movement.${m.type}`) }}
          </template>
        </p>
        <p class="mt-0.5 flex flex-wrap gap-x-2 gap-y-0.5 text-xs text-muted">
          <span v-if="!props.hideItem">{{ t(`status.movement.${m.type}`) }}</span>
          <span v-if="m.dentistId" class="inline-flex items-center gap-1"><UIcon name="i-lucide-user-round" class="size-3" />{{ ln(lookups.user(m.dentistId)) }}</span>
          <span v-if="lotOf(m.batchId)" class="ltr-nums">{{ t('items.lot') }} {{ lotOf(m.batchId) }}</span>
          <span v-if="m.reasonCode">{{ t(`adjustmentReason.${m.reasonCode}`) }}</span>
          <span>{{ t('movements.by', { name: ln(lookups.user(m.userId)) }) }}</span>
          <NuxtLink v-if="m.referenceType === 'issue_request' && m.referenceId" :to="`/requests/${m.referenceId}`" class="text-primary hover:underline">
            {{ t('movements.viewRequest') }}
          </NuxtLink>
        </p>
        <p v-if="m.note" class="mt-1 text-xs text-toned">
          “{{ m.note }}”
        </p>
      </div>
      <div class="shrink-0 text-end">
        <p class="text-sm font-semibold tabular-nums" :class="m.quantity > 0 ? 'text-success' : 'text-error'">
          <span dir="ltr">{{ m.quantity > 0 ? '+' : '−' }}{{ fmt.number(Math.abs(m.quantity)) }}</span>
        </p>
        <p class="text-xs text-dimmed">
          {{ fmt.dateTime(m.createdAt) }}
        </p>
      </div>
    </li>
  </ul>
  <div v-if="props.movements.length > shown" class="pt-3 text-center">
    <UButton color="neutral" variant="soft" size="sm" :label="t('common.showMore', { n: fmt.number(props.movements.length - shown) })" @click="shown += props.pageSize" />
  </div>
</template>
