<script setup lang="ts">
const { groups, footer } = useNavigation()
const { isRtl } = useAppLocale()
const session = useSessionStore()
const isDentist = computed(() => session.role === 'dentist')
const { t } = useI18n()
</script>

<template>
  <!-- Keyboard users can jump past the sidebar straight to the page. -->
  <a
    href="#content"
    class="sr-only focus:not-sr-only focus:fixed focus:start-3 focus:top-3 focus:z-100 focus:rounded-md focus:bg-primary focus:px-3 focus:py-2 focus:text-sm focus:font-medium focus:text-inverted"
  >{{ t('common.skipToContent') }}</a>
  <!-- Sidebar width in rem, not the default % of the window: on a 1280px laptop 15% was too narrow
       for English labels such as "Dentist comparison". -->
  <UDashboardGroup storage="local" storage-key="ebtisamaty-dashboard" unit="rem">
    <UDashboardSidebar
      id="main-sidebar"
      collapsible
      :default-size="14"
      :min-size="14"
      :max-size="14"
      :menu="{ side: isRtl ? 'right' : 'left' }"
      :ui="{ root: 'navy-surface border-e-0', content: 'navy-surface', footer: 'lg:border-t lg:border-default' }"
    >
      <template #header="{ collapsed }">
        <AppLogo :variant="collapsed ? 'icon' : 'wordmark'" tone="white" :subtitle="!collapsed" />
      </template>

      <template #default="{ collapsed }">
        <template v-for="(group, i) in groups" :key="i">
          <USeparator v-if="i > 0" class="my-1" />
          <UNavigationMenu :collapsed="collapsed" :items="group" orientation="vertical" tooltip popover />
        </template>
        <UNavigationMenu :collapsed="collapsed" :items="footer" orientation="vertical" tooltip class="mt-auto" />
      </template>

      <template #footer="{ collapsed }">
        <UserMenu :collapsed="collapsed" />
      </template>
    </UDashboardSidebar>

    <slot />
  </UDashboardGroup>

  <AppBottomNav v-if="isDentist" class="lg:hidden" />
</template>
