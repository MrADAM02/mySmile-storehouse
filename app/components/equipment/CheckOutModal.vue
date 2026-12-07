<script setup lang="ts">
import type { EquipmentUnitDto, Id } from '~/types'

/** Lends an available unit to a dentist until a due time. Closes with `true` once saved. */
const props = defineProps<{ unit: EquipmentUnitDto, itemName: string, dentistId?: Id }>()
const emit = defineEmits<{ close: [saved: boolean] }>()

const { t } = useI18n()
const { ln } = useLocalized()
const fmt = useFormat()
const notify = useNotify()
const lookups = useLookups()

type Preset = '4h' | 'eod' | '1d' | '3d' | '7d'
const HOURS: Record<Exclude<Preset, 'eod'>, number> = { '4h': 4, '1d': 24, '3d': 72, '7d': 168 }

function dueFor(preset: Preset, now = new Date()): Date {
  if (preset === 'eod') {
    const d = new Date(now)
    d.setHours(21, 0, 0, 0)
    return d
  }
  return new Date(now.getTime() + HOURS[preset] * 3_600_000)
}

const eodPassed = new Date().getHours() >= 20
const presets = computed(() => (['4h', 'eod', '1d', '3d', '7d'] as Preset[])
  .filter(p => p !== 'eod' || !eodPassed)
  .map(p => ({ label: t(`checkout.presets.${p}`), value: p })))

const dentistId = ref<Id | undefined>(props.dentistId)
const preset = ref<Preset>(eodPassed ? '1d' : 'eod')
const due = computed(() => dueFor(preset.value))
const note = ref('')
const saving = ref(false)
const attempted = ref(false)

async function save() {
  attempted.value = true
  if (!dentistId.value) return
  saving.value = true
  try {
    await equipmentService.checkOut({ equipmentUnitId: props.unit.id, dentistId: dentistId.value, dueAt: dueFor(preset.value).toISOString(), note: note.value })
    notify.success(t('checkout.done', { tag: props.unit.assetTag, name: ln(lookups.user(dentistId.value)) }))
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
  <UModal :title="t('checkout.title', { tag: props.unit.assetTag })" :description="props.itemName" :ui="{ footer: 'justify-end' }" @update:open="(open: boolean) => !open && emit('close', false)">
    <template #body>
      <div class="space-y-4">
        <UFormField :label="t('directIssue.dentist')" required :error="attempted && !dentistId ? t('directIssue.dentistRequired') : undefined">
          <DentistPicker v-model="dentistId" :dentists="lookups.dentists.value" />
        </UFormField>
        <UFormField :label="t('checkout.dueIn')" :help="t('checkout.dueAt', { date: fmt.dateTime(due) })">
          <div class="flex flex-wrap gap-2">
            <UButton
              v-for="p in presets"
              :key="p.value"
              size="sm"
              :color="preset === p.value ? 'primary' : 'neutral'"
              :variant="preset === p.value ? 'solid' : 'outline'"
              :label="p.label"
              @click="preset = p.value"
            />
          </div>
        </UFormField>
        <UFormField :label="t('common.note')">
          <UTextarea v-model="note" :rows="2" autoresize class="w-full" :placeholder="t('checkout.notePlaceholder')" />
        </UFormField>
      </div>
    </template>
    <template #footer>
      <UButton color="neutral" variant="ghost" :label="t('common.cancel')" @click="emit('close', false)" />
      <UButton icon="i-lucide-log-out" :label="t('checkout.submit')" :loading="saving" @click="save" />
    </template>
  </UModal>
</template>
