<script setup lang="ts">
import type { SupplierListDto } from '~/types'
import SupplierFormModal from '~/components/purchasing/SupplierFormModal.vue'

definePageMeta({ roles: ['owner', 'storekeeper'] })

const { t, te } = useI18n()
const { ln } = useLocalized()
const fmt = useFormat()
const notify = useNotify()
const confirm = useConfirm()
const { can, isReadOnly } = usePermissions()
const formModal = useOverlay().create(SupplierFormModal)

const search = ref('')
const { data: suppliers, status, refresh } = useAsyncData(
  'suppliers',
  () => suppliersService.getSuppliers({ search: search.value }),
  { watch: [search], default: () => [] as SupplierListDto[] },
)
const loading = computed(() => status.value === 'pending' && suppliers.value.length === 0)
const cityName = (c: string) => (c && te(`cities.${c}`) ? t(`cities.${c}`) : c)

async function openForm(supplier?: SupplierListDto) {
  const saved = await formModal.open({ supplier }).result
  if (saved) await refresh()
}

async function remove(s: SupplierListDto) {
  if (s.totalOrders > 0) {
    notify.info(t('suppliers.cannotDelete'), t('suppliers.cannotDeleteDesc', { n: fmt.number(s.totalOrders) }))
    return
  }
  const ok = await confirm({
    title: t('suppliers.deleteTitle', { name: ln(s) }),
    description: t('suppliers.deleteDesc'),
    confirmLabel: t('common.delete'),
    color: 'error',
    icon: 'i-lucide-trash-2',
  })
  if (!ok) return
  try {
    await suppliersService.deleteSupplier(s.id)
    notify.success(t('suppliers.deleted', { name: ln(s) }))
    await refresh()
  }
  catch (e) {
    notify.error(e)
  }
}

const menu = (s: SupplierListDto) => [
  [
    { label: t('suppliers.viewOrders'), icon: 'i-lucide-shopping-cart', to: `/purchase-orders?supplier=${s.id}&tab=all` },
    ...(can('po.manage') ? [{ label: t('suppliers.newOrder'), icon: 'i-lucide-file-plus', to: `/purchase-orders/new?supplier=${s.id}` }] : []),
  ],
  ...(can('suppliers.manage')
    ? [[
        { label: t('common.edit'), icon: 'i-lucide-pencil', onSelect: () => openForm(s) },
        { label: t('common.delete'), icon: 'i-lucide-trash-2', color: 'error' as const, onSelect: () => remove(s) },
      ]]
    : []),
]
</script>

<template>
  <AppPage :title="t('nav.suppliers')" :read-only="isReadOnly">
    <template v-if="can('suppliers.manage')" #actions>
      <UButton icon="i-lucide-plus" :aria-label="t('suppliers.new')" @click="openForm()">
        <span class="hidden sm:inline">{{ t('suppliers.new') }}</span>
      </UButton>
    </template>
    <template #toolbar>
      <UDashboardToolbar class="py-2">
        <SearchInput v-model="search" :placeholder="t('suppliers.searchPlaceholder')" />
      </UDashboardToolbar>
    </template>

    <div v-if="loading" class="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
      <USkeleton v-for="i in 3" :key="i" class="h-52 rounded-lg" />
    </div>

    <UEmpty
      v-else-if="suppliers.length === 0"
      icon="i-lucide-truck"
      :title="search ? t('common.noResults') : t('suppliers.none')"
      :actions="!search && can('suppliers.manage') ? [{ label: t('suppliers.new'), icon: 'i-lucide-plus', onClick: () => openForm() }] : []"
      variant="naked"
      class="py-12"
    />

    <ul v-else class="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
      <li v-for="s in suppliers" :key="s.id">
        <UCard class="h-full" :ui="{ body: 'flex h-full flex-col gap-3' }">
          <div class="flex items-start gap-3">
            <div class="flex size-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
              <UIcon name="i-lucide-truck" class="size-5" />
            </div>
            <div class="min-w-0 flex-1">
              <p class="font-semibold text-highlighted">
                {{ ln(s) }}
              </p>
              <p class="truncate text-xs text-muted">
                {{ s.nameAr === ln(s) ? s.nameEn : s.nameAr }}
              </p>
            </div>
            <UDropdownMenu :items="menu(s)" :content="{ align: 'end' }">
              <UButton color="neutral" variant="ghost" size="sm" icon="i-lucide-ellipsis-vertical" :aria-label="t('common.more')" />
            </UDropdownMenu>
          </div>

          <dl class="space-y-1.5 text-sm">
            <div v-if="s.contactPerson" class="flex items-center gap-2 text-toned">
              <UIcon name="i-lucide-user-round" class="size-4 shrink-0 text-dimmed" />
              <bdi class="min-w-0 truncate">{{ s.contactPerson }}</bdi>
              <span v-if="s.city" class="shrink-0 whitespace-nowrap text-dimmed">· {{ cityName(s.city) }}</span>
            </div>
            <a v-if="s.phone" :href="`tel:${s.phone.replace(/\s/g, '')}`" class="flex items-center gap-2 text-toned hover:text-primary">
              <UIcon name="i-lucide-phone" class="size-4 shrink-0 text-dimmed" />
              <bdi dir="ltr">{{ s.phone }}</bdi>
            </a>
            <a v-if="s.email" :href="`mailto:${s.email}`" class="flex items-center gap-2 text-toned hover:text-primary">
              <UIcon name="i-lucide-mail" class="size-4 shrink-0 text-dimmed" />
              <bdi dir="ltr" class="truncate">{{ s.email }}</bdi>
            </a>
            <div v-if="s.vatNumber" class="flex items-center gap-2 text-toned">
              <UIcon name="i-lucide-receipt" class="size-4 shrink-0 text-dimmed" />
              <span class="text-xs text-muted">{{ t('suppliers.vat') }}</span>
              <span class="ltr-nums">{{ s.vatNumber }}</span>
            </div>
          </dl>

          <div class="mt-auto grid grid-cols-3 gap-2 border-t border-default pt-3 text-center">
            <div>
              <p class="text-xs text-muted">
                {{ t('suppliers.openOrders') }}
              </p>
              <p class="font-semibold text-highlighted">
                {{ fmt.number(s.openOrders) }}
              </p>
            </div>
            <div>
              <p class="text-xs text-muted">
                {{ t('suppliers.totalSpend') }}
              </p>
              <p class="font-semibold text-highlighted">
                {{ fmt.moneyCompact(s.totalSpend) }}
              </p>
            </div>
            <div>
              <p class="text-xs text-muted">
                {{ t('suppliers.lastOrder') }}
              </p>
              <p class="font-semibold text-highlighted">
                {{ s.lastOrderAt ? fmt.relative(s.lastOrderAt) : '—' }}
              </p>
            </div>
          </div>
        </UCard>
      </li>
    </ul>
  </AppPage>
</template>
