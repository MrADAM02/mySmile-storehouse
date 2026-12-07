<script setup lang="ts">
import type { IssueRequest } from '~/types'

definePageMeta({ roles: ['dentist'] })

type Tab = 'open' | 'all'

const { t, locale } = useI18n()
const { ln } = useLocalized()
const fmt = useFormat()
const route = useRoute()
const router = useRouter()
const lookups = useLookups()

const tab = ref<Tab>(route.query.tab === 'all' ? 'all' : 'open')
watch(tab, v => router.replace({ query: { tab: v === 'open' ? undefined : v } }))

const { data: requests, status } = useAsyncData('my-requests', () => issuesService.getIssueRequests(), { default: () => [] as IssueRequest[] })
const loading = computed(() => status.value === 'pending' && requests.value.length === 0)

const isOpen = (r: IssueRequest) => r.status === 'pending' || r.status === 'approved'
const openCount = computed(() => requests.value.filter(isOpen).length)
const tabs = computed(() => [
  { label: t('myRequests.tabs.open'), value: 'open', badge: openCount.value ? { label: fmt.number(openCount.value), color: 'primary' as const, variant: 'subtle' as const } : undefined },
  { label: t('myRequests.tabs.all'), value: 'all' },
])
const visibleAll = computed(() => (tab.value === 'open' ? requests.value.filter(isOpen) : requests.value))

const PAGE = 20
const shown = ref(PAGE)
watch(tab, () => { shown.value = PAGE })
const visible = computed(() => visibleAll.value.slice(0, shown.value))

function linesSummary(r: IssueRequest): string {
  const names = r.lines.slice(0, 2).map(l => ln(lookups.item(l.itemId))).filter(Boolean)
  const more = r.lines.length - names.length
  const joined = names.join(locale.value === 'ar' ? '، ' : ', ')
  return more > 0 ? `${joined} ${t('requests.andMore', { n: fmt.number(more) })}` : joined
}
</script>

<template>
  <AppPage :title="t('nav.myRequests')">
    <template #actions>
      <UButton to="/my/request" icon="i-lucide-plus" :label="t('nav.newRequest')" class="hidden sm:inline-flex" />
    </template>

    <UTabs v-model="tab" :items="tabs" :content="false" class="mb-4 w-full sm:w-80" />

    <ListSkeleton v-if="loading" :rows="5" />

    <UEmpty
      v-else-if="visibleAll.length === 0"
      icon="i-lucide-clipboard-list"
      :title="tab === 'open' ? t('myRequests.noOpen') : t('myRequests.none')"
      :description="t('myRequests.noneDesc')"
      :actions="[{ label: t('nav.newRequest'), icon: 'i-lucide-plus', to: '/my/request' }]"
      variant="naked"
      class="py-12"
    />

    <template v-else>
      <ul class="space-y-3">
        <li v-for="r in visible" :key="r.id">
          <NuxtLink
            :to="`/my/requests/${r.id}`"
            class="block rounded-lg border p-3 transition-colors hover:bg-elevated/50 sm:p-4"
            :class="r.status === 'approved' ? 'border-info/50 bg-info/5' : 'border-default'"
          >
            <div class="flex items-center gap-2">
              <span class="ltr-nums text-sm font-semibold text-highlighted">{{ r.number }}</span>
              <span class="text-xs text-dimmed">· {{ fmt.relative(r.requestedAt) }}</span>
              <StatusBadge kind="request" :value="r.status" size="sm" class="ms-auto" />
            </div>
            <p class="mt-1.5 truncate text-sm text-toned">
              {{ linesSummary(r) }}
            </p>
            <p v-if="r.status === 'approved'" class="mt-1.5 flex items-center gap-1.5 text-xs font-medium text-info">
              <UIcon name="i-lucide-package-check" class="size-4" />
              {{ t('myRequests.readyHint') }}
            </p>
            <p v-else-if="r.status === 'rejected' && r.rejectionReason" class="mt-1.5 truncate text-xs text-error">
              {{ r.rejectionReason }}
            </p>
          </NuxtLink>
        </li>
      </ul>
      <div v-if="visibleAll.length > shown" class="pt-4 text-center">
        <UButton color="neutral" variant="soft" :label="t('common.showMore', { n: fmt.number(visibleAll.length - shown) })" @click="shown += PAGE" />
      </div>
    </template>
  </AppPage>
</template>
