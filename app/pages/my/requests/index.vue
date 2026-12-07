<script setup lang="ts">
definePageMeta({ roles: ['dentist'] })
const { t } = useI18n()
</script>

<template>
  <AppPage :title="t('nav.myRequests')">
    <ComingSoon :phase="3" icon="i-lucide-clipboard-list" />
  </AppPage>
</template>
