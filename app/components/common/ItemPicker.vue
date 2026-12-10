<script setup lang="ts">
import type { Id, ItemListDto } from '~/types'

/** Searchable item selector (Arabic + English name, SKU, barcode) showing stock on hand. */
const model = defineModel<Id | undefined>()
const props = withDefaults(defineProps<{
  items: ItemListDto[]
  placeholder?: string
  loading?: boolean
  /** Ids already used elsewhere (shown disabled). */
  exclude?: Id[]
  size?: 'sm' | 'md' | 'lg'
}>(), { size: 'md' })

const { t } = useI18n()
const { ln } = useLocalized()
const fmt = useFormat()

const byId = computed(() => new Map(props.items.map(i => [i.id, i])))
const options = computed(() => props.items.map(i => ({
  label: ln(i),
  value: i.id,
  description: `${i.sku} · ${fmt.qty(i.onHand, i.unit)}`,
  sku: i.sku,
  barcode: i.barcode,
  nameAr: i.nameAr,
  nameEn: i.nameEn,
  disabled: props.exclude?.includes(i.id) ?? false,
})))
</script>

<template>
  <USelectMenu
    v-model="model"
    :items="options"
    value-key="value"
    :filter-fields="['label', 'sku', 'barcode', 'nameAr', 'nameEn']"
    :placeholder="props.placeholder ?? t('items.pick')"
    :search-input="{ placeholder: t('items.searchPlaceholder') }"
    :loading="props.loading"
    :size="props.size"
    icon="i-lucide-package-search"
    class="w-full"
    :ui="{ itemDescription: 'text-xs ltr-nums', content: 'min-w-72' }"
  >
    <template #item-leading="{ item }">
      <ItemThumb :item="byId.get(item.value)" size="xs" />
    </template>
  </USelectMenu>
</template>
