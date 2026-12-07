<script setup lang="ts">
definePageMeta({ roles: ['owner', 'storekeeper'] })

const { t } = useI18n()
const { ln } = useLocalized()
const fmt = useFormat()
const session = useSessionStore()
const lookups = useLookups()

const isOwner = computed(() => session.role === 'owner')
const { data: summary, status } = useAsyncData('dashboard-summary', () => reportsService.getDashboardSummary())
const loading = computed(() => status.value === 'pending' && !summary.value)
</script>

<template>
  <AppPage :title="isOwner ? t('dashboard.ownerTitle') : t('dashboard.title')">
    <div class="space-y-6">
      <p class="text-lg font-semibold text-highlighted">
        {{ t('dashboard.greeting', { name: ln(session.user) }) }}
      </p>

      <div class="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          :label="t('dashboard.pendingRequests')"
          :value="fmt.number(summary?.pendingRequests ?? 0)"
          icon="i-lucide-inbox"
          color="warning"
          to="/requests"
          :loading="loading"
        />
        <KpiCard
          :label="t('dashboard.lowStock')"
          :value="fmt.number(summary?.lowStockItems.length ?? 0)"
          icon="i-lucide-triangle-alert"
          color="error"
          to="/items"
          :loading="loading"
        />
        <KpiCard
          :label="t('dashboard.expiring30')"
          :value="fmt.number(summary?.expiring.d30.length ?? 0)"
          :hint="summary?.expiring.expired.length ? `${t('dashboard.expired')}: ${fmt.number(summary.expiring.expired.length)}` : undefined"
          icon="i-lucide-calendar-clock"
          color="warning"
          :loading="loading"
        />
        <KpiCard
          :label="t('dashboard.overdueEquipment')"
          :value="fmt.number(summary?.overdueEquipment.length ?? 0)"
          icon="i-lucide-alarm-clock"
          color="error"
          to="/equipment"
          :loading="loading"
        />
        <KpiCard
          :label="t('dashboard.stockValue')"
          :value="fmt.money(summary?.stockValue ?? 0)"
          icon="i-lucide-wallet"
          color="primary"
          :loading="loading"
        />
        <KpiCard
          :label="t('dashboard.waste30')"
          :value="fmt.money(summary?.wasteValue30d ?? 0)"
          icon="i-lucide-trash-2"
          color="neutral"
          :loading="loading"
        />
        <KpiCard
          :label="t('dashboard.todaysMovements')"
          :value="fmt.number(summary?.todaysMovements.length ?? 0)"
          icon="i-lucide-arrow-left-right"
          color="info"
          to="/movements"
          :loading="loading"
        />
        <KpiCard
          :label="t('dashboard.pendingApprovals')"
          :value="fmt.number(summary?.pendingPoApprovals ?? 0)"
          icon="i-lucide-badge-check"
          color="secondary"
          :to="isOwner ? '/approvals' : '/purchase-orders'"
          :loading="loading"
        />
      </div>

      <div v-if="summary" class="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <UCard :ui="{ body: 'p-0 sm:p-0' }">
          <template #header>
            <p class="font-semibold text-highlighted">
              {{ t('dashboard.lowStock') }}
            </p>
          </template>
          <ul class="divide-y divide-default">
            <li v-for="item in summary.lowStockItems" :key="item.id" class="flex items-center justify-between gap-3 px-4 py-3">
              <div class="min-w-0">
                <p class="truncate text-sm font-medium text-highlighted">
                  {{ ln(item) }}
                </p>
                <p class="text-xs text-muted">
                  <span class="ltr-nums">{{ item.sku }}</span> · {{ fmt.number(item.onHand) }} / {{ fmt.number(item.minStock) }} {{ t(`units.${item.unit}`) }}
                </p>
              </div>
              <StatusBadge kind="stock" :value="item.stockLevel" />
            </li>
          </ul>
        </UCard>

        <UCard :ui="{ body: 'p-0 sm:p-0' }">
          <template #header>
            <p class="font-semibold text-highlighted">
              {{ t('dashboard.expiring30') }}
            </p>
          </template>
          <ul class="divide-y divide-default">
            <li v-for="b in [...summary.expiring.expired, ...summary.expiring.d30]" :key="b.id" class="flex items-center justify-between gap-3 px-4 py-3">
              <div class="min-w-0">
                <p class="truncate text-sm font-medium text-highlighted">
                  {{ ln(lookups.item(b.itemId)) }}
                </p>
                <p class="text-xs text-muted">
                  <span class="ltr-nums">{{ b.lotNumber }}</span> · {{ fmt.number(b.onHand) }} · {{ b.expiryDate ? fmt.day(b.expiryDate) : '' }}
                </p>
              </div>
              <StatusBadge kind="expiry" :value="b.expiryStatus" />
            </li>
          </ul>
        </UCard>
      </div>

      <UAlert
        color="neutral"
        variant="subtle"
        icon="i-lucide-info"
        :description="t('dashboard.phaseNote')"
      />
    </div>
  </AppPage>
</template>
