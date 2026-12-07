<script setup lang="ts">
import type { Id, User } from '~/types'

/** Dentist selector with specialty as description. */
const model = defineModel<Id | undefined>()
const props = withDefaults(defineProps<{ dentists: User[], placeholder?: string, size?: 'sm' | 'md' | 'lg' }>(), { size: 'md' })
const { t } = useI18n()
const { ln } = useLocalized()

const options = computed(() => props.dentists.map(d => ({
  label: ln(d),
  value: d.id,
  description: d.specialty ? t(`specialty.${d.specialty}`) : undefined,
  nameAr: d.nameAr,
  nameEn: d.nameEn,
})))
</script>

<template>
  <USelectMenu
    v-model="model"
    :items="options"
    value-key="value"
    :filter-fields="['label', 'nameAr', 'nameEn']"
    :placeholder="props.placeholder ?? t('login.chooseDentist')"
    :search-input="{ placeholder: t('common.searchPlaceholder') }"
    :size="props.size"
    icon="i-lucide-user-round"
    class="w-full"
    :ui="{ itemDescription: 'text-xs' }"
  />
</template>
