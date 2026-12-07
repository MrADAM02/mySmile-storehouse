<script setup lang="ts">
import type { Numerals } from '~/stores/settings.store'

const { t } = useI18n()
const fmt = useFormat()
const settings = useSettingsStore()
const colorMode = useColorMode()
const { locale, set: setLocale } = useAppLocale()
const { busy, resetDemoData } = useAuthActions()

const languageItems = [
  { label: 'العربية', value: 'ar' },
  { label: 'English', value: 'en' },
]
const numeralItems = computed(() => [
  { label: t('settings.numeralsLatn'), value: 'latn' },
  { label: t('settings.numeralsArab'), value: 'arab' },
])
const themeItems = computed(() => [
  { label: t('userMenu.light'), value: 'light', icon: 'i-lucide-sun' },
  { label: t('userMenu.dark'), value: 'dark', icon: 'i-lucide-moon' },
  { label: t('userMenu.system'), value: 'system', icon: 'i-lucide-monitor' },
])

const language = computed({ get: () => locale.value, set: v => setLocale(v) })
const numerals = computed({ get: () => settings.numerals, set: (v: Numerals) => { settings.numerals = v } })
const theme = computed({ get: () => colorMode.preference, set: (v: string) => { colorMode.preference = v } })

const sample = computed(() => `${fmt.money(12345.5)} · ${fmt.date(new Date())}`)
</script>

<template>
  <AppPage :title="t('settings.title')">
    <div class="mx-auto max-w-2xl space-y-6">
      <UCard>
        <template #header>
          <p class="font-semibold text-highlighted">
            {{ t('settings.appearance') }}
          </p>
        </template>
        <div class="space-y-5">
          <UFormField :label="t('settings.language')">
            <URadioGroup v-model="language" :items="languageItems" orientation="horizontal" variant="card" indicator="hidden" />
          </UFormField>
          <UFormField :label="t('settings.numerals')" :help="`${t('settings.preview')}: ${sample}`">
            <URadioGroup v-model="numerals" :items="numeralItems" orientation="horizontal" variant="card" indicator="hidden" />
          </UFormField>
          <UFormField :label="t('settings.theme')">
            <URadioGroup v-model="theme" :items="themeItems" orientation="horizontal" variant="card" indicator="hidden" />
          </UFormField>
        </div>
      </UCard>

      <UCard>
        <template #header>
          <p class="font-semibold text-highlighted">
            {{ t('settings.demoData') }}
          </p>
          <p class="mt-1 text-sm text-muted">
            {{ t('settings.demoDataDesc') }}
          </p>
        </template>
        <UButton
          color="error"
          variant="soft"
          icon="i-lucide-rotate-ccw"
          :label="t('settings.resetDemo')"
          :loading="busy"
          @click="resetDemoData"
        />
      </UCard>
    </div>
  </AppPage>
</template>
