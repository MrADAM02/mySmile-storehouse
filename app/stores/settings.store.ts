import { defineStore } from 'pinia'

export type AppLocale = 'ar' | 'en'
/** Digits used when formatting numbers in Arabic: Western (123) or Arabic-Indic (١٢٣). */
export type Numerals = 'latn' | 'arab'

export const useSettingsStore = defineStore('settings', {
  state: () => ({
    locale: 'ar' as AppLocale,
    numerals: 'latn' as Numerals,
  }),
  persist: true,
})
