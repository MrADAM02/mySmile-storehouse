<script setup lang="ts">
definePageMeta({ roles: ['dentist'] })
const { t } = useI18n()
</script>

<template>
  <AppPage :title="t('nav.newRequest')">
    <ComingSoon :phase="3" icon="i-lucide-circle-plus" />
  </AppPage>
</template>
