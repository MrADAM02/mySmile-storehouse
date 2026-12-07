import type { Id, Supplier, SupplierInput } from '~/types'
import { matchesSearch, notFound, notImplemented, readDb, requireRole, simulate } from './_client'

export const suppliersService = {
  /** GET /api/suppliers?search= */
  getSuppliers(query: { search?: string } = {}): Promise<Supplier[]> {
    return simulate(() => {
      requireRole('owner', 'storekeeper')
      return readDb().suppliers.filter(s =>
        matchesSearch(query.search, s.nameAr, s.nameEn, s.contactPerson, s.city, s.vatNumber))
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

  /** POST /api/suppliers — Phase 4. */
  async createSupplier(_input: SupplierInput): Promise<Supplier> {
    return notImplemented()
  },
  /** PUT /api/suppliers/{id} — Phase 4. */
  async updateSupplier(_id: Id, _input: SupplierInput): Promise<Supplier> {
    return notImplemented()
  },
  /** DELETE /api/suppliers/{id} — Phase 4. */
  async deleteSupplier(_id: Id): Promise<void> {
    return notImplemented()
  },
}
