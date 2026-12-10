<script setup lang="ts">
import type { Id, ImageChange } from '~/types'
import { toSquareThumbnail } from '~/utils/image'

const props = defineProps<{
  /** Category currently chosen in the form: its illustration is the fallback. */
  categoryId: Id
  /** The item's saved photo, if any. */
  imageUrl: string | null
}>()
const model = defineModel<ImageChange>({ required: true })

const { t } = useI18n()
const notify = useNotify()

const input = ref<HTMLInputElement | null>(null)
const processing = ref(false)
const preview = ref<string | null>(null)

watch(model, (change, _, onCleanup) => {
  if (change.kind !== 'new') {
    preview.value = null
    return
  }
  const url = URL.createObjectURL(change.blob)
  preview.value = url
  onCleanup(() => URL.revokeObjectURL(url))
}, { immediate: true })

const shownUrl = computed(() => {
  if (model.value.kind === 'remove') return null
  if (model.value.kind === 'new') return preview.value
  return props.imageUrl
})
const hasPhoto = computed(() => !!shownUrl.value)

async function onPick(e: Event) {
  const file = (e.target as HTMLInputElement).files?.[0]
  ;(e.target as HTMLInputElement).value = '' // picking the same file again still fires change
  if (!file) return
  processing.value = true
  try {
    model.value = { kind: 'new', blob: await toSquareThumbnail(file) }
  }
  catch (err) {
    notify.warning(t(err instanceof Error && err.message.startsWith('errors.') ? err.message : 'errors.imageInvalid'))
  }
  finally {
    processing.value = false
  }
}

function remove() {
  model.value = props.imageUrl ? { kind: 'remove' } : { kind: 'keep' }
}
</script>

<template>
  <div class="flex items-center gap-4">
    <!-- A blob: preview resolves as-is; the saved photo goes through ItemThumb's resolver. -->
    <span v-if="model.kind === 'new' && preview" class="inline-block size-28 shrink-0 overflow-hidden rounded-2xl bg-elevated ring-1 ring-default sm:size-32">
      <img :src="preview" alt="" class="size-full object-cover">
    </span>
    <ItemThumb v-else :item="{ categoryId: props.categoryId, imageUrl: shownUrl }" size="xl" />

    <div class="min-w-0 space-y-2">
      <div class="flex flex-wrap gap-2">
        <UButton
          color="neutral"
          variant="outline"
          size="sm"
          icon="i-lucide-camera"
          :label="hasPhoto ? t('items.photoChange') : t('items.photoAdd')"
          :loading="processing"
          @click="input?.click()"
        />
        <UButton
          v-if="hasPhoto"
          color="neutral"
          variant="ghost"
          size="sm"
          icon="i-lucide-trash-2"
          :label="t('items.photoRemove')"
          @click="remove"
        />
      </div>
      <p class="text-xs text-muted">
        {{ hasPhoto ? t('items.photoHint') : t('items.photoDefault') }}
      </p>
      <!-- No `capture`: phones offer camera *or* gallery. -->
      <input ref="input" type="file" accept="image/*" class="sr-only" tabindex="-1" aria-hidden="true" @change="onPick">
    </div>
  </div>
</template>
