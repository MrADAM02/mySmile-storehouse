<script setup lang="ts">
definePageMeta({ roles: ['storekeeper'] })
const { t } = useI18n()
const route = useRoute()
const id = String(route.params.id)

const { data: order, error } = useAsyncData(`po:${id}:edit`, () => purchasingService.getPurchaseOrderById(id))
const editable = computed(() => order.value?.status === 'draft' || order.value?.status === 'rejected')
</script>

<template>
  <AppPage :title="order ? t('purchaseOrders.editTitle', { number: order.number }) : t('purchaseOrders.new')" :back="`/purchase-orders/${id}`">
    <UEmpty v-if="error" icon="i-lucide-file-x" :title="t('errors.notFound')" variant="naked" />
    <ListSkeleton v-else-if="!order" :rows="5" />
    <UEmpty
      v-else-if="!editable"
      icon="i-lucide-lock"
      :title="t('purchaseOrders.notEditable')"
      :actions="[{ label: t('common.back'), to: `/purchase-orders/${id}`, icon: 'i-lucide-arrow-left' }]"
      variant="naked"
    />
    <template v-else>
      <UAlert
        v-if="order.status === 'rejected' && order.rejectionReason"
        class="mb-4"
        color="error"
        variant="subtle"
        icon="i-lucide-circle-x"
        :title="t('purchaseOrders.rejectedBecause')"
        :description="order.rejectionReason"
      />
      <PurchaseOrderForm :order="order" />
    </template>
  </AppPage>
</template>
