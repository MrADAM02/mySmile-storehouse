/**
 * Fake-auth guard: unauthenticated → /login; role not allowed by `definePageMeta({ roles })` → role home.
 */
export default defineNuxtRouteMiddleware((to) => {
  const session = useSessionStore()
  const user = session.user

  if (to.path === '/login') {
    return user ? navigateTo(homeForRole(user.role), { replace: true }) : undefined
  }
  if (!user) return navigateTo('/login', { replace: true })

  if (to.path === '/') return navigateTo(homeForRole(user.role), { replace: true })

  const roles = to.meta.roles
  if (roles && !roles.includes(user.role)) return navigateTo(homeForRole(user.role), { replace: true })
})
