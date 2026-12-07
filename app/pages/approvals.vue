<script setup lang="ts">
definePageMeta({ roles: ['owner'] })
const { t } = useI18n()
</script>

<template>
  <AppPage :title="t('nav.approvals')">
    <ComingSoon :phase="4" icon="i-lucide-badge-check" />
  </AppPage>
</template>
