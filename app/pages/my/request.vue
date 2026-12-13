<script setup lang="ts">
import type { IssueRequest, ItemListDto, StockLevel } from '~/types'
import { MAX_REQUEST_QTY } from '~/utils/constants'

definePageMeta({ roles: ['dentist'] })

const { t } = useI18n()
const { ln } = useLocalized()
const fmt = useFormat()
const route = useRoute()
const router = useRouter()
const notify = useNotify()
const session = useSessionStore()
const lookups = useLookups()
const draft = useRequestDraftStore()
draft.ensureOwner(session.user!.id)

const { data: items, status } = useAsyncData(
  'my-request:items',
  () => itemsService.getItems({ type: 'consumable' }),
  { default: () => [] as ItemListDto[] },
)
const { data: myRequests } = useAsyncData('my-request:history', () => issuesService.getIssueRequests(), { default: () => [] as IssueRequest[] })

const search = ref('')
const categoryId = ref<string>('all')

const categories = computed(() => {
  const used = new Set(items.value.map(i => i.categoryId))
  return lookups.categories.value.filter(c => used.has(c.id))
})

const filtered = computed(() => {
  const q = search.value.trim().toLowerCase()
  return items.value.filter(i =>
    (categoryId.value === 'all' || i.categoryId === categoryId.value)
    && (!q || [i.nameAr, i.nameEn, i.sku, i.barcode].some(f => f.toLowerCase().includes(q))))
})

// "Frequently requested": the dentist's own most-requested items, for one-tap re-adding.
const frequent = computed(() => {
  const counts = new Map<string, number>()
  for (const r of myRequests.value) for (const l of r.lines) counts.set(l.itemId, (counts.get(l.itemId) ?? 0) + 1)
  return [...counts].sort((a, b) => b[1] - a[1]).slice(0, 6)
    .map(([id]) => items.value.find(i => i.id === id))
    .filter((i): i is ItemListDto => !!i)
})
const browsing = computed(() => !search.value && categoryId.value === 'all')

const AVAILABILITY: Record<StockLevel, { color: string, key: string }> = {
  ok: { color: 'bg-success', key: 'newRequest.availability.ok' },
  low: { color: 'bg-warning', key: 'newRequest.availability.low' },
  out: { color: 'bg-error', key: 'newRequest.availability.out' },
}

// "Request again": /my/request?from=<requestId> loads that request's lines into the draft.
watch(() => route.query.from, async (from) => {
  if (!from) return
  try {
    const source = await issuesService.getIssueRequestById(String(from))
    draft.load(source.lines.map(l => ({ itemId: l.itemId, qty: l.requestedQty })))
    notify.info(t('newRequest.loadedFrom', { number: source.number }))
  }
  catch (e) {
    notify.error(e)
  }
  router.replace({ query: {} })
}, { immediate: true })

const cartOpen = ref(false)
const submitting = ref(false)

async function submit() {
  if (draft.count === 0) return
  submitting.value = true
  try {
    const created = await issuesService.createIssueRequest({
      lines: draft.lines.map(l => ({ itemId: l.itemId, requestedQty: l.qty })),
      note: draft.note,
    })
    draft.clear()
    cartOpen.value = false
    notify.success(t('newRequest.sent', { number: created.number }), t('newRequest.sentDesc'))
    await navigateTo(`/my/requests/${created.id}`)
  }
  catch (e) {
    notify.error(e)
  }
  finally {
    submitting.value = false
  }
}
</script>

