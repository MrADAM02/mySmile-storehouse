<script setup lang="ts">
definePageMeta({ roles: ['owner'] })
const { t } = useI18n()
</script>

<template>
  <AppPage :title="t('nav.reports')">
    <ComingSoon :phase="5" icon="i-lucide-chart-column" />
  </AppPage>
</template>
