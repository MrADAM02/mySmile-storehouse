<script setup lang="ts">
import type { PurchaseOrderDto, SupplierListDto } from '~/types'
import { PO_APPROVAL_THRESHOLD } from '~/utils/constants'

definePageMeta({ roles: ['owner'] })

const { t, locale } = useI18n()
const { ln } = useLocalized()
const fmt = useFormat()
const lookups = useLookups()
const decisions = usePoDecisions()

const { data: pending, status, refresh } = useAsyncData(
  'approvals:pending',
  () => purchasingService.getPurchaseOrders({ status: 'pending_approval' }),
  { default: () => [] as PurchaseOrderDto[] },
)
// Recently decided by a person (auto-approved orders have no approver).
const { data: decided, refresh: refreshDecided } = useAsyncData(
  'approvals:decided',
  async () => (await purchasingService.getPurchaseOrders())
    .filter(p => p.approvedBy && p.approvedAt)
    .sort((a, b) => b.approvedAt!.localeCompare(a.approvedAt!))
    .slice(0, 8),
  { default: () => [] as PurchaseOrderDto[] },
)
const { data: suppliers } = useAsyncData('approvals:suppliers', () => suppliersService.getSuppliers(), { default: () => [] as SupplierListDto[] })
const supplierOf = (id: string) => suppliers.value.find(s => s.id === id)
const pendingTotal = computed(() => pending.value.reduce((s, p) => s + p.total, 0))

function linesSummary(p: PurchaseOrderDto): string {
  const names = p.lines.slice(0, 3).map(l => ln(lookups.item(l.itemId))).filter(Boolean)
  const more = p.lines.length - names.length
  const joined = names.join(locale.value === 'ar' ? '، ' : ', ')
  return more > 0 ? `${joined} ${t('requests.andMore', { n: fmt.number(more) })}` : joined
}

async function decide(po: PurchaseOrderDto, kind: 'approve' | 'reject') {
  const changed = kind === 'approve' ? await decisions.approve(po) : await decisions.reject(po)
  if (changed) await Promise.all([refresh(), refreshDecided()])
}
</script>

<template>
  <AppPage :title="t('nav.approvals')">
    <div class="mx-auto max-w-3xl space-y-6">
      <p class="text-sm text-muted">
        {{ t('approvals.intro', { amount: fmt.money(PO_APPROVAL_THRESHOLD) }) }}
      </p>

      <section class="space-y-3">
        <div class="flex items-baseline justify-between gap-2">
          <h2 class="font-semibold text-highlighted">
            {{ t('approvals.waiting') }}
          </h2>
          <span v-if="pending.length" class="text-sm text-muted">{{ t('approvals.waitingTotal', { n: fmt.number(pending.length), amount: fmt.money(pendingTotal) }, pending.length) }}</span>
        </div>

        <ListSkeleton v-if="status === 'pending' && pending.length === 0" :rows="2" />
        <UEmpty
          v-else-if="pending.length === 0"
          icon="i-lucide-badge-check"
          :title="t('approvals.none')"
          :description="t('approvals.noneDesc')"
          variant="naked"
          class="rounded-lg border border-dashed border-default py-10"
        />
        <ul v-else class="space-y-3">
          <li v-for="p in pending" :key="p.id">
            <UCard class="ring-1 ring-warning/30">
              <div class="flex flex-wrap items-start gap-3">
                <div class="min-w-0 flex-1">
                  <NuxtLink :to="`/purchase-orders/${p.id}`" class="ltr-nums font-semibold text-highlighted hover:underline">
                    {{ p.number }}
                  </NuxtLink>
                  <p class="text-sm text-toned">
                    {{ ln(supplierOf(p.supplierId)) }}
                  </p>
                </div>
                <div class="text-end">
                  <p class="text-xl font-semibold text-highlighted">
                    {{ fmt.money(p.total) }}
                  </p>
                  <p class="text-xs text-muted">
                    {{ t('approvals.beforeVat', { amount: fmt.money(p.subtotal) }) }}
                  </p>
                </div>
              </div>
              <p class="mt-2 text-sm text-muted">
                {{ t('requests.lines', { n: fmt.number(p.lines.length) }, p.lines.length) }} · {{ linesSummary(p) }}
              </p>
              <p class="mt-1 text-xs text-dimmed">
                {{ t('approvals.requestedBy', { name: ln(lookups.user(p.createdBy)) }) }} · {{ p.submittedAt ? fmt.relative(p.submittedAt) : '' }}
              </p>
              <p v-if="p.notes" class="mt-2 rounded-md bg-elevated/50 px-3 py-2 text-sm text-toned">
                {{ p.notes }}
              </p>
              <div class="mt-3 flex flex-wrap justify-end gap-2">
                <UButton :to="`/purchase-orders/${p.id}`" color="neutral" variant="ghost" :label="t('approvals.details')" />
                <UButton color="error" variant="soft" icon="i-lucide-x" :label="t('requests.reject')" :disabled="decisions.busy.value === p.id" @click="decide(p, 'reject')" />
                <UButton color="success" icon="i-lucide-check" :label="t('approvals.approve')" :loading="decisions.busy.value === p.id" @click="decide(p, 'approve')" />
              </div>
            </UCard>
          </li>
        </ul>
      </section>

      <section v-if="decided.length" class="space-y-2">
        <h2 class="font-semibold text-highlighted">
          {{ t('approvals.recent') }}
        </h2>
        <ul class="divide-y divide-default rounded-lg border border-default">
          <li v-for="p in decided" :key="p.id">
            <!-- Phones: number over supplier, amount over status — so the supplier name isn't squeezed to "…". -->
            <NuxtLink :to="`/purchase-orders/${p.id}`" class="flex items-center gap-3 px-4 py-3 text-sm hover:bg-elevated/50">
              <p class="flex min-w-0 flex-1 flex-wrap items-baseline gap-x-3">
                <span class="ltr-nums font-medium text-highlighted">{{ p.number }}</span>
                <span class="max-w-full truncate text-toned">{{ ln(supplierOf(p.supplierId)) }}</span>
              </p>
              <div class="flex shrink-0 flex-col items-end gap-1 sm:flex-row sm:items-center sm:gap-3">
                <span class="tabular-nums text-highlighted">{{ fmt.money(p.total) }}</span>
                <span class="flex items-center gap-2">
                  <UBadge
                    :color="p.status === 'rejected' ? 'error' : 'success'"
                    variant="subtle"
                    size="sm"
                    :icon="p.status === 'rejected' ? 'i-lucide-x' : 'i-lucide-check'"
                    :label="p.status === 'rejected' ? t('status.po.rejected') : t('approvals.approvedLabel')"
                  />
                  <span class="text-xs text-dimmed">{{ fmt.relative(p.approvedAt!) }}</span>
                </span>
              </div>
            </NuxtLink>
          </li>
        </ul>
      </section>
    </div>
  </AppPage>
</template>
