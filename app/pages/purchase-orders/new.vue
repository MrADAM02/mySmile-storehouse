<script setup lang="ts">
definePageMeta({ roles: ['storekeeper'] })
const { t } = useI18n()
const route = useRoute()
</script>

<template>
  <AppPage :title="t('purchaseOrders.new')" back="/purchase-orders">
    <PurchaseOrderForm :default-supplier-id="route.query.supplier ? String(route.query.supplier) : undefined" />
  </AppPage>
</template>
