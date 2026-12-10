import type { LoginOptions, Role, User } from '~/types'
import { reseed } from '~/mocks/bootstrap'
import { useSessionStore } from '~/stores/session.store'
import { ApiError, currentUser, notFound, readDb, simulate } from './_client'
import { mediaService } from './media.service'

/**
 * Fake authentication. Later: POST /api/auth/login → { user, accessToken }.
 */
export const authService = {
  /** GET /api/auth/login-options — who can sign in on the demo login screen. */
  getLoginOptions(): Promise<LoginOptions> {
    return simulate(() => {
      const users = readDb().users.filter(u => u.isActive)
      const owner = users.find(u => u.role === 'owner')
      const storekeeper = users.find(u => u.role === 'storekeeper')
      if (!owner || !storekeeper) throw new ApiError(500, 'errors.unexpected')
      return { owner, storekeeper, dentists: users.filter(u => u.role === 'dentist') }
    })
  },

  /** POST /api/auth/login — demo sign-in as any user. */
  async signInAs(userId: string): Promise<User> {
    const user = await simulate(() => {
      const u = readDb().users.find(x => x.id === userId && x.isActive)
      if (!u) throw notFound('user')
      return u
    })
    useSessionStore().setUser(user)
    return user
  },

  /** POST /api/auth/logout */
  async signOut(): Promise<void> {
    useSessionStore().clear()
  },

  /** GET /api/auth/me */
  getCurrentUser(): Promise<User> {
    return simulate(() => currentUser())
  },

  /** GET /api/users?role= */
  getUsers(role?: Role): Promise<User[]> {
    return simulate(() => {
      currentUser()
      return readDb().users.filter(u => !role || u.role === role)
    })
  },

  /** POST /api/demo/reset — regenerate seed data (demo only). Keeps the same user signed in if they still exist. */
  async resetDemoData(): Promise<void> {
    const session = useSessionStore()
    const previous = session.user
    await simulate(() => reseed())
    mediaService.reset()
    useNotificationsStore().clear()
    if (previous) {
      const same = readDb().users.find(u => u.role === previous.role && u.nameEn === previous.nameEn)
      if (same) session.setUser({ ...same })
      else session.clear()
    }
  },
}
