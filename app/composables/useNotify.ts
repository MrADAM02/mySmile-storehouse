import type { ButtonProps } from '@nuxt/ui'
import { isApiError } from '~/services/_client'

/** Toast helpers; errors from the service layer are translated by their `code`. */
export function useNotify() {
  const toast = useToast()
  const { t, te } = useI18n()

  return {
    /** `actions`: buttons inside the toast, e.g. "Print slip" right after an issue. */
    success(title: string, description?: string, actions?: ButtonProps[]) {
      toast.add({ title, description, color: 'success', icon: 'i-lucide-circle-check', actions, duration: actions?.length ? 10000 : undefined })
    },
    warning(title: string, description?: string) {
      toast.add({ title, description, color: 'warning', icon: 'i-lucide-triangle-alert' })
    },
    info(title: string, description?: string) {
      toast.add({ title, description, color: 'info', icon: 'i-lucide-info' })
    },
    error(error: unknown) {
      const code = isApiError(error) ? error.code : 'errors.unexpected'
      if (!isApiError(error)) console.error(error)
      toast.add({
        title: t('errors.title'),
        description: te(code) ? t(code) : t('errors.unexpected'),
        color: 'error',
        icon: 'i-lucide-circle-alert',
      })
    },
  }
}
