import { ensureSeeded } from '~/mocks/bootstrap'
import { useDbStore } from '~/mocks/db.store'

/** Storage keys from before the Ebtisamaty rebrand (the app was called "mySmile"). */
function removeLegacyStorage() {
  try {
    for (const key of Object.keys(localStorage)) {
      if (key.startsWith('mysmile:') || key === 'mysmile-dashboard') localStorage.removeItem(key)
    }
  }
  catch { /* storage unavailable (private mode) — nothing to clean */ }
}

/**
 * Client bootstrap (runs before the first navigation):
 * 1. load seed data on first visit, 2. drop a stale session, 3. restore the saved locale.
 */
export default defineNuxtPlugin({
  name: 'ebtisamaty-bootstrap',
  async setup(nuxtApp) {
    removeLegacyStorage()
    ensureSeeded()

    const session = useSessionStore()
    if (session.user && !useDbStore().users.some(u => u.id === session.user?.id)) session.clear()

    const settings = useSettingsStore()
    if (nuxtApp.$i18n.locale.value !== settings.locale) await nuxtApp.$i18n.setLocale(settings.locale)
  },
})
