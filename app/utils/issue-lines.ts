import type { BatchAllocation, BatchDto, ItemListDto } from '~/types'
import { allocateFefo } from './fefo'

/** Editable state of one line in the issue screens (request issuing and direct issue). */
export interface IssueLineState {
  /** Request line id, or a client key for direct-issue lines. */
  key: string
  item: ItemListDto
  /** Batches that still hold stock (expired ones included, so they can be shown as excluded). */
  batches: BatchDto[]
  /** Requested quantity (request issuing only) — the issued quantity can't exceed it. */
  requested?: number
  qty: number
  /** true = storekeeper picks batches by hand; false = FEFO decides. */
  manual: boolean
  allocations: BatchAllocation[]
}

/** Quantity that can actually be issued now (expired lots excluded). */
export function issuableQty(line: Pick<IssueLineState, 'item' | 'batches'>): number {
  if (!line.item.trackBatch) return Math.max(0, line.item.onHand)
  return line.batches.filter(b => b.expiryStatus !== 'expired').reduce((s, b) => s + Math.max(0, b.onHand), 0)
}

export function maxIssueQty(line: Pick<IssueLineState, 'item' | 'batches' | 'requested'>): number {
  const issuable = issuableQty(line)
  return line.requested === undefined ? issuable : Math.min(line.requested, issuable)
}

/** FEFO allocations for the line's quantity (or a single non-batch allocation). */
export function autoAllocations(line: Pick<IssueLineState, 'item' | 'batches' | 'qty'>): BatchAllocation[] {
  if (line.qty <= 0) return []
  if (!line.item.trackBatch) return [{ batchId: null, quantity: Math.min(line.qty, Math.max(0, line.item.onHand)) }]
  return allocateFefo(line.batches, line.qty).allocations
}

export function createIssueLine(opts: { key: string, item: ItemListDto, batches: BatchDto[], requested?: number, qty?: number }): IssueLineState {
  const base = { item: opts.item, batches: opts.batches, requested: opts.requested }
  const qty = Math.min(opts.qty ?? opts.requested ?? 1, maxIssueQty(base))
  const line: IssueLineState = { key: opts.key, ...base, qty, manual: false, allocations: [] }
  line.allocations = autoAllocations(line)
  return line
}

export function allocatedQty(line: Pick<IssueLineState, 'allocations'>): number {
  return line.allocations.reduce((s, a) => s + Math.max(0, a.quantity), 0)
}

/** i18n error key for an invalid line, or null when the line can be submitted. */
export function issueLineError(line: IssueLineState): string | null {
  const total = allocatedQty(line)
  if (line.requested !== undefined && total > line.requested) return 'errors.moreThanRequested'
  for (const a of line.allocations) {
    if (!Number.isInteger(a.quantity) || a.quantity < 0) return 'errors.invalidQuantity'
    const batch = a.batchId ? line.batches.find(b => b.id === a.batchId) : undefined
    if (a.batchId && (!batch || a.quantity > batch.onHand)) return 'errors.insufficientStock'
    if (batch?.expiryStatus === 'expired' && a.quantity > 0) return 'errors.batchExpired'
  }
  if (!line.item.trackBatch && total > line.item.onHand) return 'errors.insufficientStock'
  return null
}
