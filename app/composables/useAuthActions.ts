import type { Id } from '~/types'

/** Sign-in / role switching / demo reset — shared by the login page and the user menu. */
export function useAuthActions() {
  const { t } = useI18n()
  const notify = useNotify()
  const confirm = useConfirm()
  const { ln } = useLocalized()
  const busy = ref(false)

  async function signInAs(userId: Id, { switching = false } = {}) {
    busy.value = true
    try {
      const user = await authService.signInAs(userId)
      await navigateTo(homeForRole(user.role))
      await refreshNuxtData()
      notify.success(t(switching ? 'toast.roleSwitched' : 'toast.signedIn', { name: ln(user) }))
    }
    catch (e) {
      notify.error(e)
    }
    finally {
      busy.value = false
    }
  }

  async function signOut() {
    await authService.signOut()
    await navigateTo('/login')
    notify.info(t('toast.signedOut'))
  }

  async function resetDemoData() {
    const ok = await confirm({
      title: t('settings.resetConfirmTitle'),
      description: t('settings.resetConfirmDesc'),
      confirmLabel: t('settings.resetDemo'),
      color: 'error',
      icon: 'i-lucide-rotate-ccw',
    })
    if (!ok) return
    busy.value = true
    try {
      await authService.resetDemoData()
      const session = useSessionStore()
      if (!session.user) await navigateTo('/login')
      await refreshNuxtData()
      notify.success(t('settings.resetDone'))
    }
    catch (e) {
      notify.error(e)
    }
    finally {
      busy.value = false
    }
  }

  return { busy, signInAs, signOut, resetDemoData }
}
