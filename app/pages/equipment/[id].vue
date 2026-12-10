<script setup lang="ts">
import type { EquipmentCheckout } from '~/types'
import { STATUS_STYLES } from '~/utils/constants'
import EquipmentUnitFormModal from '~/components/equipment/EquipmentUnitFormModal.vue'

definePageMeta({ roles: ['owner', 'storekeeper'] })

const route = useRoute()
const id = String(route.params.id)
const { t } = useI18n()
const { ln } = useLocalized()
const fmt = useFormat()
const lookups = useLookups()
const { can, isReadOnly } = usePermissions()
const actions = useEquipmentActions()

const { data: unit, status, error, refresh } = useAsyncData(`equipment:${id}`, () => equipmentService.getEquipmentUnitById(id))
const { data: checkouts, refresh: refreshCheckouts } = useAsyncData(
  `equipment:${id}:checkouts`,
  () => equipmentService.getCheckouts({ equipmentUnitId: id }),
  { default: () => [] as EquipmentCheckout[] },
)

const item = computed(() => lookups.item(unit.value?.itemId))
const current = computed(() => checkouts.value.find(c => c.id === unit.value?.currentCheckoutId))
const history = computed(() => [...checkouts.value].sort((a, b) => b.checkedOutAt.localeCompare(a.checkedOutAt)))
const primary = computed(() => (unit.value ? actions.primaryAction(unit.value) : null))
// Grouped menu: edit details, then the manual status changes.
const more = computed(() => {
  if (!unit.value) return []
  const edit = can('items.manage') ? [{ label: t('equipment.editUnit'), icon: 'i-lucide-pencil', onSelect: editUnit }] : []
  return [edit, actions.moreActions(unit.value, afterChange)].filter(group => group.length > 0)
})

const unitModal = useOverlay().create(EquipmentUnitFormModal)
async function editUnit() {
  if (!unit.value) return
  const result = await unitModal.open({ itemId: unit.value.itemId, unit: unit.value }).result
  if (result?.action === 'deleted') {
    await refreshNuxtData()
    await navigateTo('/equipment', { replace: true })
  }
  else if (result) {
    await refreshNuxtData()
  }
}

const running = ref(false)
async function refreshAll() {
  await Promise.all([refresh(), refreshCheckouts()])
}
async function runPrimary() {
  if (!primary.value) return
  running.value = true
  try {
    if (await primary.value.run()) await refreshAll()
  }
  finally {
    running.value = false
  }
}
function afterChange(changed: boolean) {
  if (changed) refreshAll()
}

function duration(c: EquipmentCheckout): string {
  const end = c.returnedAt ? new Date(c.returnedAt) : new Date()
  const hours = Math.max(0, (end.getTime() - new Date(c.checkedOutAt).getTime()) / 3_600_000)
  return hours < 48 ? t('equipment.hours', { n: fmt.number(Math.round(hours)) }) : t('equipment.days', { n: fmt.number(Math.round(hours / 24)) })
}
const wasLate = (c: EquipmentCheckout) => new Date(c.returnedAt ?? Date.now()).getTime() > new Date(c.dueAt).getTime()
</script>