<template>
  <AppPage :title="t('nav.newRequest')">
    <div class="lg:grid lg:grid-cols-[minmax(0,1fr)_24rem] lg:items-start lg:gap-6">
      <!-- Catalog -->
      <section class="min-w-0 space-y-4">
        <SearchInput v-model="search" :placeholder="t('newRequest.searchPlaceholder')" size="xl" wide :delay="150" />

        <div class="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:px-0" role="tablist" :aria-label="t('items.category')">
          <UButton
            size="sm"
            :color="categoryId === 'all' ? 'primary' : 'neutral'"
            :variant="categoryId === 'all' ? 'solid' : 'outline'"
            :label="t('common.all')"
            class="shrink-0 rounded-full"
            role="tab"
            :aria-selected="categoryId === 'all'"
            @click="categoryId = 'all'"
          />
          <UButton
            v-for="c in categories"
            :key="c.id"
            size="sm"
            :color="categoryId === c.id ? 'primary' : 'neutral'"
            :variant="categoryId === c.id ? 'solid' : 'outline'"
            :icon="c.icon"
            :label="ln(c)"
            class="shrink-0 rounded-full"
            role="tab"
            :aria-selected="categoryId === c.id"
            @click="categoryId = c.id"
          />
        </div>

        <!-- One-tap re-add of usual items -->
        <div v-if="browsing && frequent.length" class="space-y-2">
          <h2 class="flex items-center gap-1.5 text-sm font-medium text-muted">
            <UIcon name="i-lucide-repeat" class="size-4" />
            {{ t('newRequest.frequent') }}
          </h2>
          <!-- One sideways-scrolling row on phones (like the categories), so the catalogue stays in view. -->
          <div class="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:px-0" data-testid="frequent-items">
            <UButton
              v-for="i in frequent"
              :key="i.id"
              size="sm"
              color="neutral"
              variant="soft"
              class="shrink-0"
              :icon="draft.qtyOf(i.id) ? 'i-lucide-check' : 'i-lucide-plus'"
              :label="draft.qtyOf(i.id) ? `${ln(i)} × ${fmt.number(draft.qtyOf(i.id))}` : ln(i)"
              @click="draft.add(i.id)"
            />
          </div>
        </div>

        <ListSkeleton v-if="status === 'pending' && items.length === 0" :rows="8" />
        <UEmpty
          v-else-if="filtered.length === 0"
          icon="i-lucide-package-search"
          :title="t('common.noResults')"
          :description="t('newRequest.noResultsDesc')"
          variant="naked"
          class="py-10"
        />
        <ul v-else class="divide-y divide-default rounded-lg border border-default">
          <li v-for="i in filtered" :key="i.id" class="flex items-center gap-3 px-3 py-2.5 sm:px-4" :class="draft.qtyOf(i.id) ? 'bg-primary/5' : ''">
            <ItemThumb :item="i" size="sm" />
            <div class="min-w-0 flex-1">
              <p class="text-sm font-medium text-highlighted">
                {{ ln(i) }}
              </p>
              <p class="mt-0.5 flex flex-wrap items-center gap-x-2 text-xs text-muted">
                <span class="ltr-nums">{{ i.sku }}</span>
                <span>· {{ t(`units.${i.unit}`) }}</span>
                <span class="inline-flex items-center gap-1">
                  <span class="size-1.5 rounded-full" :class="AVAILABILITY[i.stockLevel].color" />
                  {{ t(AVAILABILITY[i.stockLevel].key) }}
                </span>
              </p>
            </div>
            <UInputNumber
              v-if="draft.qtyOf(i.id)"
              :model-value="draft.qtyOf(i.id)"
              :min="0"
              :max="MAX_REQUEST_QTY"
              size="md"
              class="w-32"
              @update:model-value="(v: number | null) => draft.setQty(i.id, v ?? 0)"
            />
            <UButton
              v-else
              color="primary"
              variant="soft"
              icon="i-lucide-plus"
              :label="t('newRequest.add')"
              @click="draft.add(i.id)"
            />
          </li>
        </ul>
        <!-- room for the mobile cart bar -->
        <div v-if="draft.count" class="h-16 lg:hidden" />
      </section>

      <!-- Desktop: the request alongside the catalog -->
      <aside class="hidden lg:sticky lg:top-0 lg:block">
        <UCard>
          <template #header>
            <h2 class="flex items-center justify-between font-semibold text-highlighted">
              {{ t('newRequest.yourRequest') }}
              <UBadge v-if="draft.count" color="primary" variant="subtle" :label="t('newRequest.summary', { lines: fmt.number(draft.count), units: fmt.number(draft.units) })" />
            </h2>
          </template>
          <RequestCart :items="items" :submitting="submitting" @submit="submit" />
        </UCard>
      </aside>
    </div>

    <!-- Mobile: cart bar above the bottom navigation, opens a drawer -->
    <div v-if="draft.count" class="fixed inset-x-0 bottom-[calc(3.75rem+env(safe-area-inset-bottom))] z-30 px-3 pb-2 lg:hidden">
      <UButton
        block
        size="xl"
        class="justify-between shadow-lg"
        trailing-icon="i-lucide-chevron-up"
        :label="t('newRequest.review', { lines: fmt.number(draft.count), units: fmt.number(draft.units) })"
        @click="cartOpen = true"
      />
    </div>
    <UDrawer v-model:open="cartOpen" :title="t('newRequest.yourRequest')" class="lg:hidden">
      <template #body>
        <RequestCart :items="items" :submitting="submitting" @submit="submit" />
      </template>
    </UDrawer>
  </AppPage>
</template>
