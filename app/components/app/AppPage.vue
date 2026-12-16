<script setup lang="ts">
/** Standard page shell: navbar (title, actions, language, theme, user) + scrollable body. */
const props = withDefaults(defineProps<{ title: string, id?: string, readOnly?: boolean, back?: string }>(), { id: 'main' })
const { t } = useI18n()
const session = useSessionStore()
const isDentist = computed(() => session.role === 'dentist')
useHead({ title: () => props.title })
</script>

<template>
  <UDashboardPanel :id="props.id">
    <template #header>
      <UDashboardNavbar :title="props.title" :toggle="!isDentist">
        <template #leading>
          <UDashboardSidebarCollapse v-if="!isDentist" class="hidden lg:inline-flex" />
          <AppLogo v-else-if="!props.back" :mark="false" class="lg:hidden" />
          <UButton v-if="props.back" :to="props.back" color="neutral" variant="ghost" icon="i-lucide-arrow-left" :aria-label="t('common.back')" />
        </template>
        <template #trailing>
          <UBadge v-if="props.readOnly" color="neutral" variant="subtle" icon="i-lucide-eye" :label="t('common.readOnly')" class="hidden sm:inline-flex" />
        </template>
        <template #right>
          <slot name="actions" />
          <NotificationBell />
          <LocaleToggle />
          <UColorModeButton class="hidden sm:inline-flex" />
          <UserMenu compact class="lg:hidden" />
        </template>
      </UDashboardNavbar>
      <slot name="toolbar" />
    </template>

    <template #body>
      <main id="content" tabindex="-1" class="outline-none" :class="isDentist ? 'pb-20 lg:pb-0' : ''">
        <slot />
      </main>
    </template>
  </UDashboardPanel>
</template>
