import type {
  EquipmentStatus,
  ExpiryStatus,
  IssueRequestStatus,
  MovementType,
  PurchaseOrderStatus,
  StockLevel,
} from '~/types'

/** Saudi VAT applied to purchase orders. */
export const VAT_RATE = 0.15

/** Purchase orders whose subtotal (before VAT) exceeds this need owner approval. SAR. */
export const PO_APPROVAL_THRESHOLD = 5000

/** Expiry warning windows, in days. */
export const EXPIRY_WINDOWS = [30, 60, 90] as const

/** Simulated network latency for the mock service layer, in ms. */
/** A pending issue request older than this is flagged as waiting long in the storekeeper's queue. Hours. */
export const REQUEST_WAIT_WARN_HOURS = 4

/** Upper bound for one request line (guards against typos like 1000 instead of 10). */
export const MAX_REQUEST_QTY = 500

export const MOCK_LATENCY = { min: 200, max: 400 } as const

/** Bump when the seed shape changes → clients reseed automatically. */
export const SEED_VERSION = 2

export const CURRENCY = 'SAR'

export type UiColor = 'primary' | 'secondary' | 'success' | 'info' | 'warning' | 'error' | 'neutral'
export type UiVariant = 'solid' | 'outline' | 'soft' | 'subtle'

export interface BadgeStyle {
  color: UiColor
  variant: UiVariant
  icon?: string
}

/** Single source of truth for status badge colors across the app. */
export const STATUS_STYLES = {
  request: {
    pending: { color: 'warning', variant: 'subtle', icon: 'i-lucide-clock' },
    approved: { color: 'info', variant: 'subtle', icon: 'i-lucide-check' },
    issued: { color: 'success', variant: 'subtle', icon: 'i-lucide-package-check' },
    rejected: { color: 'error', variant: 'subtle', icon: 'i-lucide-x' },
    cancelled: { color: 'neutral', variant: 'subtle', icon: 'i-lucide-ban' },
  } satisfies Record<IssueRequestStatus, BadgeStyle>,
  po: {
    draft: { color: 'neutral', variant: 'subtle', icon: 'i-lucide-file-pen' },
    pending_approval: { color: 'warning', variant: 'subtle', icon: 'i-lucide-hourglass' },
    approved: { color: 'primary', variant: 'subtle', icon: 'i-lucide-badge-check' },
    rejected: { color: 'error', variant: 'subtle', icon: 'i-lucide-x' },
    sent: { color: 'info', variant: 'subtle', icon: 'i-lucide-send' },
    partially_received: { color: 'secondary', variant: 'subtle', icon: 'i-lucide-package-open' },
    received: { color: 'success', variant: 'subtle', icon: 'i-lucide-package-check' },
    cancelled: { color: 'neutral', variant: 'outline', icon: 'i-lucide-ban' },
  } satisfies Record<PurchaseOrderStatus, BadgeStyle>,
  equipment: {
    available: { color: 'success', variant: 'subtle', icon: 'i-lucide-circle-check' },
    checked_out: { color: 'info', variant: 'subtle', icon: 'i-lucide-user-round' },
    sterilization: { color: 'secondary', variant: 'subtle', icon: 'i-lucide-flame' },
    maintenance: { color: 'warning', variant: 'subtle', icon: 'i-lucide-wrench' },
    lost: { color: 'error', variant: 'subtle', icon: 'i-lucide-circle-help' },
  } satisfies Record<EquipmentStatus, BadgeStyle>,
  stock: {
    ok: { color: 'success', variant: 'subtle', icon: 'i-lucide-circle-check' },
    low: { color: 'warning', variant: 'subtle', icon: 'i-lucide-triangle-alert' },
    out: { color: 'error', variant: 'solid', icon: 'i-lucide-circle-x' },
  } satisfies Record<StockLevel, BadgeStyle>,
  expiry: {
    expired: { color: 'error', variant: 'solid', icon: 'i-lucide-calendar-x' },
    d30: { color: 'error', variant: 'subtle', icon: 'i-lucide-calendar-clock' },
    d60: { color: 'warning', variant: 'subtle', icon: 'i-lucide-calendar-clock' },
    d90: { color: 'info', variant: 'subtle', icon: 'i-lucide-calendar' },
    ok: { color: 'success', variant: 'subtle', icon: 'i-lucide-calendar-check' },
    none: { color: 'neutral', variant: 'outline' },
  } satisfies Record<ExpiryStatus, BadgeStyle>,
  movement: {
    receive: { color: 'success', variant: 'subtle', icon: 'i-lucide-arrow-down-to-line' },
    issue: { color: 'info', variant: 'subtle', icon: 'i-lucide-arrow-up-from-line' },
    return: { color: 'primary', variant: 'subtle', icon: 'i-lucide-undo-2' },
    adjustment: { color: 'neutral', variant: 'subtle', icon: 'i-lucide-sliders-horizontal' },
    expired: { color: 'error', variant: 'subtle', icon: 'i-lucide-calendar-x' },
    damaged: { color: 'warning', variant: 'subtle', icon: 'i-lucide-hammer' },
  } satisfies Record<MovementType, BadgeStyle>,
} as const

export type StatusKind = keyof typeof STATUS_STYLES
