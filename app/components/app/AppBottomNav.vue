<script setup lang="ts">
/** Mobile bottom navigation for dentists. */
const { groups } = useNavigation()
const route = useRoute()
const { t } = useI18n()
const links = computed(() => [
  ...(groups.value[0] ?? []),
  { label: t('nav.settings'), icon: 'i-lucide-settings', to: '/settings' },
])
const isActive = (to: unknown) => typeof to === 'string' && (route.path === to || route.path.startsWith(`${to}/`))
</script>

<template>
  <nav class="safe-bottom fixed inset-x-0 bottom-0 z-40 border-t border-default bg-default/95 backdrop-blur" :aria-label="t('nav.menu')">
    <ul class="mx-auto grid max-w-lg grid-cols-5">
      <li v-for="link in links" :key="String(link.to)">
        <NuxtLink
          :to="link.to"
          class="flex flex-col items-center gap-0.5 px-1 py-2 text-[11px] font-medium transition-colors"
          :class="isActive(link.to) ? 'text-primary' : 'text-muted hover:text-default'"
        >
          <UIcon :name="String(link.icon)" class="size-6" />
          <span class="w-full truncate text-center">{{ link.label }}</span>
        </NuxtLink>
      </li>
    </ul>
  </nav>
</template>
