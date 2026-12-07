import type { AppLocale } from '~/stores/settings.store'

/** Current locale + direction, and a persisted way to switch it. */
export function useAppLocale() {
  const { locale, setLocale } = useI18n()
  const settings = useSettingsStore()

  const current = computed(() => locale.value as AppLocale)
  const dir = computed<'rtl' | 'ltr'>(() => (current.value === 'ar' ? 'rtl' : 'ltr'))
  const isRtl = computed(() => dir.value === 'rtl')

  async function set(next: AppLocale) {
    settings.locale = next
    await setLocale(next)
  }

  return { locale: current, dir, isRtl, set, toggle: () => set(current.value === 'ar' ? 'en' : 'ar') }
}
