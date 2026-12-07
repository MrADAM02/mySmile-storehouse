<script setup lang="ts">
definePageMeta({ roles: ['owner', 'storekeeper'] })
const { t } = useI18n()
</script>

<template>
  <AppPage :title="t('nav.movements')">
    <ComingSoon :phase="5" icon="i-lucide-history" />
  </AppPage>
</template>
