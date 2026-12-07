import { ensureSeeded } from '~/mocks/bootstrap'
import { useDbStore } from '~/mocks/db.store'

/**
 * Client bootstrap (runs before the first navigation):
 * 1. load seed data on first visit, 2. drop a stale session, 3. restore the saved locale.
 */
export default defineNuxtPlugin({
  name: 'mysmile-bootstrap',
  async setup(nuxtApp) {
    ensureSeeded()

    const session = useSessionStore()
    if (session.user && !useDbStore().users.some(u => u.id === session.user?.id)) session.clear()

    const settings = useSettingsStore()
    if (nuxtApp.$i18n.locale.value !== settings.locale) await nuxtApp.$i18n.setLocale(settings.locale)
  },
})
