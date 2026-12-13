<script setup lang="ts">
import type { IssueRequest, IssueRequestStatus } from '~/types'

definePageMeta({ roles: ['owner', 'storekeeper'] })

type Tab = 'pending' | 'approved' | 'issued' | 'closed' | 'all'
const TAB_STATUSES: Record<Tab, IssueRequestStatus[] | undefined> = {
  pending: ['pending'],
  approved: ['approved'],
  issued: ['issued'],
  closed: ['rejected', 'cancelled'],
  all: undefined,
}

const { t, locale } = useI18n()
const { ln } = useLocalized()
const fmt = useFormat()
const route = useRoute()
const router = useRouter()
const lookups = useLookups()
const { isReadOnly } = usePermissions()

const tab = ref<Tab>((route.query.tab as Tab) in TAB_STATUSES ? (route.query.tab as Tab) : 'pending')
const search = ref(String(route.query.q ?? ''))
watch([tab, search], () => router.replace({ query: { tab: tab.value === 'pending' ? undefined : tab.value, q: search.value || undefined } }))

// One fetch for all requests; tabs/search filter on the client (cheap, and gives tab counts).
const { data: requests, status } = useAsyncData('issue-requests', () => issuesService.getIssueRequests(), { default: () => [] as IssueRequest[] })
const loading = computed(() => status.value === 'pending' && requests.value.length === 0)

const counts = computed(() => {
  const c: Record<Tab, number> = { pending: 0, approved: 0, issued: 0, closed: 0, all: requests.value.length }
  for (const r of requests.value) {
    if (r.status === 'pending') c.pending++
    else if (r.status === 'approved') c.approved++
    else if (r.status === 'issued') c.issued++
    else c.closed++
  }
  return c
})

const tabs = computed(() => (['pending', 'approved', 'issued', 'closed', 'all'] as Tab[]).map(v => ({
  label: t(`requests.tabs.${v}`),
  value: v,
  badge: v === 'pending' || v === 'approved' ? { label: fmt.number(counts.value[v]), color: v === 'pending' ? 'warning' as const : 'info' as const, variant: 'subtle' as const } : undefined,
})))

// Pending and Ready are queues: the request that has waited longest comes first.
// The other tabs are history, newest first (the order the service returns).
const QUEUE_TABS: Tab[] = ['pending', 'approved']
const oldestFirst = computed(() => QUEUE_TABS.includes(tab.value))

const filtered = computed(() => {
  const statuses = TAB_STATUSES[tab.value]
  const q = search.value.trim().toLowerCase()
  const list = requests.value.filter((r) => {
    if (statuses && !statuses.includes(r.status)) return false
    if (!q) return true
    const d = lookups.user(r.dentistId)
    return [r.number, d?.nameAr, d?.nameEn].some(f => f?.toLowerCase().includes(q))
  })
  return oldestFirst.value ? [...list].sort((a, b) => a.requestedAt.localeCompare(b.requestedAt)) : list
})

// Long history: render in pages.
const PAGE = 30
const shown = ref(PAGE)
watch([tab, search], () => { shown.value = PAGE })
const visible = computed(() => filtered.value.slice(0, shown.value))

function linesSummary(r: IssueRequest): string {
  const names = r.lines.slice(0, 2).map(l => ln(lookups.item(l.itemId))).filter(Boolean)
  const more = r.lines.length - names.length
  const joined = names.join(locale.value === 'ar' ? '، ' : ', ')
  return more > 0 ? `${joined} ${t('requests.andMore', { n: fmt.number(more) })}` : joined
}
</script>

<template>
  <AppPage :title="t('nav.requests')" :read-only="isReadOnly">
    <template #toolbar>
      <UDashboardToolbar class="flex-wrap gap-2 py-2" :ui="{ right: 'w-full flex-wrap sm:w-auto sm:flex-nowrap' }">
        <template #left>
          <UTabs v-model="tab" :items="tabs" :content="false" size="sm" variant="link" class="tabs-scroll max-w-full" />
        </template>
        <template #right>
          <SearchInput v-model="search" :placeholder="t('requests.searchPlaceholder')" />
        </template>
      </UDashboardToolbar>
    </template>

    <ListSkeleton v-if="loading" :rows="8" avatar />

    <UEmpty
      v-else-if="filtered.length === 0"
      :icon="tab === 'pending' ? 'i-lucide-inbox' : 'i-lucide-search-x'"
      :title="tab === 'pending' && !search ? t('requests.emptyPending') : t('common.noResults')"
      :description="tab === 'pending' && !search ? t('requests.emptyPendingDesc') : undefined"
      variant="naked"
      class="py-12"
    />

    <template v-else>
      <p v-if="oldestFirst" class="mb-2 flex items-center gap-1.5 text-xs text-muted">
        <UIcon name="i-lucide-arrow-down-narrow-wide" class="size-3.5" />
        {{ t('requests.oldestFirst') }}
      </p>
      <ul class="divide-y divide-default rounded-lg border border-default">
        <li v-for="r in visible" :key="r.id">
          <NuxtLink :to="`/requests/${r.id}`" class="flex items-center gap-3 px-3 py-3 hover:bg-elevated/50 sm:px-4">
            <UserAvatar :user="lookups.user(r.dentistId)" size="md" />
            <div class="min-w-0 flex-1">
              <p class="flex flex-wrap items-center gap-x-2 text-sm">
                <span class="font-medium text-highlighted">{{ ln(lookups.user(r.dentistId)) }}</span>
                <span class="ltr-nums text-xs text-dimmed">{{ r.number }}</span>
              </p>
              <p class="truncate text-xs text-muted">
                {{ t('requests.lines', { n: fmt.number(r.lines.length) }, r.lines.length) }} · {{ linesSummary(r) }}
              </p>
              <p v-if="r.note" class="mt-0.5 truncate text-xs text-toned">
                “{{ r.note }}”
              </p>
            </div>
            <div class="flex shrink-0 flex-col items-end gap-1">
              <StatusBadge kind="request" :value="r.status" size="xs" />
              <WaitTime :at="r.requestedAt" :waiting="r.status === 'pending'" />
            </div>
            <DirIcon name="i-lucide-chevron-right" class="hidden size-4 shrink-0 text-dimmed sm:block" />
          </NuxtLink>
        </li>
      </ul>
      <div v-if="filtered.length > shown" class="pt-4 text-center">
        <UButton color="neutral" variant="soft" :label="t('common.showMore', { n: fmt.number(filtered.length - shown) })" @click="shown += PAGE" />
      </div>
    </template>
  </AppPage>
</template>
