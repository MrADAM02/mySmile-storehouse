<script setup lang="ts">
definePageMeta({ roles: ['dentist'] })
const { t } = useI18n()
</script>

<template>
  <AppPage :title="t('nav.myConsumption')">
    <ComingSoon :phase="3" icon="i-lucide-chart-pie" />
  </AppPage>
</template>
