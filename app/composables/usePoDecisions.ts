import type { PurchaseOrderDto } from '~/types'

/** Owner decisions on purchase orders (detail page + approvals queue). Each resolves `true` when it changed something. */
export function usePoDecisions() {
  const { t } = useI18n()
  const notify = useNotify()
  const prompt = usePrompt()
  const busy = ref<string | null>(null)

  async function run(po: PurchaseOrderDto, fn: () => Promise<unknown>, success: string): Promise<boolean> {
    busy.value = po.id
    try {
      await fn()
      notify.success(success)
      await refreshNuxtData([PENDING_APPROVALS_KEY, NOTIFICATIONS_KEY])
      return true
    }
    catch (e) {
      notify.error(e)
      return false
    }
    finally {
      busy.value = null
    }
  }

  const approve = (po: PurchaseOrderDto) =>
    run(po, () => purchasingService.approvePurchaseOrder(po.id), t('approvals.approved', { number: po.number }))

  async function reject(po: PurchaseOrderDto): Promise<boolean> {
    const reason = await prompt({
      title: t('approvals.rejectTitle', { number: po.number }),
      description: t('approvals.rejectDesc'),
      label: t('requests.rejectReason'),
      placeholder: t('approvals.rejectPlaceholder'),
      confirmLabel: t('requests.reject'),
      color: 'error',
      required: true,
    })
    if (reason === null) return false
    return run(po, () => purchasingService.rejectPurchaseOrder(po.id, reason), t('approvals.rejected', { number: po.number }))
  }

  return { approve, reject, busy }
}
