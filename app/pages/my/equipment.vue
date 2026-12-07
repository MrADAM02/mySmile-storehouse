<script setup lang="ts">
import type { EquipmentCheckout, EquipmentCheckoutDto, EquipmentUnitDto } from '~/types'

definePageMeta({ roles: ['dentist'] })

const { t } = useI18n()
const { ln } = useLocalized()
const fmt = useFormat()
const lookups = useLookups()

// Services scope both calls to the signed-in dentist.
const { data: units, status } = useAsyncData('my-equipment:units', () => equipmentService.getEquipmentUnits(), { default: () => [] as EquipmentUnitDto[] })
const { data: checkouts } = useAsyncData('my-equipment:checkouts', () => equipmentService.getCheckouts(), { default: () => [] as EquipmentCheckoutDto[] })

const held = computed(() => [...units.value].sort((a, b) => Number(b.isOverdue) - Number(a.isOverdue) || (a.dueAt ?? '').localeCompare(b.dueAt ?? '')))
const overdueCount = computed(() => held.value.filter(u => u.isOverdue).length)
const checkoutOf = (u: EquipmentUnitDto) => checkouts.value.find(c => c.id === u.currentCheckoutId)
const history = computed(() => checkouts.value.filter(c => c.returnedAt).slice(0, 15))

/** 0–1 share of the loan period already used (for the due meter). */
function elapsed(c: EquipmentCheckout | undefined): number {
  if (!c) return 0
  const start = new Date(c.checkedOutAt).getTime()
  const end = new Date(c.dueAt).getTime()
  return Math.min(1, Math.max(0, (Date.now() - start) / Math.max(1, end - start)))
}
const wasLate = (c: EquipmentCheckout) => !!c.returnedAt && new Date(c.returnedAt).getTime() > new Date(c.dueAt).getTime()
</script>

<template>
  <AppPage :title="t('nav.myEquipment')">
    <div class="mx-auto max-w-2xl space-y-6">
      <UAlert
        v-if="overdueCount"
        color="error"
        variant="subtle"
        icon="i-lucide-alarm-clock"
        :title="t('myEquipment.overdueTitle', { n: fmt.number(overdueCount) })"
        :description="t('myEquipment.overdueDesc')"
      />

      <section class="space-y-3">
        <h2 class="font-semibold text-highlighted">
          {{ t('myEquipment.holding') }}
        </h2>
        <ListSkeleton v-if="status === 'pending' && units.length === 0" :rows="2" />
        <UEmpty
          v-else-if="held.length === 0"
          icon="i-lucide-stethoscope"
          :title="t('myEquipment.none')"
          :description="t('myEquipment.noneDesc')"
          variant="naked"
          class="rounded-lg border border-dashed border-default py-8"
        />
        <ul v-else class="space-y-3">
          <li v-for="u in held" :key="u.id" class="rounded-lg border p-4" :class="u.isOverdue ? 'border-error/50 bg-error/5' : 'border-default'">
            <div class="flex items-start gap-3">
              <div class="flex size-10 shrink-0 items-center justify-center rounded-lg bg-elevated text-muted">
                <UIcon name="i-lucide-stethoscope" class="size-5" />
              </div>
              <div class="min-w-0 flex-1">
                <p class="font-medium text-highlighted">
                  {{ ln(lookups.item(u.itemId)) }}
                </p>
                <p class="ltr-nums text-xs text-muted">
                  {{ u.assetTag }} · {{ u.serialNumber }}
                </p>
              </div>
              <OverdueBadge v-if="u.isOverdue" size="xs" />
            </div>
            <div v-if="u.dueAt" class="mt-3 space-y-1.5">
              <div class="flex items-baseline justify-between gap-2 text-sm">
                <span class="text-muted">{{ t('equipment.due') }} <bdi class="font-medium text-highlighted">{{ fmt.dateTime(u.dueAt) }}</bdi></span>
                <span class="text-xs font-medium" :class="u.isOverdue ? 'text-error' : 'text-muted'">{{ fmt.relative(u.dueAt) }}</span>
              </div>
              <!-- Loan period meter: track and fill from the same ramp; fill turns warning/error as it runs out -->
              <div class="h-1.5 overflow-hidden rounded-full" :class="u.isOverdue ? 'bg-error/20' : 'bg-primary/15'" role="meter" :aria-valuenow="Math.round(elapsed(checkoutOf(u)) * 100)" aria-valuemin="0" aria-valuemax="100" :aria-label="t('myEquipment.loanUsed')">
                <div
                  class="h-full rounded-full"
                  :class="u.isOverdue ? 'bg-error' : elapsed(checkoutOf(u)) > 0.8 ? 'bg-warning' : 'bg-primary'"
                  :style="{ width: `${Math.round(elapsed(checkoutOf(u)) * 100)}%` }"
                />
              </div>
              <p v-if="checkoutOf(u)" class="text-xs text-muted">
                {{ t('equipment.since') }} <bdi>{{ fmt.dateTime(checkoutOf(u)!.checkedOutAt) }}</bdi>
              </p>
            </div>
          </li>
        </ul>
        <p class="flex items-center gap-1.5 text-xs text-muted">
          <UIcon name="i-lucide-info" class="size-4 shrink-0" />
          {{ t('myEquipment.returnHint') }}
        </p>
      </section>

      <section v-if="history.length" class="space-y-2">
        <h2 class="font-semibold text-highlighted">
          {{ t('myEquipment.history') }}
        </h2>
        <ul class="divide-y divide-default rounded-lg border border-default">
          <li v-for="c in history" :key="c.id" class="flex flex-wrap items-center gap-x-3 gap-y-1 px-4 py-3 text-sm">
            <div class="min-w-0 flex-1">
              <p class="font-medium text-highlighted">
                {{ ln(lookups.item(c.itemId)) }} <span class="ltr-nums ms-1 whitespace-nowrap text-xs font-normal text-dimmed">{{ c.assetTag }}</span>
              </p>
              <p class="text-xs text-muted">
                <bdi>{{ fmt.dateTime(c.checkedOutAt) }}</bdi> – <bdi>{{ fmt.dateTime(c.returnedAt!) }}</bdi>
              </p>
            </div>
            <UBadge v-if="wasLate(c)" color="error" variant="subtle" size="sm" icon="i-lucide-alarm-clock" :label="t('equipment.returnedLate')" />
            <UBadge v-else color="success" variant="subtle" size="sm" icon="i-lucide-check" :label="t('myEquipment.onTime')" />
          </li>
        </ul>
      </section>
    </div>
  </AppPage>
</template>
