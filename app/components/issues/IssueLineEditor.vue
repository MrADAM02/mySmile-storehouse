<script setup lang="ts">
import type { BatchAllocation } from '~/types'

/** One line of an issue: quantity + FEFO batch allocation (with manual override). */
const line = defineModel<IssueLineState>({ required: true })
const props = withDefaults(defineProps<{ removable?: boolean }>(), { removable: false })
const emit = defineEmits<{ remove: [] }>()

const { t } = useI18n()
const { ln } = useLocalized()
const fmt = useFormat()

const issuable = computed(() => issuableQty(line.value))
const max = computed(() => maxIssueQty(line.value))
const expiredQty = computed(() => line.value.batches.filter(b => b.expiryStatus === 'expired').reduce((s, b) => s + b.onHand, 0))
const shortfall = computed(() => line.value.requested !== undefined && line.value.requested > issuable.value)
const error = computed(() => issueLineError(line.value))
const unit = computed(() => t(`units.${line.value.item.unit}`))
const orderedBatches = computed(() => fefoOrder(line.value.batches))

// FEFO follows the quantity unless the storekeeper picked batches by hand.
watch(() => [line.value.qty, line.value.manual] as const, ([, manual]) => {
  if (!manual) line.value.allocations = autoAllocations(line.value)
})

function allocated(batchId: string): number {
  return line.value.allocations.find(a => a.batchId === batchId)?.quantity ?? 0
}

function setAllocated(batchId: string, qty: number | null | undefined) {
  const next: BatchAllocation[] = line.value.allocations.filter(a => a.batchId !== batchId)
  if (qty && qty > 0) next.push({ batchId, quantity: qty })
  line.value.allocations = next
  line.value.qty = allocatedQty(line.value)
}

function toggleManual() {
  line.value.manual = !line.value.manual
  if (!line.value.manual) line.value.qty = Math.min(line.value.qty, max.value)
}
</script>

<template>
  <div class="rounded-lg border p-3 sm:p-4" :class="error ? 'border-error/50 bg-error/5' : 'border-default'">
    <div class="flex items-start gap-3">
      <ItemThumb :item="line.item" size="sm" />
      <div class="min-w-0 flex-1">
        <p class="font-medium text-highlighted">
          {{ ln(line.item) }}
        </p>
        <p class="mt-0.5 flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted">
          <span class="ltr-nums">{{ line.item.sku }}</span>
          <span>{{ t('issue.available') }}: <b class="text-default">{{ fmt.number(issuable) }}</b> {{ unit }}</span>
          <span v-if="line.requested !== undefined">{{ t('issue.requested') }}: <b class="text-default">{{ fmt.number(line.requested) }}</b></span>
          <span v-if="expiredQty > 0" class="text-error">{{ t('issue.expiredExcluded', { n: fmt.number(expiredQty) }) }}</span>
        </p>
      </div>
      <UButton
        v-if="props.removable"
        color="neutral"
        variant="ghost"
        size="sm"
        icon="i-lucide-trash-2"
        :aria-label="t('common.remove')"
        @click="emit('remove')"
      />
    </div>

    <div class="mt-3 flex flex-wrap items-end gap-3">
      <UFormField :label="t('issue.issueQty')" class="w-40" :ui="{ label: 'text-xs' }">
        <UInputNumber
          v-model="line.qty"
          :min="0"
          :max="max"
          :disabled="line.manual"
          class="w-full"
        />
      </UFormField>
      <span class="pb-2 text-sm text-muted">{{ unit }}</span>
      <UBadge
        v-if="shortfall"
        color="warning"
        variant="subtle"
        icon="i-lucide-triangle-alert"
        class="mb-1.5"
        :label="t('issue.shortfall', { n: fmt.number((line.requested ?? 0) - issuable) })"
      />
    </div>

    <!-- Batch allocation (FEFO) -->
    <div v-if="line.item.trackBatch" class="mt-3">
      <div class="mb-2 flex items-center justify-between gap-2">
        <p class="flex items-center gap-1.5 text-xs font-medium text-muted">
          <UIcon name="i-lucide-layers" class="size-4" />
          {{ line.manual ? t('issue.manualBatches') : t('issue.fefoBatches') }}
        </p>
        <UButton
          size="xs"
          color="neutral"
          variant="link"
          :icon="line.manual ? 'i-lucide-wand-sparkles' : 'i-lucide-pencil'"
          :label="line.manual ? t('issue.useFefo') : t('issue.chooseBatches')"
          @click="toggleManual"
        />
      </div>
      <p v-if="orderedBatches.length === 0" class="text-sm text-error">
        {{ t('issue.noStock') }}
      </p>
      <ul v-else class="divide-y divide-default rounded-md border border-default">
        <li
          v-for="(b, i) in orderedBatches"
          :key="b.id"
          class="flex flex-wrap items-center gap-x-3 gap-y-1 px-3 py-2 text-sm"
          :class="b.expiryStatus === 'expired' ? 'opacity-60' : ''"
        >
          <span class="ltr-nums font-medium text-highlighted">{{ b.lotNumber }}</span>
          <UBadge v-if="i === 0 && b.expiryStatus !== 'expired'" color="primary" variant="soft" size="xs" :label="t('issue.fefoFirst')" />
          <span class="text-xs text-muted">{{ b.expiryDate ? fmt.day(b.expiryDate) : '—' }}</span>
          <StatusBadge v-if="b.expiryStatus !== 'ok' && b.expiryStatus !== 'none'" kind="expiry" :value="b.expiryStatus" size="xs" />
          <span class="text-xs text-muted">{{ t('issue.onHand') }}: {{ fmt.number(b.onHand) }}</span>
          <div class="ms-auto">
            <UInputNumber
              v-if="line.manual"
              :model-value="allocated(b.id)"
              :min="0"
              :max="b.onHand"
              :disabled="b.expiryStatus === 'expired'"
              size="xs"
              class="w-28"
              @update:model-value="(v: number | null) => setAllocated(b.id, v)"
            />
            <span v-else class="text-sm font-semibold tabular-nums" :class="allocated(b.id) ? 'text-primary' : 'text-dimmed'">
              × {{ fmt.number(allocated(b.id)) }}
            </span>
          </div>
        </li>
      </ul>
    </div>

    <p v-if="error" class="mt-2 flex items-center gap-1.5 text-sm text-error">
      <UIcon name="i-lucide-circle-alert" class="size-4" />
      {{ t(error) }}
    </p>
  </div>
</template>
