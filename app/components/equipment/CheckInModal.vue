<script setup lang="ts">
import type { EquipmentUnitDto, ReturnCondition } from '~/types'

/** Receives a unit back; the condition decides its next status. Closes with `true` once saved. */
const props = defineProps<{ unit: EquipmentUnitDto, itemName: string }>()
const emit = defineEmits<{ close: [saved: boolean] }>()

const { t } = useI18n()
const { ln } = useLocalized()
const fmt = useFormat()
const notify = useNotify()
const lookups = useLookups()

const CONDITIONS: ReturnCondition[] = ['good', 'needs_sterilization', 'needs_maintenance', 'damaged']
const condition = ref<ReturnCondition>('needs_sterilization')
const options = computed(() => CONDITIONS.map(c => ({ label: t(`returnCondition.${c}`), description: t(`checkin.next.${c}`), value: c })))
const note = ref('')
const noteRequired = computed(() => condition.value === 'damaged' || condition.value === 'needs_maintenance')
const saving = ref(false)
const attempted = ref(false)

async function save() {
  attempted.value = true
  if (noteRequired.value && !note.value.trim()) return
  saving.value = true
  try {
    await equipmentService.checkIn({ equipmentUnitId: props.unit.id, returnCondition: condition.value, note: note.value })
    notify.success(t('checkin.done', { tag: props.unit.assetTag }))
    emit('close', true)
  }
  catch (e) {
    notify.error(e)
  }
  finally {
    saving.value = false
  }
}
</script>

<template>
  <UModal :title="t('checkin.title', { tag: props.unit.assetTag })" :description="props.itemName" :ui="{ footer: 'justify-end' }" @update:open="(open: boolean) => !open && emit('close', false)">
    <template #body>
      <div class="space-y-4">
        <div class="flex items-center gap-3 rounded-lg bg-elevated/60 p-3 text-sm">
          <UserAvatar :user="lookups.user(props.unit.currentHolderId)" />
          <div class="min-w-0 flex-1">
            <p class="font-medium text-highlighted">
              {{ ln(lookups.user(props.unit.currentHolderId)) }}
            </p>
            <p v-if="props.unit.dueAt" class="text-xs" :class="props.unit.isOverdue ? 'text-error' : 'text-muted'">
              {{ t('equipment.due') }} {{ fmt.dateTime(props.unit.dueAt) }} ({{ fmt.relative(props.unit.dueAt) }})
            </p>
          </div>
          <OverdueBadge v-if="props.unit.isOverdue" size="xs" />
        </div>
        <UFormField :label="t('checkin.condition')" required>
          <URadioGroup v-model="condition" :items="options" value-key="value" variant="card" :ui="{ fieldset: 'grid gap-2 sm:grid-cols-2' }" />
        </UFormField>
        <UFormField :label="t('common.note')" :required="noteRequired" :error="attempted && noteRequired && !note.trim() ? t('errors.noteRequired') : undefined">
          <UTextarea v-model="note" :rows="2" autoresize class="w-full" :placeholder="t('checkin.notePlaceholder')" />
        </UFormField>
      </div>
    </template>
    <template #footer>
      <UButton color="neutral" variant="ghost" :label="t('common.cancel')" @click="emit('close', false)" />
      <UButton icon="i-lucide-log-in" :label="t('checkin.submit')" :loading="saving" @click="save" />
    </template>
  </UModal>
</template>
