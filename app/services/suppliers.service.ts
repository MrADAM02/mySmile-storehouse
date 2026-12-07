import type { Id, PurchaseOrderStatus, Supplier, SupplierInput, SupplierListDto } from '~/types'
import { ApiError, matchesSearch, newId, notFound, readDb, requireRole, simulate, writeDb } from './_client'
import { toPurchaseOrderDto } from './purchasing.service'

/** Statuses that still expect goods. */
const OPEN: PurchaseOrderStatus[] = ['draft', 'pending_approval', 'approved', 'sent', 'partially_received']

/** Saudi VAT registration number: 15 digits, starting and ending with 3. */
const VAT_RE = /^3\d{13}3$/
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

function validate(input: SupplierInput, others: Supplier[]): SupplierInput {
  const clean: SupplierInput = {
    nameAr: input.nameAr.trim(),
    nameEn: input.nameEn.trim(),
    contactPerson: input.contactPerson.trim(),
    phone: input.phone.trim(),
    email: input.email.trim(),
    vatNumber: input.vatNumber.replace(/\s/g, ''),
    city: input.city.trim(),
    notes: input.notes.trim(),
  }
  if (!clean.nameAr || !clean.nameEn) throw new ApiError(400, 'errors.nameRequired', { field: !clean.nameAr ? 'nameAr' : 'nameEn' })
  if (clean.email && !EMAIL_RE.test(clean.email)) throw new ApiError(400, 'errors.invalidEmail', { field: 'email' })
  if (clean.vatNumber && !VAT_RE.test(clean.vatNumber)) throw new ApiError(400, 'errors.invalidVat', { field: 'vatNumber' })
  if (clean.vatNumber && others.some(s => s.vatNumber === clean.vatNumber)) throw new ApiError(409, 'errors.duplicateVat', { field: 'vatNumber' })
  return clean
}

export const suppliersService = {
  /** GET /api/suppliers?search= — with order counts and spend. */
  getSuppliers(query: { search?: string } = {}): Promise<SupplierListDto[]> {
    return simulate(() => {
      requireRole('owner', 'storekeeper')
      const db = readDb()
      return db.suppliers
        .filter(s => matchesSearch(query.search, s.nameAr, s.nameEn, s.contactPerson, s.city, s.vatNumber, s.phone))
        .map((s) => {
          const orders = db.purchaseOrders.filter(p => p.supplierId === s.id)
          return {
            ...s,
            openOrders: orders.filter(p => OPEN.includes(p.status)).length,
            totalOrders: orders.length,
            totalSpend: Math.round(orders.filter(p => p.status !== 'cancelled' && p.status !== 'rejected' && p.status !== 'draft')
              .reduce((sum, p) => sum + toPurchaseOrderDto(p).total, 0) * 100) / 100,
            lastOrderAt: orders.map(p => p.createdAt).sort().at(-1) ?? null,
          }
        })
        .sort((a, b) => a.nameEn.localeCompare(b.nameEn))
    })
  },

  /** GET /api/suppliers/{id} */
  getSupplierById(id: Id): Promise<Supplier> {
    return simulate(() => {
      requireRole('owner', 'storekeeper')
      const s = readDb().suppliers.find(x => x.id === id)
      if (!s) throw notFound('supplier')
      return s
    })
  },

  /** POST /api/suppliers */
  createSupplier(input: SupplierInput): Promise<Supplier> {
    return simulate(() => {
      requireRole('storekeeper')
      const supplier: Supplier = { id: newId(), ...validate(input, readDb().suppliers) }
      writeDb(d => d.suppliers.push(supplier))
      return supplier
    })
  },

  /** PUT /api/suppliers/{id} */
  updateSupplier(id: Id, input: SupplierInput): Promise<Supplier> {
    return simulate(() => {
      requireRole('storekeeper')
      const db = readDb()
      if (!db.suppliers.some(s => s.id === id)) throw notFound('supplier')
      const clean = validate(input, db.suppliers.filter(s => s.id !== id))
      writeDb((d) => {
        Object.assign(d.suppliers.find(s => s.id === id)!, clean)
      })
      return readDb().suppliers.find(s => s.id === id)!
    })
  },

  /** DELETE /api/suppliers/{id} — refused once the supplier has purchase orders (they are history). */
  deleteSupplier(id: Id): Promise<void> {
    return simulate(() => {
      requireRole('storekeeper')
      const db = readDb()
      if (!db.suppliers.some(s => s.id === id)) throw notFound('supplier')
      if (db.purchaseOrders.some(p => p.supplierId === id)) throw new ApiError(409, 'errors.supplierInUse')
      writeDb((d) => {
        d.suppliers = d.suppliers.filter(s => s.id !== id)
      })
    })
  },
}
