<script setup lang="ts">
const { groups, footer } = useNavigation()
const { isRtl } = useAppLocale()
const session = useSessionStore()
const isDentist = computed(() => session.role === 'dentist')
</script>

<template>
  <UDashboardGroup storage="local" storage-key="mysmile-dashboard">
    <UDashboardSidebar
      id="main-sidebar"
      collapsible
      :menu="{ side: isRtl ? 'right' : 'left' }"
      class="bg-elevated/25"
      :ui="{ footer: 'lg:border-t lg:border-default' }"
    >
      <template #header="{ collapsed }">
        <AppLogo :collapsed="collapsed" />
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
