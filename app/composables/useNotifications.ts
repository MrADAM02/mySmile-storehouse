import type { AppNotification } from '~/types'

/** Key of the notification list; refresh it (with refreshNuxtData) after an action that changes it. */
export const NOTIFICATIONS_KEY = 'notifications'

export type NotificationRow = AppNotification & { unread: boolean }

/** The signed-in user's notifications with their read state. Fetched again on every page. */
export function useNotifications() {
  const session = useSessionStore()
  const store = useNotificationsStore()

  const { data, refresh, status } = useAsyncData(
    NOTIFICATIONS_KEY,
    async () => (session.user ? notificationsService.getNotifications() : []),
    { default: () => [] as AppNotification[], watch: [() => session.user?.id] },
  )

  // Drop read marks for notifications that are gone, once a fresh list has arrived.
  watch(data, (list) => {
    if (session.user && status.value === 'success') store.prune(session.user.id, list.map(n => n.id))
  })

  const rows = computed<NotificationRow[]>(() => {
    const read = new Set(session.user ? store.readByUser[session.user.id] ?? [] : [])
    return data.value.map(n => ({ ...n, unread: !read.has(n.id) }))
  })
  const unreadCount = computed(() => rows.value.filter(n => n.unread).length)

  function markRead(...ids: string[]) {
    if (session.user) store.markRead(session.user.id, ids)
  }
  function markAllRead() {
    markRead(...data.value.map(n => n.id))
  }

  return { rows, unreadCount, loading: computed(() => status.value === 'pending'), refresh, markRead, markAllRead }
}
