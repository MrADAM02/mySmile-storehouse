import PromptDialog from '~/components/common/PromptDialog.vue'
import type { UiColor } from '~/utils/constants'

export interface PromptOptions {
  title: string
  description?: string
  label?: string
  placeholder?: string
  confirmLabel?: string
  color?: UiColor
  required?: boolean
  initial?: string
}

/** Promise-based text prompt: resolves to the entered text, or null when cancelled. */
export function usePrompt() {
  const overlay = useOverlay()
  const modal = overlay.create(PromptDialog)
  return async (options: PromptOptions): Promise<string | null> => (await modal.open(options).result) ?? null
}
