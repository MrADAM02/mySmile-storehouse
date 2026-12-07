import { defineStore } from 'pinia'
import type { Id } from '~/types'
import { MAX_REQUEST_QTY } from '~/utils/constants'

export interface DraftLine {
  itemId: Id
  qty: number
}

/**
 * The dentist's request being built (the "cart"). Persisted, so a half-finished request survives
 * switching screens or locking the phone. Tied to one dentist: another user starts with an empty draft.
 */
export const useRequestDraftStore = defineStore('requestDraft', {
  state: () => ({
    ownerId: null as Id | null,
    lines: [] as DraftLine[],
    note: '',
  }),
  getters: {
    count: (s): number => s.lines.length,
    units: (s): number => s.lines.reduce((sum, l) => sum + l.qty, 0),
  },
  actions: {
    /** Call with the signed-in dentist; clears a draft that belongs to someone else. */
    ensureOwner(userId: Id) {
      if (this.ownerId !== userId) {
        this.ownerId = userId
        this.clear()
      }
    },
    qtyOf(itemId: Id): number {
      return this.lines.find(l => l.itemId === itemId)?.qty ?? 0
    },
    setQty(itemId: Id, qty: number) {
      const q = Math.min(MAX_REQUEST_QTY, Math.max(0, Math.floor(qty || 0)))
      const line = this.lines.find(l => l.itemId === itemId)
      if (q === 0) this.lines = this.lines.filter(l => l.itemId !== itemId)
      else if (line) line.qty = q
      else this.lines.push({ itemId, qty: q })
    },
    add(itemId: Id, qty = 1) {
      this.setQty(itemId, this.qtyOf(itemId) + qty)
    },
    remove(itemId: Id) {
      this.setQty(itemId, 0)
    },
    /** Replace the draft with the given lines (e.g. "request again"). */
    load(lines: DraftLine[], note = '') {
      this.lines = []
      for (const l of lines) this.add(l.itemId, l.qty)
      this.note = note
    },
    clear() {
      this.lines = []
      this.note = ''
    },
  },
  persist: true,
})
