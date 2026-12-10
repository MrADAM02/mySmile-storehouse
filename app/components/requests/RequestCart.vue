<script setup lang="ts">
import type { ItemListDto } from '~/types'
import { MAX_REQUEST_QTY } from '~/utils/constants'

/** The request being built: lines with steppers, a note, and the send button. */
const props = defineProps<{ items: ItemListDto[], submitting?: boolean }>()
const emit = defineEmits<{ submit: [] }>()

const { t } = useI18n()
const { ln } = useLocalized()
const fmt = useFormat()
const draft = useRequestDraftStore()

const itemMap = computed(() => new Map(props.items.map(i => [i.id, i])))
const lines = computed(() => draft.lines.map(l => ({ ...l, item: itemMap.value.get(l.itemId) })))
</script>

<template>
  <div class="flex flex-col gap-4">
    <UEmpty
      v-if="draft.count === 0"
      icon="i-lucide-shopping-basket"
      :title="t('newRequest.emptyCart')"
      :description="t('newRequest.emptyCartDesc')"
      variant="naked"
      class="py-6"
    />

    <ul v-else class="divide-y divide-default">
      <li v-for="l in lines" :key="l.itemId" class="flex items-center gap-3 py-2.5">
        <ItemThumb :item="l.item" size="xs" />
        <div class="min-w-0 flex-1">
          <p class="text-sm font-medium text-highlighted">
            {{ l.item ? ln(l.item) : '…' }}
          </p>
          <p v-if="l.item && l.item.onHand < l.qty" class="text-xs text-warning">
            {{ l.item.onHand > 0 ? t('newRequest.onlyAvailable', { n: fmt.number(l.item.onHand) }) : t('newRequest.outOfStockNote') }}
          </p>
          <p v-else-if="l.item" class="text-xs text-muted">
            {{ t(`units.${l.item.unit}`) }}
          </p>
        </div>
        <UInputNumber
          :model-value="l.qty"
          :min="0"
          :max="MAX_REQUEST_QTY"
          size="sm"
          class="w-28"
          @update:model-value="(v: number | null) => draft.setQty(l.itemId, v ?? 0)"
        />
        <UButton color="neutral" variant="ghost" size="sm" icon="i-lucide-x" :aria-label="t('common.remove')" @click="draft.remove(l.itemId)" />
      </li>
    </ul>

    <UFormField :label="t('common.note')">
      <UTextarea v-model="draft.note" :rows="2" autoresize class="w-full" :placeholder="t('newRequest.notePlaceholder')" />
    </UFormField>

    <div class="flex items-center gap-2">
      <UButton
        v-if="draft.count > 0"
        color="neutral"
        variant="ghost"
        icon="i-lucide-trash-2"
        :label="t('newRequest.clear')"
        @click="draft.clear()"
      />
      <UButton
        class="ms-auto"
        size="lg"
        icon="i-lucide-send"
        :label="t('newRequest.send')"
        :loading="props.submitting"
        :disabled="draft.count === 0"
        @click="emit('submit')"
      />
    </div>
  </div>
</template>
