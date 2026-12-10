import type {
  BatchAllocation,
  CreateIssueRequestCommand,
  DirectIssueCommand,
  Id,
  IssueCommand,
  IssueRequest,
  IssueRequestQuery,
  IssueSlipDto,
  IssueSlipLine,
  ReturnCommand,
  StockMovement,
} from '~/types'
import { allocateFefo, batchDtos, sumByItem } from '~/mocks/ledger'
import { MAX_REQUEST_QTY } from '~/utils/constants'
import { buildIssueMovements, findItem, nextDocNumber, totalOf, validateAllocations, type AllocationLine } from '~/mocks/rules'
import { ApiError, currentUser, matchesSearch, newId, notFound, nowIso, readDb, requireRole, simulate, writeDb } from './_client'

export const issuesService = {
  /** GET /api/issue-requests?status=&dentistId=&search= — dentists only ever see their own. Newest first. */
  getIssueRequests(query: IssueRequestQuery = {}): Promise<IssueRequest[]> {
    return simulate(() => {
      const user = currentUser()
      const db = readDb()
      const statuses = query.status ? (Array.isArray(query.status) ? query.status : [query.status]) : null
      const dentistId = user.role === 'dentist' ? user.id : query.dentistId
      return db.issueRequests
        .filter(r => !dentistId || r.dentistId === dentistId)
        .filter(r => !statuses || statuses.includes(r.status))
        .filter((r) => {
          if (!query.search) return true
          const dentist = db.users.find(u => u.id === r.dentistId)
          return matchesSearch(query.search, r.number, dentist?.nameAr, dentist?.nameEn)
        })
        .slice()
        .sort((a, b) => b.requestedAt.localeCompare(a.requestedAt))
    })
  },

  /** GET /api/issue-requests/{id} */
  getIssueRequestById(id: Id): Promise<IssueRequest> {
    return simulate(() => {
      const user = currentUser()
      const req = readDb().issueRequests.find(r => r.id === id)
      if (!req || (user.role === 'dentist' && req.dentistId !== user.id)) throw notFound('issueRequest')
      return req
    })
  },

  /**
   * GET /api/issues/{referenceId}/slip — printable record of one hand-over: the issue movements of a
   * request or a direct issue, grouped per item and lot. Dentists may only open their own.
   */
  getIssueSlip(referenceId: Id): Promise<IssueSlipDto> {
    return simulate(() => {
      const user = currentUser()
      const db = readDb()
      const moves = db.movements.filter(m => m.type === 'issue' && m.referenceId === referenceId)
      const first = moves[0]
      if (!first || (user.role === 'dentist' && first.dentistId !== user.id)) throw notFound('issueSlip')
      const req = db.issueRequests.find(r => r.id === referenceId)
      const batches = new Map(db.batches.map(b => [b.id, b]))

      // Request lines keep the dentist's order; direct issues keep the order they were entered.
      const order = req ? req.lines.map(l => l.itemId) : [...new Set(moves.map(m => m.itemId))]
      const lines = new Map<string, IssueSlipLine>()
      for (const m of moves) {
        const key = `${m.itemId}|${m.batchId ?? ''}`
        const batch = m.batchId ? batches.get(m.batchId) : undefined
        const line = lines.get(key) ?? { itemId: m.itemId, batchId: m.batchId, lotNumber: batch?.lotNumber ?? null, expiryDate: batch?.expiryDate ?? null, quantity: 0 }
        line.quantity += -m.quantity
        lines.set(key, line)
      }
      return {
        referenceId,
        kind: req ? 'request' : 'direct',
        number: req?.number ?? `DI-${referenceId.slice(0, 8).toUpperCase()}`,
        dentistId: first.dentistId!,
        issuedBy: first.userId,
        issuedAt: first.createdAt,
        requestedAt: req?.requestedAt ?? null,
        note: req?.note || first.note,
        lines: [...lines.values()]
          .filter(l => l.quantity > 0)
          .sort((a, b) => order.indexOf(a.itemId) - order.indexOf(b.itemId) || (a.expiryDate ?? '').localeCompare(b.expiryDate ?? '')),
      }
    })
  },

  /** GET /api/items/{itemId}/fefo?quantity= — suggested batch allocation (first-expiry, first-out). */
  suggestAllocations(itemId: Id, quantity: number): Promise<{ allocations: BatchAllocation[], shortfall: number }> {
    return simulate(() => {
      requireRole('storekeeper', 'owner')
      const db = readDb()
      const item = db.items.find(i => i.id === itemId)
      if (!item) throw notFound('item')
      if (!item.trackBatch) {
        const onHand = sumByItem(db.movements.filter(m => m.itemId === itemId)).get(itemId) ?? 0
        const take = Math.max(0, Math.min(onHand, quantity))
        return { allocations: take > 0 ? [{ batchId: null, quantity: take }] : [], shortfall: quantity - take }
      }
      return allocateFefo(batchDtos(db, new Date(), itemId), quantity)
    })
  },

  /** POST /api/issue-requests — a dentist asks the storehouse for consumables. */
  createIssueRequest(cmd: CreateIssueRequestCommand): Promise<IssueRequest> {
    return simulate(() => {
      const user = requireRole('dentist')
      const db = readDb()
      // Same item twice → one line with the summed quantity.
      const byItem = new Map<Id, number>()
      for (const l of cmd.lines) {
        if (!Number.isInteger(l.requestedQty) || l.requestedQty <= 0 || l.requestedQty > MAX_REQUEST_QTY) throw new ApiError(400, 'errors.invalidQuantity')
        const item = findItem(db, l.itemId)
        if (item.type !== 'consumable' || !item.isActive) throw new ApiError(400, 'errors.notConsumable')
        byItem.set(item.id, (byItem.get(item.id) ?? 0) + l.requestedQty)
      }
      if (byItem.size === 0) throw new ApiError(400, 'errors.emptyRequest')

      const now = new Date()
      const request: IssueRequest = {
        id: newId(),
        number: nextDocNumber(db, 'request', 'REQ', now),
        dentistId: user.id,
        status: 'pending',
        lines: [...byItem].map(([itemId, requestedQty]) => ({ id: newId(), itemId, requestedQty, issuedQty: 0, allocations: [] })),
        note: cmd.note.trim(),
        requestedAt: now.toISOString(),
        handledBy: null,
        handledAt: null,
        rejectionReason: null,
      }
      writeDb((d) => {
        d.issueRequests.push(request)
        d.counters.request++
      })
      return request
    })
  },

  /** POST /api/issue-requests/{id}/cancel — the dentist withdraws a request while it is still pending. */
  cancelIssueRequest(id: Id): Promise<IssueRequest> {
    return simulate(() => {
      const user = requireRole('dentist')
      const req = findRequest(id)
      if (req.dentistId !== user.id) throw notFound('issueRequest')
      if (req.status !== 'pending') throw new ApiError(409, 'errors.cannotCancel')
      writeDb((db) => {
        const r = db.issueRequests.find(x => x.id === id)!
        r.status = 'cancelled'
        r.handledBy = user.id
        r.handledAt = nowIso()
      })
      return findRequest(id)
    })
  },
  /** POST /api/issue-requests/{id}/approve — reserve: the dentist sees it is ready for pick-up. */
  approveIssueRequest(id: Id): Promise<IssueRequest> {
    return simulate(() => {
      const user = requireRole('storekeeper')
      const req = findRequest(id)
      if (req.status !== 'pending') throw new ApiError(409, 'errors.invalidState')
      writeDb((db) => {
        const r = db.issueRequests.find(x => x.id === id)!
        r.status = 'approved'
        r.handledBy = user.id
        r.handledAt = nowIso()
      })
      return findRequest(id)
    })
  },

  /** POST /api/issue-requests/{id}/issue — writes issue movements; issued ≤ requested per line. */
  issueIssueRequest(id: Id, cmd: IssueCommand): Promise<IssueRequest> {
    return simulate(() => {
      const user = requireRole('storekeeper')
      const req = findRequest(id)
      if (req.status !== 'pending' && req.status !== 'approved') throw new ApiError(409, 'errors.invalidState')

      const db = readDb()
      const now = new Date()
      const lines: AllocationLine[] = cmd.lines.map((l) => {
        const line = req.lines.find(x => x.id === l.lineId)
        if (!line) throw notFound('issueRequestLine')
        const allocations = l.allocations.filter(a => a.quantity > 0)
        if (totalOf(allocations) > line.requestedQty) throw new ApiError(400, 'errors.moreThanRequested')
        return { itemId: line.itemId, allocations }
      })
      if (lines.every(l => totalOf(l.allocations) === 0)) throw new ApiError(400, 'errors.nothingToIssue')
      validateAllocations(db, lines, now)

      const createdAt = now.toISOString()
      const movements = buildIssueMovements(db, lines, {
        userId: user.id, dentistId: req.dentistId, referenceType: 'issue_request', referenceId: req.id, createdAt, newId,
      })
      writeDb((d) => {
        d.movements.push(...movements)
        const r = d.issueRequests.find(x => x.id === id)!
        for (const l of cmd.lines) {
          const line = r.lines.find(x => x.id === l.lineId)!
          line.allocations = l.allocations.filter(a => a.quantity > 0)
          line.issuedQty = totalOf(line.allocations)
        }
        r.status = 'issued'
        r.handledBy = user.id
        r.handledAt = createdAt
      })
      return findRequest(id)
    })
  },

  /** POST /api/issue-requests/{id}/reject */
  rejectIssueRequest(id: Id, reason: string): Promise<IssueRequest> {
    return simulate(() => {
      const user = requireRole('storekeeper')
      const req = findRequest(id)
      if (req.status !== 'pending' && req.status !== 'approved') throw new ApiError(409, 'errors.invalidState')
      if (!reason.trim()) throw new ApiError(400, 'errors.reasonRequired')
      writeDb((db) => {
        const r = db.issueRequests.find(x => x.id === id)!
        r.status = 'rejected'
        r.rejectionReason = reason.trim()
        r.handledBy = user.id
        r.handledAt = nowIso()
      })
      return findRequest(id)
    })
  },

  /** POST /api/issues/direct — storekeeper issues at the counter without a prior request. */
  directIssue(cmd: DirectIssueCommand): Promise<StockMovement[]> {
    return simulate(() => {
      const user = requireRole('storekeeper')
      const db = readDb()
      const dentist = db.users.find(u => u.id === cmd.dentistId && u.role === 'dentist')
      if (!dentist) throw notFound('dentist')
      const lines = cmd.lines.map(l => ({ itemId: l.itemId, allocations: l.allocations.filter(a => a.quantity > 0) }))
      if (lines.every(l => totalOf(l.allocations) === 0)) throw new ApiError(400, 'errors.nothingToIssue')
      validateAllocations(db, lines, new Date())
      const movements = buildIssueMovements(db, lines, {
        userId: user.id, dentistId: dentist.id, referenceType: 'direct_issue', referenceId: newId(), note: cmd.note.trim(), createdAt: nowIso(), newId,
      })
      writeDb(d => d.movements.push(...movements))
      return movements
    })
  },

  /** POST /api/issues/returns — unused stock comes back to the shelf (+ return movement). */
  recordReturn(cmd: ReturnCommand): Promise<StockMovement> {
    return simulate(() => {
      const user = requireRole('storekeeper')
      const db = readDb()
      const item = findItem(db, cmd.itemId)
      if (!Number.isInteger(cmd.quantity) || cmd.quantity <= 0) throw new ApiError(400, 'errors.invalidQuantity')
      if (item.trackBatch && !cmd.batchId) throw new ApiError(400, 'errors.batchRequired')
      const batch = cmd.batchId ? db.batches.find(b => b.id === cmd.batchId && b.itemId === item.id) : undefined
      if (cmd.batchId && !batch) throw notFound('batch')

      if (cmd.issueRequestId) {
        const req = db.issueRequests.find(r => r.id === cmd.issueRequestId)
        if (!req || req.dentistId !== cmd.dentistId || req.status !== 'issued') throw new ApiError(409, 'errors.invalidState')
        const issued = req.lines.filter(l => l.itemId === item.id).reduce((s, l) => s + l.issuedQty, 0)
        const returned = db.movements
          .filter(m => m.type === 'return' && m.referenceId === req.id && m.itemId === item.id)
          .reduce((s, m) => s + m.quantity, 0)
        if (returned + cmd.quantity > issued) throw new ApiError(400, 'errors.returnExceedsIssued')
      }

      const movement: StockMovement = {
        id: newId(),
        itemId: item.id,
        batchId: batch?.id ?? null,
        type: 'return',
        quantity: cmd.quantity,
        unitCost: batch?.costPerUnit ?? item.unitCost,
        userId: user.id,
        dentistId: cmd.dentistId,
        referenceType: cmd.issueRequestId ? 'issue_request' : null,
        referenceId: cmd.issueRequestId ?? null,
        reasonCode: null,
        note: cmd.note.trim(),
        createdAt: nowIso(),
      }
      writeDb(d => d.movements.push(movement))
      return movement
    })
  },
}

function findRequest(id: Id): IssueRequest {
  const req = readDb().issueRequests.find(r => r.id === id)
  if (!req) throw notFound('issueRequest')
  return req
}
