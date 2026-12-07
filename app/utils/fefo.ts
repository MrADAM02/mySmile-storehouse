import type { BatchAllocation, BatchDto } from '~/types'

/**
 * First-expiry-first-out allocation. Expired and empty batches are skipped; ties go to the oldest receipt.
 * Pure function: the UI uses it for instant suggestions, the services re-validate every allocation.
 */
export function allocateFefo(batches: readonly BatchDto[], quantity: number): { allocations: BatchAllocation[], shortfall: number } {
  const usable = fefoOrder(batches).filter(b => b.onHand > 0 && b.expiryStatus !== 'expired')
  const allocations: BatchAllocation[] = []
  let remaining = Math.max(0, quantity)
  for (const b of usable) {
    if (remaining <= 0) break
    const take = Math.min(b.onHand, remaining)
    allocations.push({ batchId: b.id, quantity: take })
    remaining -= take
  }
  return { allocations, shortfall: remaining }
}

/** Batches sorted the way FEFO consumes them. */
export function fefoOrder<T extends Pick<BatchDto, 'expiryDate' | 'receivedDate'>>(batches: readonly T[]): T[] {
  return [...batches].sort((a, b) => {
    const ea = a.expiryDate ?? '9999-12-31'
    const eb = b.expiryDate ?? '9999-12-31'
    return ea === eb ? a.receivedDate.localeCompare(b.receivedDate) : ea.localeCompare(eb)
  })
}
