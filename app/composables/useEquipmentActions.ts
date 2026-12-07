import type { EquipmentStatus, EquipmentUnitDto } from '~/types'
import CheckInModal from '~/components/equipment/CheckInModal.vue'
import CheckOutModal from '~/components/equipment/CheckOutModal.vue'

type ManualStatus = Exclude<EquipmentStatus, 'checked_out'>

/** Equipment actions shared by the list and detail pages. Each resolves `true` when something changed. */
export function useEquipmentActions() {
  const { t } = useI18n()
  const { ln } = useLocalized()
  const notify = useNotify()
  const confirm = useConfirm()
  const lookups = useLookups()
  const { can } = usePermissions()
  const overlay = useOverlay()
  const checkOutModal = overlay.create(CheckOutModal)
  const checkInModal = overlay.create(CheckInModal)

  const itemName = (u: EquipmentUnitDto) => ln(lookups.item(u.itemId))

  async function checkOut(unit: EquipmentUnitDto): Promise<boolean> {
    return !!(await checkOutModal.open({ unit, itemName: itemName(unit) }).result)
  }

  async function checkIn(unit: EquipmentUnitDto): Promise<boolean> {
    return !!(await checkInModal.open({ unit, itemName: itemName(unit) }).result)
  }

  async function setStatus(unit: EquipmentUnitDto, status: ManualStatus): Promise<boolean> {
    if (status === 'lost' || status === 'maintenance') {
      const ok = await confirm({
        title: t(`equipment.confirm.${status}.title`, { tag: unit.assetTag }),
        description: t(`equipment.confirm.${status}.desc`),
        confirmLabel: t(`equipment.actions.${status}`),
        color: status === 'lost' ? 'error' : 'warning',
        icon: status === 'lost' ? 'i-lucide-search-x' : 'i-lucide-wrench',
      })
      if (!ok) return false
    }
    try {
      await equipmentService.setUnitStatus(unit.id, status)
      notify.success(t('equipment.statusChanged', { tag: unit.assetTag, status: t(`status.equipment.${status}`) }))
      return true
    }
    catch (e) {
      notify.error(e)
      return false
    }
  }

  /** Main action for a unit's current state (shown as a button). */
  function primaryAction(unit: EquipmentUnitDto) {
    if (!can('equipment.manage')) return null
    switch (unit.status) {
      case 'available': return { label: t('equipment.actions.checkOut'), icon: 'i-lucide-log-out', run: () => checkOut(unit) }
      case 'checked_out': return { label: t('equipment.actions.checkIn'), icon: 'i-lucide-log-in', run: () => checkIn(unit) }
      case 'sterilization':
      case 'maintenance': return { label: t('equipment.actions.available'), icon: 'i-lucide-circle-check', run: () => setStatus(unit, 'available') }
      default: return null
    }
  }

  /** Secondary status changes (dropdown). A checked-out unit must be checked in first. */
  function moreActions(unit: EquipmentUnitDto, after: (changed: boolean) => void) {
    if (!can('equipment.manage') || unit.status === 'checked_out') return []
    const targets: ManualStatus[] = (['available', 'sterilization', 'maintenance', 'lost'] as ManualStatus[]).filter(s => s !== unit.status)
    const icons: Record<ManualStatus, string> = { available: 'i-lucide-circle-check', sterilization: 'i-lucide-flame', maintenance: 'i-lucide-wrench', lost: 'i-lucide-search-x' }
    return targets.map(s => ({
      label: t(`equipment.actions.${s}`),
      icon: icons[s],
      color: s === 'lost' ? 'error' as const : undefined,
      onSelect: async () => after(await setStatus(unit, s)),
    }))
  }

  return { checkOut, checkIn, setStatus, primaryAction, moreActions }
}
