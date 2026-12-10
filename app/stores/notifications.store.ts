import { defineStore } from 'pinia'
import type { Id } from '~/types'

/**
 * Which notifications each user has read, on this device. Notifications are worked out from the data
 * (see notificationsService), so only their ids are kept here. With a real API this moves server-side.
 */
export const useNotificationsStore = defineStore('notifications', {
  state: () => ({
    readByUser: {} as Record<Id, string[]>,
  }),
  actions: {
    markRead(userId: Id, ids: readonly string[]) {
      const read = new Set(this.readByUser[userId] ?? [])
      for (const id of ids) read.add(id)
      this.readByUser[userId] = [...read]
    },
    /** Forget ids that are no longer in the list, so the store does not grow forever. */
    prune(userId: Id, currentIds: readonly string[]) {
      const read = this.readByUser[userId]
      if (!read) return
      const current = new Set(currentIds)
      const kept = read.filter(id => current.has(id))
      if (kept.length !== read.length) this.readByUser[userId] = kept
    },
    clear() {
      this.readByUser = {}
    },
  },
  persist: true,
})
