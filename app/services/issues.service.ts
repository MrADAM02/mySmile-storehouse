import type {
  BatchAllocation,
  CreateIssueRequestCommand,
  DirectIssueCommand,
  Id,
  IssueCommand,
  IssueRequest,
  IssueRequestQuery,
  ReturnCommand,
  StockMovement,
} from '~/types'
import { allocateFefo, batchDtos, sumByItem } from '~/mocks/ledger'
import { currentUser, matchesSearch, notFound, notImplemented, readDb, requireRole, simulate } from './_client'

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

  /** POST /api/issue-requests — Phase 3. */
  async createIssueRequest(_cmd: CreateIssueRequestCommand): Promise<IssueRequest> {
    return notImplemented()
  },
  /** POST /api/issue-requests/{id}/cancel — Phase 3. */
  async cancelIssueRequest(_id: Id): Promise<IssueRequest> {
    return notImplemented()
  },
  /** POST /api/issue-requests/{id}/approve — Phase 2. */
  async approveIssueRequest(_id: Id): Promise<IssueRequest> {
    return notImplemented()
  },
  /** POST /api/issue-requests/{id}/issue — Phase 2. */
  async issueIssueRequest(_id: Id, _cmd: IssueCommand): Promise<IssueRequest> {
    return notImplemented()
  },
  /** POST /api/issue-requests/{id}/reject — Phase 2. */
  async rejectIssueRequest(_id: Id, _reason: string): Promise<IssueRequest> {
    return notImplemented()
  },
  /** POST /api/issues/direct — Phase 2. */
  async directIssue(_cmd: DirectIssueCommand): Promise<StockMovement[]> {
    return notImplemented()
  },
  /** POST /api/issues/returns — Phase 2. */
  async recordReturn(_cmd: ReturnCommand): Promise<StockMovement> {
    return notImplemented()
  },
}
