import ConfirmDialog from '~/components/common/ConfirmDialog.vue'
import type { UiColor } from '~/utils/constants'

export interface ConfirmOptions {
  title: string
  description?: string
  confirmLabel?: string
  color?: UiColor
  icon?: string
}

/** Promise-based confirmation dialog: `if (await confirm({...})) …` */
export function useConfirm() {
  const overlay = useOverlay()
  const modal = overlay.create(ConfirmDialog)
  return async (options: ConfirmOptions): Promise<boolean> => !!(await modal.open(options).result)
}
