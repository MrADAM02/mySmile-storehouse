<script setup lang="ts">
definePageMeta({ roles: ['owner', 'storekeeper'] })
const { t } = useI18n()
</script>

<template>
  <AppPage :title="t('nav.items')">
    <ComingSoon :phase="2" icon="i-lucide-package" />
  </AppPage>
</template>
