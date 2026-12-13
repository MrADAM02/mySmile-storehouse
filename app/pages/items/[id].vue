<script setup lang="ts">
import type { BatchDto, EquipmentUnitDto } from '~/types'
import ItemFormModal from '~/components/items/ItemFormModal.vue'
import EquipmentUnitFormModal from '~/components/equipment/EquipmentUnitFormModal.vue'

definePageMeta({ roles: ['owner', 'storekeeper'] })

const route = useRoute()
const id = computed(() => String(route.params.id))
const { t } = useI18n()
const { ln } = useLocalized()
const fmt = useFormat()
const notify = useNotify()
const confirm = useConfirm()
const { can, isReadOnly } = usePermissions()
const lookups = useLookups()

const { data: item, status, error } = useAsyncData(`item:${id.value}`, () => itemsService.getItemById(id.value))
const isEquipment = computed(() => item.value?.type === 'equipment')

const { data: batches, status: batchesStatus } = useAsyncData(
  `item:${id.value}:batches`,
  () => itemsService.getBatches(id.value),
  { default: () => [] as BatchDto[] },
)
const { data: movements, status: movementsStatus } = useAsyncData(
  `item:${id.value}:movements`,
  () => stockService.getMovements({ itemId: id.value }),
  { default: () => [] },
)
const { data: units } = useAsyncData(
  `item:${id.value}:units`,
  () => equipmentService.getEquipmentUnits({ itemId: id.value }),
  { default: () => [] },
)

const category = computed(() => lookups.category(item.value?.categoryId))
const unit = computed(() => (item.value ? t(`units.${item.value.unit}`) : ''))
const orderedBatches = computed(() => fefoOrder(batches.value))

interface DetailTab { label: string, value: string, slot: 'batches' | 'movements' | 'units', badge: number }
const tabs = computed<DetailTab[]>(() => isEquipment.value
  ? [{ label: t('items.units'), value: 'units', slot: 'units' as const, badge: units.value.length }]
  : [
      ...(item.value?.trackBatch ? [{ label: t('items.batches'), value: 'batches', slot: 'batches' as const, badge: batches.value.length }] : []),
      { label: t('items.movements'), value: 'movements', slot: 'movements' as const, badge: movements.value.length },
    ])

// Controlled: the tab set depends on the item (lots / movements vs units), which loads async.
// Whenever the set changes, start on its first tab.
const activeTab = ref<string>()
watch(() => tabs.value.map(tab => tab.value).join(), () => {
  activeTab.value = tabs.value[0]?.value
}, { immediate: true })

const itemModal = useOverlay().create(ItemFormModal)
const unitModal = useOverlay().create(EquipmentUnitFormModal)

async function editItem() {
  if (!item.value) return
  const result = await itemModal.open({ item: item.value }).result
  if (result?.action === 'deleted') {
    await refreshNuxtData()
    await navigateTo('/items', { replace: true })
  }
  else if (result) {
    await refreshNuxtData()
  }
}

async function addUnit() {
  const result = await unitModal.open({ itemId: id.value }).result
  if (result) await refreshNuxtData()
}

async function editUnit(unit: EquipmentUnitDto) {
  const result = await unitModal.open({ itemId: id.value, unit }).result
  if (result) await refreshNuxtData()
}

const writingOff = ref<string | null>(null)
async function writeOff(batch: BatchDto) {
  const ok = await confirm({
    title: t('items.writeOffTitle', { lot: batch.lotNumber }),
    description: t('items.writeOffDesc', { n: fmt.number(batch.onHand), unit: unit.value, value: fmt.money(batch.onHand * batch.costPerUnit) }),
    confirmLabel: t('items.writeOff'),
    color: 'error',
    icon: 'i-lucide-calendar-x',
  })
  if (!ok) return
  writingOff.value = batch.id
  try {
    await stockService.writeOffBatch(batch.id, 'expired', t('items.writeOffNote'))
    notify.success(t('items.writtenOff', { lot: batch.lotNumber }))
    await refreshNuxtData()
  }
  catch (e) {
    notify.error(e)
  }
  finally {
    writingOff.value = null
  }
}
</script>

