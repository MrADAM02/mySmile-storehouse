<script setup lang="ts">
definePageMeta({ roles: ['storekeeper'] })
const { t } = useI18n()
</script>

<template>
  <AppPage :title="t('nav.adjustments')">
    <ComingSoon :phase="2" icon="i-lucide-sliders-horizontal" />
  </AppPage>
</template>
