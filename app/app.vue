<script setup lang="ts">
import { ar, en } from '@nuxt/ui/locale'

const { locale, dir } = useAppLocale()

useHead({
  titleTemplate: title => (title ? `${title} · ابتسامتي Ebtisamaty` : 'ابتسامتي | Ebtisamaty'),
  htmlAttrs: {
    lang: () => (locale.value === 'ar' ? 'ar-SA' : 'en'),
    dir: () => dir.value,
  },
})

const uiLocale = computed(() => (locale.value === 'ar' ? ar : en))
</script>

<template>
  <UApp :locale="uiLocale" :toaster="{ position: 'top-center', duration: 3500 }">
    <NuxtLayout>
      <NuxtPage />
    </NuxtLayout>
  </UApp>
</template>
