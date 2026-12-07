import type { Supplier } from '~/types'
import type { Rng } from './rng'

export type SupplierKey = 'umc' | 'golden' | 'elite' | 'gulf' | 'implant'

const DEFS: (Omit<Supplier, 'id' | 'vatNumber'> & { key: SupplierKey })[] = [
  {
    key: 'umc',
    nameAr: 'شركة الرعاية الطبية المتحدة',
    nameEn: 'United Medical Care Co.',
    contactPerson: 'عبدالرحمن السالم — Abdulrahman Al-Salem',
    phone: '+966 11 465 2210',
    email: 'orders@umc-medical.sa',
    city: 'Riyadh',
    notes: 'Anesthetics & endodontic supplies. Delivery Sun/Tue.',
  },
  {
    key: 'golden',
    nameAr: 'مؤسسة الأسنان الذهبية للتجارة',
    nameEn: 'Golden Dental Trading Est.',
    contactPerson: 'ماهر باعشن — Maher Baashen',
    phone: '+966 12 667 3394',
    email: 'sales@goldendental.sa',
    city: 'Jeddah',
    notes: 'Restorative, impression and prosthodontic materials. 30-day payment terms.',
  },
  {
    key: 'elite',
    nameAr: 'شركة نخبة المستلزمات الطبية',
    nameEn: 'Elite Medical Supplies Co.',
    contactPerson: 'سلطان القرني — Sultan Al-Qarni',
    phone: '+966 11 293 8870',
    email: 'riyadh@elitemedsupplies.sa',
    city: 'Riyadh',
    notes: 'Infection control & disposables. Free delivery above 2,000 SAR.',
  },
  {
    key: 'gulf',
    nameAr: 'شركة الخليج لتجهيزات طب الأسنان',
    nameEn: 'Gulf Dental Equipment Co.',
    contactPerson: 'هاني بخاري — Hani Bukhari',
    phone: '+966 12 614 5502',
    email: 'service@gulfdentaleq.sa',
    city: 'Jeddah',
    notes: 'Burs, orthodontic supplies, equipment service & maintenance contracts.',
  },
  {
    key: 'implant',
    nameAr: 'شركة حلول زراعة الابتسامة المحدودة',
    nameEn: 'Smile Implant Solutions Ltd.',
    contactPerson: 'ريان الدخيل — Rayan Al-Dakheel',
    phone: '+966 11 507 1146',
    email: 'clinical@smileimplant.sa',
    city: 'Riyadh',
    notes: 'Implants, abutments, bone grafts & membranes. Lot traceability certificates on request.',
  },
]

export function buildSuppliers(rng: Rng): { suppliers: Supplier[], byKey: Record<SupplierKey, Supplier> } {
  const byKey = {} as Record<SupplierKey, Supplier>
  const suppliers = DEFS.map(({ key, ...d }) => {
    const s: Supplier = { id: rng.uuid(), ...d, vatNumber: `3${rng.digits(13)}3` }
    byKey[key] = s
    return s
  })
  return { suppliers, byKey }
}
