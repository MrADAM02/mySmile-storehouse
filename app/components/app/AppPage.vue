<script setup lang="ts">
/** Standard page shell: navbar (title, actions, language, theme, user) + scrollable body. */
const props = withDefaults(defineProps<{ title: string, id?: string, readOnly?: boolean }>(), { id: 'main' })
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
          <AppLogo v-else collapsed class="lg:hidden" />
        </template>
        <template #trailing>
          <UBadge v-if="props.readOnly" color="neutral" variant="subtle" icon="i-lucide-eye" :label="t('common.readOnly')" class="hidden sm:inline-flex" />
        </template>
        <template #right>
          <slot name="actions" />
          <LocaleToggle />
          <UColorModeButton class="hidden sm:inline-flex" />
          <UserMenu compact class="lg:hidden" />
        </template>
      </UDashboardNavbar>
      <slot name="toolbar" />
    </template>

    <template #body>
      <div :class="isDentist ? 'pb-20 lg:pb-0' : ''">
        <slot />
      </div>
    </template>
  </UDashboardPanel>
</template>
