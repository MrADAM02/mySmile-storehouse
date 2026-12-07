<script setup lang="ts">
definePageMeta({ roles: ['owner', 'storekeeper'] })
const { t } = useI18n()
</script>

<template>
  <AppPage :title="t('nav.purchaseOrders')">
    <ComingSoon :phase="4" icon="i-lucide-shopping-cart" />
  </AppPage>
</template>
