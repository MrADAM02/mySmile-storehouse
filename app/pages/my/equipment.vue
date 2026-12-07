<script setup lang="ts">
definePageMeta({ roles: ['dentist'] })
const { t } = useI18n()
</script>

<template>
  <AppPage :title="t('nav.myEquipment')">
    <ComingSoon :phase="3" icon="i-lucide-stethoscope" />
  </AppPage>
</template>