<template>
  <AppPage :title="item ? ln(item) : t('nav.items')" back="/items" :read-only="isReadOnly">
    <template v-if="item && can('items.manage')" #actions>
      <UButton color="neutral" variant="outline" icon="i-lucide-pencil" :label="t('common.edit')" :aria-label="t('items.editTitle')" :ui="{ label: 'hidden sm:inline' }" @click="editItem" />
      <template v-if="item.type === 'consumable' && can('issue.direct')">
        <UButton :to="`/adjustments?item=${item.id}`" color="neutral" variant="outline" icon="i-lucide-sliders-horizontal" :label="t('nav.adjustments')" class="hidden sm:inline-flex" />
        <UButton :to="`/issue?item=${item.id}`" icon="i-lucide-hand-helping" :label="t('items.issue')" />
      </template>
      <UButton v-else-if="item.type === 'equipment'" icon="i-lucide-plus" :label="t('items.addUnit')" @click="addUnit" />
    </template>

    <UEmpty
      v-if="error"
      icon="i-lucide-package-x"
      :title="t('errors.notFound')"
      :actions="[{ label: t('common.back'), to: '/items', icon: 'i-lucide-arrow-left' }]"
      variant="naked"
    />

    <div v-else-if="!item && status === 'pending'" class="space-y-4">
      <USkeleton class="h-36 w-full rounded-xl" />
      <ListSkeleton :rows="5" />
    </div>

    <div v-else-if="item" class="space-y-6">
      <!-- Summary -->
      <UCard>
        <div class="flex flex-col gap-5 lg:flex-row lg:items-start">
          <ItemThumb :item="item" size="xl" :alt="ln(item)" class="self-start" />
          <div class="min-w-0 flex-1 space-y-2">
            <div class="flex flex-wrap items-center gap-2">
              <UBadge color="neutral" variant="subtle" :icon="category?.icon" :label="ln(category)" />
              <StatusBadge v-if="item.type === 'consumable'" kind="stock" :value="item.stockLevel" />
              <UBadge v-if="item.trackBatch" color="neutral" variant="outline" icon="i-lucide-layers" :label="t('items.batchTracked')" />
            </div>
            <p class="text-sm text-muted">
              {{ item.nameAr === ln(item) ? item.nameEn : item.nameAr }}
            </p>
            <dl class="grid grid-cols-2 gap-x-6 gap-y-2 pt-1 text-sm sm:flex sm:flex-wrap sm:gap-x-10">
              <div>
                <dt class="text-xs text-muted">
                  {{ t('items.sku') }}
                </dt>
                <dd class="ltr-nums font-medium text-highlighted">
                  {{ item.sku }}
                </dd>
              </div>
              <div>
                <dt class="text-xs text-muted">
                  {{ t('items.barcode') }}
                </dt>
                <dd class="ltr-nums font-medium text-highlighted">
                  {{ item.barcode }}
                </dd>
              </div>
              <div>
                <dt class="text-xs text-muted">
                  {{ t('items.unitCost') }}
                </dt>
                <dd class="font-medium whitespace-nowrap text-highlighted">
                  {{ fmt.money(item.unitCost) }} / {{ unit }}
                </dd>
              </div>
              <div>
                <dt class="text-xs text-muted">
                  {{ t('items.minStock') }}
                </dt>
                <dd class="font-medium text-highlighted">
                  {{ fmt.number(item.minStock) }} {{ unit }}
                </dd>
              </div>
            </dl>
          </div>

          <div class="grid grid-cols-2 gap-3 lg:w-80">
            <div class="rounded-lg bg-elevated/60 p-3">
              <p class="text-xs text-muted">
                {{ isEquipment ? t('items.availableUnits') : t('items.onHand') }}
              </p>
              <p class="mt-1 text-2xl font-semibold tabular-nums text-highlighted">
                <template v-if="item.equipment">
                  {{ fmt.number(item.equipment.available) }}<span class="text-base text-muted"> / {{ fmt.number(item.equipment.total) }}</span>
                </template>
                <template v-else>
                  {{ fmt.number(item.onHand) }}
                </template>
              </p>
              <p class="text-xs text-muted">
                {{ unit }}
              </p>
            </div>
            <div class="rounded-lg bg-elevated/60 p-3">
              <p class="text-xs text-muted">
                {{ isEquipment ? t('items.assetValue') : t('items.value') }}
              </p>
              <p class="mt-1 text-lg font-semibold tabular-nums text-highlighted">
                {{ fmt.money(item.stockValue) }}
              </p>
              <p v-if="item.nearestExpiry" class="text-xs text-muted">
                {{ t('items.nearestExpiry') }}: {{ fmt.day(item.nearestExpiry, 'short') }}
              </p>
            </div>
          </div>
        </div>
      </UCard>

      <UTabs v-model="activeTab" :items="tabs" :unmount-on-hide="false" variant="link" class="w-full">
        <!-- Batches in FEFO order -->
        <template #batches>
          <ListSkeleton v-if="batchesStatus === 'pending' && batches.length === 0" :rows="3" />
          <UEmpty v-else-if="batches.length === 0" icon="i-lucide-layers" :title="t('items.noBatches')" variant="naked" class="py-10" />
          <ul v-else class="divide-y divide-default rounded-lg border border-default">
            <li v-for="(b, i) in orderedBatches" :key="b.id" class="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3">
              <div class="min-w-0 flex-1">
                <p class="flex flex-wrap items-center gap-2">
                  <span class="ltr-nums font-medium text-highlighted">{{ t('items.lot') }} {{ b.lotNumber }}</span>
                  <UBadge v-if="i === 0 && b.expiryStatus !== 'expired'" color="primary" variant="soft" size="xs" :label="t('issue.fefoFirst')" />
                  <StatusBadge v-if="b.expiryStatus !== 'ok'" kind="expiry" :value="b.expiryStatus" size="xs" />
                </p>
                <p class="mt-0.5 text-xs text-muted">
                  {{ t('items.received') }} {{ fmt.date(b.receivedDate) }}
                  · {{ t('items.expires') }} {{ b.expiryDate ? fmt.day(b.expiryDate) : '—' }}
                  <template v-if="b.daysToExpiry !== null">
                    ({{ b.daysToExpiry < 0 ? t('items.daysAgo', { n: fmt.number(-b.daysToExpiry) }) : t('items.daysLeft', { n: fmt.number(b.daysToExpiry) }) }})
                  </template>
                  · {{ fmt.money(b.costPerUnit) }}
                </p>
              </div>
              <p class="text-end">
                <span class="text-lg font-semibold tabular-nums text-highlighted">{{ fmt.number(b.onHand) }}</span>
                <span class="ms-1 text-xs text-muted">{{ unit }}</span>
              </p>
              <UButton
                v-if="b.expiryStatus === 'expired' && can('stock.adjust')"
                color="error"
                variant="soft"
                size="sm"
                icon="i-lucide-trash-2"
                :label="t('items.writeOff')"
                :loading="writingOff === b.id"
                @click="writeOff(b)"
              />
            </li>
          </ul>
        </template>

        <template #movements>
          <ListSkeleton v-if="movementsStatus === 'pending' && movements.length === 0" :rows="5" />
          <UEmpty v-else-if="movements.length === 0" icon="i-lucide-history" :title="t('items.noMovements')" variant="naked" class="py-10" />
          <MovementList v-else :movements="movements" :batches="batches" hide-item />
        </template>

        <template #units>
          <UEmpty
            v-if="units.length === 0"
            icon="i-lucide-stethoscope"
            :title="t('items.noUnits')"
            :description="can('items.manage') ? t('items.noUnitsDesc') : undefined"
            :actions="can('items.manage') ? [{ label: t('items.addUnit'), icon: 'i-lucide-plus', onClick: addUnit }] : []"
            variant="naked"
            class="py-10"
          />
          <ul v-else class="divide-y divide-default rounded-lg border border-default">
            <li v-for="u in units" :key="u.id" class="flex items-center hover:bg-elevated/50">
              <NuxtLink :to="`/equipment/${u.id}`" class="flex min-w-0 flex-1 items-center gap-3 py-3 ps-4" :class="can('items.manage') ? 'pe-1' : 'pe-4'">
                <div class="min-w-0 flex-1">
                  <p class="ltr-nums font-medium text-highlighted">
                    {{ u.assetTag }}
                  </p>
                  <p class="text-xs text-muted">
                    <span class="ltr-nums">{{ u.serialNumber }}</span>
                    <template v-if="u.currentHolderId">
                      · {{ ln(lookups.user(u.currentHolderId)) }}
                    </template>
                  </p>
                </div>
                <OverdueBadge v-if="u.isOverdue" />
                <StatusBadge kind="equipment" :value="u.status" />
                <DirIcon v-if="!can('items.manage')" name="i-lucide-chevron-right" class="size-4 text-dimmed" />
              </NuxtLink>
              <UButton
                v-if="can('items.manage')"
                color="neutral"
                variant="ghost"
                size="sm"
                icon="i-lucide-pencil"
                :aria-label="`${t('equipment.editUnit')} ${u.assetTag}`"
                class="me-2"
                @click="editUnit(u)"
              />
            </li>
          </ul>
        </template>
      </UTabs>
    </div>
  </AppPage>
</template>
