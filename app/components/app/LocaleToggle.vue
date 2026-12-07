<script setup lang="ts">
const { locale, toggle } = useAppLocale()
</script>

<template>
  <UTooltip :text="locale === 'ar' ? 'English' : 'العربية'">
    <UButton
      color="neutral"
      variant="ghost"
      icon="i-lucide-languages"
      :label="locale === 'ar' ? 'EN' : 'ع'"
      :aria-label="locale === 'ar' ? 'Switch to English' : 'التبديل إلى العربية'"
      class="font-semibold"
      @click="toggle"
    />
  </UTooltip>
</template>