<template>
  <AppPage :title="unit ? unit.assetTag : t('nav.equipment')" back="/equipment" :read-only="isReadOnly">
    <template v-if="unit && (primary || more.length)" #actions>
      <UDropdownMenu v-if="more.length" :items="more" :content="{ align: 'end' }">
        <UButton color="neutral" variant="ghost" icon="i-lucide-ellipsis-vertical" :aria-label="t('common.more')" />
      </UDropdownMenu>
      <UButton v-if="primary" :icon="primary.icon" :label="primary.label" :loading="running" @click="runPrimary" />
    </template>

    <UEmpty
      v-if="error"
      icon="i-lucide-search-x"
      :title="t('errors.notFound')"
      :actions="[{ label: t('common.back'), to: '/equipment', icon: 'i-lucide-arrow-left' }]"
      variant="naked"
    />

    <div v-else-if="!unit && status === 'pending'" class="space-y-4">
      <USkeleton class="h-32 w-full rounded-xl" />
      <ListSkeleton :rows="4" />
    </div>

    <div v-else-if="unit" class="space-y-6">
      <UCard>
        <div class="flex flex-wrap items-start gap-4">
          <ItemThumb :item="item" size="lg" />
          <div class="min-w-0 flex-1 basis-48">
            <NuxtLink v-if="item" :to="`/items/${item.id}`" class="text-lg font-semibold text-highlighted hover:underline">
              {{ ln(item) }}
            </NuxtLink>
            <p class="ltr-nums text-sm text-muted">
              <bdi class="whitespace-nowrap">{{ unit.assetTag }}</bdi> · {{ t('equipment.serial') }} <bdi class="whitespace-nowrap">{{ unit.serialNumber }}</bdi>
            </p>
          </div>
          <div class="flex items-center gap-2">
            <OverdueBadge v-if="unit.isOverdue" />
            <StatusBadge kind="equipment" :value="unit.status" size="lg" />
          </div>
        </div>
        <UAlert v-if="unit.notes" class="mt-4" color="neutral" variant="subtle" icon="i-lucide-sticky-note" :description="unit.notes" />

        <!-- Current loan -->
        <div v-if="current" class="mt-4 flex flex-wrap items-center gap-3 rounded-lg p-3" :class="unit.isOverdue ? 'bg-error/10' : 'bg-elevated/60'">
          <UserAvatar :user="lookups.user(current.dentistId)" size="md" />
          <div class="min-w-0 flex-1 basis-40 text-sm">
            <p class="font-medium text-highlighted">
              {{ ln(lookups.user(current.dentistId)) }}
            </p>
            <p class="text-xs text-muted">
              {{ t('equipment.since') }} {{ fmt.dateTime(current.checkedOutAt) }}
            </p>
          </div>
          <div class="text-end text-sm">
            <p class="text-xs text-muted">
              {{ t('equipment.due') }}
            </p>
            <p class="font-medium" :class="unit.isOverdue ? 'text-error' : 'text-highlighted'">
              {{ fmt.dateTime(current.dueAt) }}
            </p>
            <p class="text-xs" :class="unit.isOverdue ? 'text-error' : 'text-muted'">
              {{ fmt.relative(current.dueAt) }}
            </p>
          </div>
        </div>
      </UCard>

      <section class="space-y-2">
        <h2 class="font-semibold text-highlighted">
          {{ t('equipment.history') }}
        </h2>
        <UEmpty v-if="history.length === 0" icon="i-lucide-history" :title="t('equipment.noHistory')" variant="naked" class="py-8" />
        <ul v-else class="divide-y divide-default rounded-lg border border-default">
          <li v-for="c in history" :key="c.id" class="flex flex-wrap items-start gap-3 px-4 py-3">
            <UserAvatar :user="lookups.user(c.dentistId)" />
            <div class="min-w-0 flex-1 basis-40 text-sm">
              <p class="font-medium text-highlighted">
                {{ ln(lookups.user(c.dentistId)) }}
              </p>
              <p class="text-xs text-muted">
                <bdi>{{ fmt.dateTime(c.checkedOutAt) }}</bdi>
                –
                <bdi>{{ c.returnedAt ? fmt.dateTime(c.returnedAt) : t('equipment.notReturned') }}</bdi>
                · {{ duration(c) }}
              </p>
              <p v-if="c.note" class="mt-0.5 text-xs text-toned">
                {{ c.note }}
              </p>
            </div>
            <div class="flex flex-wrap items-center gap-1.5">
              <UBadge v-if="wasLate(c)" color="error" variant="subtle" size="sm" icon="i-lucide-alarm-clock" :label="c.returnedAt ? t('equipment.returnedLate') : t('status.overdue')" />
              <UBadge
                v-if="c.returnCondition"
                :color="c.returnCondition === 'good' ? 'success' : c.returnCondition === 'damaged' ? 'error' : 'warning'"
                variant="subtle"
                size="sm"
                :label="t(`returnCondition.${c.returnCondition}`)"
              />
              <UBadge v-else-if="!c.returnedAt" :color="STATUS_STYLES.equipment.checked_out.color" variant="subtle" size="sm" :label="t('status.equipment.checked_out')" />
            </div>
          </li>
        </ul>
      </section>
    </div>
  </AppPage>
</template>
