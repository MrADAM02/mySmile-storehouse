import type { Id, IsoDate } from './common'

export type IssueRequestStatus = 'pending' | 'approved' | 'issued' | 'rejected' | 'cancelled'

export interface BatchAllocation {
  /** `null` for items that are not batch-tracked. */
  batchId: Id | null
  quantity: number
}

export interface IssueRequestLine {
  id: Id
  itemId: Id
  requestedQty: number
  issuedQty: number
  /** One line can span several batches (FEFO). */
  allocations: BatchAllocation[]
}

export interface IssueRequest {
  id: Id
  /** Human-friendly number, e.g. "REQ-2026-0142". */
  number: string
  dentistId: Id
  status: IssueRequestStatus
  lines: IssueRequestLine[]
  note: string
  requestedAt: IsoDate
  handledBy: Id | null
  handledAt: IsoDate | null
  rejectionReason: string | null
}

export interface IssueRequestQuery {
  status?: IssueRequestStatus | IssueRequestStatus[]
  dentistId?: Id
  search?: string
}

export interface CreateIssueRequestCommand {
  lines: { itemId: Id, requestedQty: number }[]
  note: string
}

export interface IssueCommand {
  lines: { lineId: Id, allocations: BatchAllocation[] }[]
}

export interface DirectIssueCommand {
  dentistId: Id
  lines: { itemId: Id, allocations: BatchAllocation[] }[]
  note: string
}

export interface ReturnCommand {
  dentistId: Id
  itemId: Id
  batchId: Id | null
  quantity: number
  note: string
  issueRequestId?: Id
}

/** One printable issue slip: everything handed over in one issue (request or direct). */
export interface IssueSlipDto {
  /** Issue request id, or the direct issue's reference id. */
  referenceId: Id
  kind: 'request' | 'direct'
  /** "REQ-2026-0142", or "DI-…" for a direct issue. */
  number: string
  dentistId: Id
  issuedBy: Id
  issuedAt: IsoDate
  requestedAt: IsoDate | null
  note: string
  lines: IssueSlipLine[]
}

export interface IssueSlipLine {
  itemId: Id
  batchId: Id | null
  lotNumber: string | null
  expiryDate: string | null
  quantity: number
}
