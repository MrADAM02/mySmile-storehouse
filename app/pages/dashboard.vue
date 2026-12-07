<script setup lang="ts">
definePageMeta({ roles: ['owner', 'storekeeper'] })

const { t } = useI18n()
const { ln } = useLocalized()
const fmt = useFormat()
const session = useSessionStore()

const isOwner = computed(() => session.role === 'owner')
const { data: summary, status } = useAsyncData('dashboard-summary', () => reportsService.getDashboardSummary())
const loading = computed(() => status.value === 'pending' && !summary.value)
const today = computed(() => new Intl.DateTimeFormat(fmt.tag.value, { weekday: 'long', day: 'numeric', month: 'long' }).format(new Date()))
</script>

<template>
  <AppPage :title="isOwner ? t('dashboard.ownerTitle') : t('dashboard.title')">
    <div class="space-y-6">
      <div>
        <p class="text-lg font-semibold text-highlighted">
          {{ t('dashboard.greeting', { name: ln(session.user) }) }}
        </p>
        <p class="text-sm text-muted">
          {{ today }}
        </p>
      </div>
      <OwnerDashboard v-if="isOwner" :summary="summary ?? null" :loading="loading" />
      <StorekeeperDashboard v-else :summary="summary ?? null" :loading="loading" />
    </div>
  </AppPage>
</template>
