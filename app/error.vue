<script setup lang="ts">
import type { NuxtError } from '#app'

const props = defineProps<{ error: NuxtError }>()
const { t } = useI18n()
</script>

<template>
  <UApp>
    <div class="flex min-h-dvh flex-col items-center justify-center gap-6 p-6 text-center">
      <AppLogo variant="full" />
      <UEmpty
        icon="i-lucide-map-pin-off"
        :title="props.error.statusCode === 404 ? t('errors.pageNotFound') : t('errors.title')"
        :description="props.error.statusCode === 404 ? undefined : props.error.message"
        :actions="[{ label: t('errors.backHome'), icon: 'i-lucide-house', onClick: () => clearError({ redirect: '/' }) }]"
        variant="naked"
      />
    </div>
  </UApp>
</template>
