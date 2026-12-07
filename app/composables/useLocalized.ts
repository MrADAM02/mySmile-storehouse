import type { Localized } from '~/types'

/** Picks nameAr / nameEn for the active locale. */
export function useLocalized() {
  const { locale } = useI18n()
  function ln(entity: Localized | null | undefined): string {
    if (!entity) return ''
    return locale.value === 'ar' ? entity.nameAr : entity.nameEn
  }
  return { ln }
}
