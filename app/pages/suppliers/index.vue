<script setup lang="ts">
definePageMeta({ roles: ['owner', 'storekeeper'] })
const { t } = useI18n()
</script>

<template>
  <AppPage :title="t('nav.suppliers')">
    <ComingSoon :phase="4" icon="i-lucide-truck" />
  </AppPage>
</template>
