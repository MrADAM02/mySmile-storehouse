<script setup lang="ts">
definePageMeta({ roles: ['storekeeper'] })
const { t } = useI18n()
</script>

<template>
  <AppPage :title="t('nav.directIssue')">
    <ComingSoon :phase="2" icon="i-lucide-hand-helping" />
  </AppPage>
</template>
