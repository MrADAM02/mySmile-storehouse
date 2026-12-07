import { defineStore } from 'pinia'
import type { Role, User } from '~/types'

/** Who is "signed in" (fake auth). Later this will also hold the API access token. */
export const useSessionStore = defineStore('session', {
  state: () => ({
    user: null as User | null,
  }),
  getters: {
    isAuthenticated: (s): boolean => !!s.user,
    role: (s): Role | null => s.user?.role ?? null,
  },
  actions: {
    setUser(user: User) {
      this.user = user
    },
    clear() {
      this.user = null
    },
  },
  persist: true,
})
