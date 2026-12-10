import type { Item, ItemCategory, Specialty, Unit } from '~/types'
import type { Rng } from './rng'
import type { SupplierKey } from './suppliers'

export type CategoryKey =
  | 'anesthetics'
  | 'restorative'
  | 'endodontic'
  | 'impression'
  | 'prosthodontic'
  | 'implants'
  | 'orthodontic'
  | 'infection'
  | 'burs'
  | 'disposables'
  | 'equipment'

const CATEGORY_DEFS: { key: CategoryKey, nameAr: string, nameEn: string, icon: string }[] = [
  { key: 'anesthetics', nameAr: 'التخدير', nameEn: 'Anesthetics', icon: 'i-lucide-syringe' },
  { key: 'restorative', nameAr: 'مواد الترميم', nameEn: 'Restorative', icon: 'i-lucide-layers' },
  { key: 'endodontic', nameAr: 'علاج العصب', nameEn: 'Endodontic', icon: 'i-lucide-pipette' },
  { key: 'impression', nameAr: 'مواد الطبعات', nameEn: 'Impression', icon: 'i-lucide-stamp' },
  { key: 'prosthodontic', nameAr: 'التركيبات', nameEn: 'Prosthodontic', icon: 'i-lucide-crown' },
  { key: 'implants', nameAr: 'الزراعة', nameEn: 'Implants', icon: 'i-lucide-anchor' },
  { key: 'orthodontic', nameAr: 'التقويم', nameEn: 'Orthodontic', icon: 'i-lucide-git-commit-horizontal' },
  { key: 'infection', nameAr: 'مكافحة العدوى', nameEn: 'Infection control', icon: 'i-lucide-shield-plus' },
  { key: 'burs', nameAr: 'السنابل', nameEn: 'Burs', icon: 'i-lucide-drill' },
  { key: 'disposables', nameAr: 'المستهلكات', nameEn: 'Disposables', icon: 'i-lucide-package' },
  { key: 'equipment', nameAr: 'الأجهزة والأدوات', nameEn: 'Equipment', icon: 'i-lucide-stethoscope' },
]

/**
 * Weekly consumption profile per dentist (in the item's unit).
 * - `base`: weekly use by a full-time general dentist; other specialties scale by GENERAL_FACTOR.
 * - `universal`: everyone uses it at `base` regardless of specialty.
 * - `spec`: absolute weekly rate for a specialty (overrides base).
 * - `glove`: glove size this SKU is (rate applies only to dentists wearing it).
 */
export interface UsageProfile {
  base?: number
  universal?: boolean
  spec?: Partial<Record<Specialty, number>>
  glove?: 'S' | 'M' | 'L'
}

export interface ItemDef {
  sku: string
  ar: string
  en: string
  cat: CategoryKey
  unit: Unit
  cost: number
  min: number
  /** Batch + expiry tracked. */
  batch?: boolean
  use: UsageProfile
  supplier: SupplierKey
  /** Shelf life range in months for received batches. */
  shelf?: [number, number]
}

export const GENERAL_FACTOR: Record<Specialty, number> = {
  general: 1,
  endodontics: 0.45,
  orthodontics: 0.1,
  prosthodontics: 0.55,
  oral_surgery: 0.35,
  pediatric: 0.75,
  implantology: 0.3,
  periodontics: 0.5,
}

export const ITEM_DEFS: ItemDef[] = [
  // ── Anesthetics ─────────────────────────────────────────────
  { sku: 'ANE-001', ar: 'ليدوكائين 2% مع إبينفرين 1:100,000 (50 كبسولة)', en: 'Lidocaine 2% epi 1:100,000 (50 cartridges)', cat: 'anesthetics', unit: 'box', cost: 145, min: 8, batch: true, supplier: 'umc', shelf: [18, 24], use: { base: 0.6, spec: { oral_surgery: 0.9, implantology: 0.7, endodontics: 0.6, orthodontics: 0 } } },
  { sku: 'ANE-002', ar: 'أرتيكائين 4% مع إبينفرين 1:100,000 (50 كبسولة)', en: 'Articaine 4% epi 1:100,000 (50 cartridges)', cat: 'anesthetics', unit: 'box', cost: 210, min: 8, batch: true, supplier: 'umc', shelf: [18, 24], use: { base: 0.7, spec: { oral_surgery: 1.1, implantology: 0.9, endodontics: 0.8, orthodontics: 0 } } },
  { sku: 'ANE-003', ar: 'ميبيفاكائين 3% بدون مضيق وعائي (50 كبسولة)', en: 'Mepivacaine 3% plain (50 cartridges)', cat: 'anesthetics', unit: 'box', cost: 160, min: 5, batch: true, supplier: 'umc', shelf: [18, 24], use: { base: 0.2, spec: { pediatric: 0.5, orthodontics: 0 } } },
  { sku: 'ANE-004', ar: 'جل تخدير موضعي بنزوكائين 20%', en: 'Topical anesthetic gel benzocaine 20%', cat: 'anesthetics', unit: 'bottle', cost: 38, min: 6, batch: true, supplier: 'umc', shelf: [18, 30], use: { base: 0.2, spec: { pediatric: 0.6, periodontics: 0.3, orthodontics: 0.05 } } },
  { sku: 'ANE-005', ar: 'إبر أسنان 27G طويلة (100)', en: 'Dental needles 27G long (100)', cat: 'anesthetics', unit: 'box', cost: 55, min: 8, batch: true, supplier: 'umc', shelf: [36, 48], use: { base: 0.35, spec: { oral_surgery: 0.5, implantology: 0.4, orthodontics: 0 } } },
  { sku: 'ANE-006', ar: 'إبر أسنان 30G قصيرة (100)', en: 'Dental needles 30G short (100)', cat: 'anesthetics', unit: 'box', cost: 52, min: 8, batch: true, supplier: 'umc', shelf: [36, 48], use: { base: 0.45, spec: { pediatric: 0.5, orthodontics: 0 } } },

  // ── Restorative ─────────────────────────────────────────────
  { sku: 'RST-001', ar: 'كمبوزيت ضوئي A1 (حقنة 4 غ)', en: 'Light-cure composite A1 (4 g syringe)', cat: 'restorative', unit: 'syringe', cost: 95, min: 10, batch: true, supplier: 'golden', shelf: [18, 30], use: { base: 0.55 } },
  { sku: 'RST-002', ar: 'كمبوزيت ضوئي A2 (حقنة 4 غ)', en: 'Light-cure composite A2 (4 g syringe)', cat: 'restorative', unit: 'syringe', cost: 95, min: 20, batch: true, supplier: 'golden', shelf: [18, 30], use: { base: 1.4 } },
  { sku: 'RST-003', ar: 'كمبوزيت ضوئي A3 (حقنة 4 غ)', en: 'Light-cure composite A3 (4 g syringe)', cat: 'restorative', unit: 'syringe', cost: 95, min: 15, batch: true, supplier: 'golden', shelf: [18, 30], use: { base: 1 } },
  { sku: 'RST-004', ar: 'كمبوزيت ضوئي A3.5 (حقنة 4 غ)', en: 'Light-cure composite A3.5 (4 g syringe)', cat: 'restorative', unit: 'syringe', cost: 95, min: 8, batch: true, supplier: 'golden', shelf: [18, 30], use: { base: 0.4 } },
  { sku: 'RST-005', ar: 'كمبوزيت سائل A2 (حقنة 2 غ)', en: 'Flowable composite A2 (2 g syringe)', cat: 'restorative', unit: 'syringe', cost: 70, min: 10, batch: true, supplier: 'golden', shelf: [18, 30], use: { base: 0.6 } },
  { sku: 'RST-006', ar: 'مادة ربط شاملة (بوند) 5 مل', en: 'Universal bonding agent 5 ml', cat: 'restorative', unit: 'bottle', cost: 320, min: 4, batch: true, supplier: 'golden', shelf: [18, 24], use: { base: 0.18, spec: { orthodontics: 0.1 } } },
  { sku: 'RST-007', ar: 'جل حمض الفوسفوريك 37%', en: 'Phosphoric acid etchant gel 37%', cat: 'restorative', unit: 'syringe', cost: 25, min: 15, batch: true, supplier: 'golden', shelf: [24, 36], use: { base: 0.8, spec: { orthodontics: 0.6 } } },
  { sku: 'RST-008', ar: 'إسمنت زجاجي أيونومري للحشو (بودرة/سائل)', en: 'Glass ionomer restorative (powder/liquid)', cat: 'restorative', unit: 'kit', cost: 260, min: 3, batch: true, supplier: 'golden', shelf: [24, 36], use: { base: 0.1, spec: { pediatric: 0.35 } } },
  { sku: 'RST-009', ar: 'بطانة زجاجية أيونومرية معدلة بالراتنج', en: 'Resin-modified glass ionomer liner', cat: 'restorative', unit: 'syringe', cost: 110, min: 4, batch: true, supplier: 'golden', shelf: [18, 30], use: { base: 0.14 } },
  { sku: 'RST-010', ar: 'بطانة هيدروكسيد الكالسيوم', en: 'Calcium hydroxide liner', cat: 'restorative', unit: 'kit', cost: 120, min: 3, batch: true, supplier: 'golden', shelf: [24, 36], use: { base: 0.07, spec: { pediatric: 0.12 } } },
  { sku: 'RST-011', ar: 'حشوة مؤقتة جاهزة', en: 'Temporary filling material', cat: 'restorative', unit: 'pack', cost: 65, min: 6, batch: true, supplier: 'golden', shelf: [24, 36], use: { base: 0.25, spec: { endodontics: 0.8 } } },
  { sku: 'RST-012', ar: 'أشرطة قالب معدنية (12)', en: 'Matrix bands (12)', cat: 'restorative', unit: 'pack', cost: 35, min: 8, supplier: 'golden', use: { base: 0.35, spec: { pediatric: 0.3 } } },
  { sku: 'RST-013', ar: 'أوتاد خشبية متنوعة (100)', en: 'Wooden wedges assorted (100)', cat: 'restorative', unit: 'pack', cost: 28, min: 6, supplier: 'golden', use: { base: 0.25 } },
  { sku: 'RST-014', ar: 'أقراص إنهاء وتلميع', en: 'Finishing & polishing discs', cat: 'restorative', unit: 'pack', cost: 140, min: 4, supplier: 'golden', use: { base: 0.14 } },
  { sku: 'RST-015', ar: 'ورق عض (12 دفتر)', en: 'Articulating paper (12 books)', cat: 'restorative', unit: 'pack', cost: 22, min: 10, supplier: 'golden', use: { base: 0.45, spec: { prosthodontics: 0.7, implantology: 0.3 } } },

  // ── Endodontic ──────────────────────────────────────────────
  { sku: 'END-001', ar: 'مبارد K طول 21 مم #15-40 (6)', en: 'K-files 21 mm #15–40 (6)', cat: 'endodontic', unit: 'pack', cost: 38, min: 12, supplier: 'umc', use: { base: 0.35, spec: { endodontics: 2.2, pediatric: 0.2, orthodontics: 0, oral_surgery: 0, implantology: 0, periodontics: 0 } } },
  { sku: 'END-002', ar: 'مبارد K طول 25 مم #8-10 (6)', en: 'K-files 25 mm #8–10 (6)', cat: 'endodontic', unit: 'pack', cost: 38, min: 6, supplier: 'umc', use: { base: 0.12, spec: { endodontics: 0.9, orthodontics: 0, oral_surgery: 0, implantology: 0, periodontics: 0 } } },
  { sku: 'END-003', ar: 'مبارد H طول 25 مم #15-40 (6)', en: 'H-files 25 mm #15–40 (6)', cat: 'endodontic', unit: 'pack', cost: 40, min: 6, supplier: 'umc', use: { base: 0.1, spec: { endodontics: 0.7, orthodontics: 0, oral_surgery: 0, implantology: 0, periodontics: 0 } } },
  { sku: 'END-004', ar: 'مبارد دوارة نيكل تيتانيوم (6)', en: 'Rotary NiTi files (6)', cat: 'endodontic', unit: 'pack', cost: 280, min: 5, supplier: 'umc', use: { base: 0.1, spec: { endodontics: 1.1, orthodontics: 0, oral_surgery: 0, implantology: 0, periodontics: 0, pediatric: 0 } } },
  { sku: 'END-005', ar: 'أقماع جوتا بيركا #25 (120)', en: 'Gutta-percha points #25 (120)', cat: 'endodontic', unit: 'box', cost: 45, min: 6, batch: true, supplier: 'umc', shelf: [24, 36], use: { base: 0.15, spec: { endodontics: 0.9, orthodontics: 0, oral_surgery: 0, implantology: 0, periodontics: 0 } } },
  { sku: 'END-006', ar: 'أقماع جوتا بيركا مسلوبة .04 متنوعة', en: 'Gutta-percha points .04 taper assorted', cat: 'endodontic', unit: 'box', cost: 55, min: 5, batch: true, supplier: 'umc', shelf: [24, 36], use: { base: 0.1, spec: { endodontics: 0.7, orthodontics: 0, oral_surgery: 0, implantology: 0, periodontics: 0 } } },
  { sku: 'END-007', ar: 'أقماع ورقية #25 (200)', en: 'Paper points #25 (200)', cat: 'endodontic', unit: 'box', cost: 32, min: 10, batch: true, supplier: 'umc', shelf: [36, 48], use: { base: 0.2, spec: { endodontics: 1.3, orthodontics: 0, oral_surgery: 0, implantology: 0, periodontics: 0 } } },
  { sku: 'END-008', ar: 'هيبوكلوريت الصوديوم 5.25% (500 مل)', en: 'Sodium hypochlorite 5.25% (500 ml)', cat: 'endodontic', unit: 'bottle', cost: 28, min: 8, batch: true, supplier: 'umc', shelf: [12, 18], use: { base: 0.25, spec: { endodontics: 1.4, orthodontics: 0, implantology: 0, periodontics: 0.05 } } },
  { sku: 'END-009', ar: 'محلول EDTA 17%', en: 'EDTA 17% solution', cat: 'endodontic', unit: 'bottle', cost: 65, min: 4, batch: true, supplier: 'umc', shelf: [18, 24], use: { base: 0.05, spec: { endodontics: 0.4, orthodontics: 0, oral_surgery: 0, implantology: 0, periodontics: 0 } } },
  { sku: 'END-010', ar: 'مادة حشو قنوات راتنجية', en: 'Resin root canal sealer', cat: 'endodontic', unit: 'kit', cost: 240, min: 3, batch: true, supplier: 'umc', shelf: [18, 30], use: { base: 0.04, spec: { endodontics: 0.3, orthodontics: 0, oral_surgery: 0, implantology: 0, periodontics: 0 } } },
  { sku: 'END-011', ar: 'إبر غسيل قنوات 30G (100)', en: 'Irrigation needles 30G (100)', cat: 'endodontic', unit: 'box', cost: 75, min: 4, batch: true, supplier: 'umc', shelf: [36, 48], use: { base: 0.06, spec: { endodontics: 0.45, orthodontics: 0, implantology: 0 } } },
  { sku: 'END-012', ar: 'أغشية حاجز مطاطي (36)', en: 'Rubber dam sheets (36)', cat: 'endodontic', unit: 'box', cost: 85, min: 4, batch: true, supplier: 'umc', shelf: [24, 36], use: { base: 0.08, spec: { endodontics: 0.4, pediatric: 0.12, orthodontics: 0, oral_surgery: 0, implantology: 0 } } },

  // ── Impression ──────────────────────────────────────────────
  { sku: 'IMP-001', ar: 'ألجينات طبعات (453 غ)', en: 'Alginate impression material (453 g)', cat: 'impression', unit: 'pack', cost: 42, min: 10, batch: true, supplier: 'golden', shelf: [12, 24], use: { base: 0.3, spec: { orthodontics: 1.4, prosthodontics: 0.9, pediatric: 0.2 } } },
  { sku: 'IMP-002', ar: 'سيليكون طبعات معجون (إضافي)', en: 'Addition silicone putty', cat: 'impression', unit: 'kit', cost: 320, min: 3, batch: true, supplier: 'golden', shelf: [18, 24], use: { base: 0.06, spec: { prosthodontics: 0.45, implantology: 0.25 } } },
  { sku: 'IMP-003', ar: 'سيليكون طبعات خفيف (2×50 مل)', en: 'Light-body silicone (2×50 ml)', cat: 'impression', unit: 'pack', cost: 180, min: 4, batch: true, supplier: 'golden', shelf: [18, 24], use: { base: 0.08, spec: { prosthodontics: 0.6, implantology: 0.3 } } },
  { sku: 'IMP-004', ar: 'سيليكون تسجيل العضة', en: 'Bite registration silicone', cat: 'impression', unit: 'pack', cost: 160, min: 2, batch: true, supplier: 'golden', shelf: [18, 24], use: { base: 0.03, spec: { prosthodontics: 0.25, implantology: 0.1 } } },
  { sku: 'IMP-005', ar: 'قوالب طبعات بلاستيكية متنوعة (12)', en: 'Disposable impression trays assorted (12)', cat: 'impression', unit: 'pack', cost: 45, min: 6, supplier: 'golden', use: { base: 0.15, spec: { orthodontics: 0.6, prosthodontics: 0.5, implantology: 0.2 } } },

  // ── Prosthodontic ───────────────────────────────────────────
  { sku: 'PRS-001', ar: 'مادة تيجان مؤقتة بيس-أكريل A2', en: 'Bis-acryl temporary crown material A2', cat: 'prosthodontic', unit: 'cartridge', cost: 290, min: 3, batch: true, supplier: 'golden', shelf: [18, 24], use: { base: 0.04, spec: { prosthodontics: 0.45, implantology: 0.12 } } },
  { sku: 'PRS-002', ar: 'إسمنت مؤقت خالٍ من الأوجينول', en: 'Eugenol-free temporary cement', cat: 'prosthodontic', unit: 'kit', cost: 95, min: 3, batch: true, supplier: 'golden', shelf: [18, 30], use: { base: 0.06, spec: { prosthodontics: 0.4, implantology: 0.12 } } },
  { sku: 'PRS-003', ar: 'إسمنت راتنجي مزدوج التصلب', en: 'Dual-cure resin cement', cat: 'prosthodontic', unit: 'syringe', cost: 520, min: 2, batch: true, supplier: 'golden', shelf: [18, 24], use: { base: 0.02, spec: { prosthodontics: 0.22, implantology: 0.08 } } },
  { sku: 'PRS-004', ar: 'خيط إبعاد اللثة #1', en: 'Gingival retraction cord #1', cat: 'prosthodontic', unit: 'bottle', cost: 75, min: 3, supplier: 'golden', use: { base: 0.04, spec: { prosthodontics: 0.35 } } },
  { sku: 'PRS-005', ar: 'محلول مرقئ (كلوريد الألومنيوم)', en: 'Hemostatic solution (aluminium chloride)', cat: 'prosthodontic', unit: 'bottle', cost: 65, min: 3, batch: true, supplier: 'golden', shelf: [24, 36], use: { base: 0.03, spec: { prosthodontics: 0.2, oral_surgery: 0.12 } } },

  // ── Implants ────────────────────────────────────────────────
  { sku: 'IMPL-001', ar: 'غرسة سنية 4.0 × 10 مم', en: 'Dental implant 4.0 × 10 mm', cat: 'implants', unit: 'piece', cost: 650, min: 5, batch: true, supplier: 'implant', shelf: [48, 60], use: { spec: { implantology: 0.9, oral_surgery: 0.25 } } },
  { sku: 'IMPL-002', ar: 'غرسة سنية 3.5 × 11.5 مم', en: 'Dental implant 3.5 × 11.5 mm', cat: 'implants', unit: 'piece', cost: 650, min: 4, batch: true, supplier: 'implant', shelf: [48, 60], use: { spec: { implantology: 0.6, oral_surgery: 0.15 } } },
  { sku: 'IMPL-003', ar: 'غرسة سنية 4.5 × 8 مم', en: 'Dental implant 4.5 × 8 mm', cat: 'implants', unit: 'piece', cost: 650, min: 3, batch: true, supplier: 'implant', shelf: [48, 60], use: { spec: { implantology: 0.4, oral_surgery: 0.1 } } },
  { sku: 'IMPL-004', ar: 'دعامة شفاء', en: 'Healing abutment', cat: 'implants', unit: 'piece', cost: 140, min: 6, batch: true, supplier: 'implant', shelf: [48, 60], use: { spec: { implantology: 1.6, oral_surgery: 0.4 } } },
  { sku: 'IMPL-005', ar: 'طعم عظمي حيواني المصدر 0.5 غ', en: 'Xenograft bone substitute 0.5 g', cat: 'implants', unit: 'vial', cost: 380, min: 3, batch: true, supplier: 'implant', shelf: [36, 48], use: { spec: { implantology: 0.35, oral_surgery: 0.2, periodontics: 0.08 } } },
  { sku: 'IMPL-006', ar: 'غشاء كولاجين قابل للامتصاص 25×25 مم', en: 'Resorbable collagen membrane 25×25 mm', cat: 'implants', unit: 'piece', cost: 520, min: 2, batch: true, supplier: 'implant', shelf: [36, 48], use: { spec: { implantology: 0.18, oral_surgery: 0.08, periodontics: 0.05 } } },

  // ── Orthodontic ─────────────────────────────────────────────
  { sku: 'ORT-001', ar: 'حاصرات معدنية MBT 0.022 (طقم 20)', en: 'Metal brackets MBT 0.022 (kit of 20)', cat: 'orthodontic', unit: 'kit', cost: 180, min: 4, supplier: 'gulf', use: { spec: { orthodontics: 0.7 } } },
  { sku: 'ORT-002', ar: 'أسلاك نيكل تيتانيوم 0.014 علوي (10)', en: 'NiTi archwire 0.014 upper (10)', cat: 'orthodontic', unit: 'pack', cost: 85, min: 4, supplier: 'gulf', use: { spec: { orthodontics: 0.6 } } },
  { sku: 'ORT-003', ar: 'أربطة مطاطية للتقويم (1000)', en: 'Elastomeric ligatures (1000)', cat: 'orthodontic', unit: 'pack', cost: 60, min: 3, supplier: 'gulf', use: { spec: { orthodontics: 0.45 } } },
  { sku: 'ORT-004', ar: 'لاصق حاصرات ضوئي', en: 'Light-cure orthodontic adhesive', cat: 'orthodontic', unit: 'syringe', cost: 210, min: 2, batch: true, supplier: 'gulf', shelf: [18, 24], use: { spec: { orthodontics: 0.25 } } },

  // ── Infection control ───────────────────────────────────────
  { sku: 'INF-001', ar: 'قفازات نتريل مقاس S (100)', en: 'Nitrile gloves size S (100)', cat: 'infection', unit: 'box', cost: 28, min: 20, supplier: 'elite', use: { base: 2, glove: 'S' } },
  { sku: 'INF-002', ar: 'قفازات نتريل مقاس M (100)', en: 'Nitrile gloves size M (100)', cat: 'infection', unit: 'box', cost: 28, min: 25, supplier: 'elite', use: { base: 2, glove: 'M' } },
  { sku: 'INF-003', ar: 'قفازات نتريل مقاس L (100)', en: 'Nitrile gloves size L (100)', cat: 'infection', unit: 'box', cost: 28, min: 15, supplier: 'elite', use: { base: 2, glove: 'L' } },
  { sku: 'INF-004', ar: 'كمامات جراحية ثلاثية الطبقات (50)', en: 'Surgical masks 3-ply (50)', cat: 'infection', unit: 'box', cost: 18, min: 20, supplier: 'elite', use: { base: 1.1, universal: true } },
  { sku: 'INF-005', ar: 'مرايل مرضى ورقية (500)', en: 'Patient bibs (500)', cat: 'infection', unit: 'pack', cost: 65, min: 5, supplier: 'elite', use: { base: 0.16, universal: true } },
  { sku: 'INF-006', ar: 'أكياس تعقيم ذاتية الإغلاق 90×260 (200)', en: 'Self-seal sterilization pouches 90×260 (200)', cat: 'infection', unit: 'box', cost: 48, min: 12, supplier: 'elite', use: { base: 0.5, universal: true, spec: { oral_surgery: 1, implantology: 0.9 } } },
  { sku: 'INF-007', ar: 'مناديل مطهرة للأسطح (علبة)', en: 'Surface disinfectant wipes (canister)', cat: 'infection', unit: 'pack', cost: 35, min: 12, batch: true, supplier: 'elite', shelf: [18, 24], use: { base: 0.55, universal: true } },
  { sku: 'INF-008', ar: 'معقم يدين كحولي 500 مل', en: 'Alcohol hand sanitizer 500 ml', cat: 'infection', unit: 'bottle', cost: 22, min: 8, batch: true, supplier: 'elite', shelf: [24, 36], use: { base: 0.3, universal: true } },
  { sku: 'INF-009', ar: 'شفاطات لعاب (100)', en: 'Saliva ejectors (100)', cat: 'infection', unit: 'pack', cost: 18, min: 15, supplier: 'elite', use: { base: 0.7, universal: true, spec: { orthodontics: 0.4 } } },
  { sku: 'INF-010', ar: 'واقي وجه شفاف', en: 'Clear face shield', cat: 'infection', unit: 'piece', cost: 12, min: 10, supplier: 'elite', use: { base: 0.2, universal: true } },

  // ── Burs ────────────────────────────────────────────────────
  { sku: 'BUR-001', ar: 'سنابل ماسية كروية FG (5)', en: 'Round diamond burs FG (5)', cat: 'burs', unit: 'pack', cost: 65, min: 8, supplier: 'gulf', use: { base: 0.3, spec: { prosthodontics: 0.4, pediatric: 0.3 } } },
  { sku: 'BUR-002', ar: 'سنابل ماسية مخروطية مسطحة FG (5)', en: 'Flat-end taper diamond burs FG (5)', cat: 'burs', unit: 'pack', cost: 65, min: 8, supplier: 'gulf', use: { base: 0.35, spec: { prosthodontics: 1 } } },
  { sku: 'BUR-003', ar: 'سنابل كاربايد FG #330 (10)', en: 'Carbide burs FG #330 (10)', cat: 'burs', unit: 'pack', cost: 85, min: 6, supplier: 'gulf', use: { base: 0.25, spec: { endodontics: 0.3 } } },
  { sku: 'BUR-004', ar: 'سنابل جراحية طويلة الساق (5)', en: 'Surgical long-shank burs (5)', cat: 'burs', unit: 'pack', cost: 95, min: 4, supplier: 'gulf', use: { spec: { oral_surgery: 0.5, implantology: 0.35 } } },
  { sku: 'BUR-005', ar: 'فناجين وفرش تلميع (100)', en: 'Prophy cups & brushes (100)', cat: 'burs', unit: 'pack', cost: 70, min: 4, supplier: 'gulf', use: { base: 0.1, spec: { periodontics: 0.6, pediatric: 0.25, orthodontics: 0.15 } } },

  // ── Disposables ─────────────────────────────────────────────
  { sku: 'DSP-001', ar: 'لفائف قطنية (1000)', en: 'Cotton rolls (1000)', cat: 'disposables', unit: 'pack', cost: 32, min: 10, supplier: 'elite', use: { base: 0.45, universal: true, spec: { orthodontics: 0.5 } } },
  { sku: 'DSP-002', ar: 'شاش طبي 5×5 سم (200)', en: 'Gauze sponges 5×5 cm (200)', cat: 'disposables', unit: 'pack', cost: 24, min: 10, supplier: 'elite', use: { base: 0.5, universal: true, spec: { oral_surgery: 1.6, implantology: 1.2, periodontics: 0.9 } } },
  { sku: 'DSP-003', ar: 'رؤوس سرنجة هواء/ماء (250)', en: 'Air/water syringe tips (250)', cat: 'disposables', unit: 'pack', cost: 95, min: 4, supplier: 'elite', use: { base: 0.1, universal: true } },
  { sku: 'DSP-004', ar: 'خيوط جراحية حرير 4-0 (12)', en: 'Silk sutures 4-0 (12)', cat: 'disposables', unit: 'box', cost: 120, min: 4, batch: true, supplier: 'elite', shelf: [36, 60], use: { spec: { oral_surgery: 1, implantology: 0.6, periodontics: 0.4, general: 0.03 } } },
  { sku: 'DSP-005', ar: 'ورنيش الفلورايد (50 جرعة)', en: 'Fluoride varnish (50 unit doses)', cat: 'disposables', unit: 'box', cost: 190, min: 3, batch: true, supplier: 'golden', shelf: [18, 24], use: { spec: { pediatric: 0.5, general: 0.04, orthodontics: 0.06 } } },
  { sku: 'DSP-006', ar: 'مادة سد الشقوق والميازيب', en: 'Pit & fissure sealant', cat: 'disposables', unit: 'syringe', cost: 150, min: 3, batch: true, supplier: 'golden', shelf: [18, 24], use: { spec: { pediatric: 0.35, general: 0.03 } } },
  { sku: 'DSP-007', ar: 'معجون تلميع (200 كوب)', en: 'Prophy paste (200 cups)', cat: 'disposables', unit: 'box', cost: 110, min: 3, batch: true, supplier: 'golden', shelf: [24, 36], use: { base: 0.05, spec: { periodontics: 0.35, pediatric: 0.15 } } },
]

/** Equipment item types; individual units are created in equipment.ts. */
export const EQUIPMENT_DEFS: { sku: string, ar: string, en: string, cost: number, min: number, units: number, tagPrefix: string }[] = [
  { sku: 'EQP-001', ar: 'قبضة توربينية عالية السرعة', en: 'High-speed handpiece', cost: 2800, min: 2, units: 4, tagPrefix: 'HS' },
  { sku: 'EQP-002', ar: 'قبضة بطيئة السرعة (كونترا أنجل)', en: 'Low-speed handpiece (contra-angle)', cost: 2200, min: 1, units: 3, tagPrefix: 'LS' },
  { sku: 'EQP-003', ar: 'جهاز تنظيف الجير بالموجات فوق الصوتية', en: 'Ultrasonic scaler', cost: 4600, min: 1, units: 2, tagPrefix: 'US' },
  { sku: 'EQP-004', ar: 'جهاز تصليب ضوئي LED', en: 'LED curing light', cost: 1900, min: 1, units: 2, tagPrefix: 'CL' },
  { sku: 'EQP-005', ar: 'جهاز تحديد قمة الجذر', en: 'Apex locator', cost: 3400, min: 1, units: 2, tagPrefix: 'AL' },
  { sku: 'EQP-006', ar: 'طقم جراحة الزراعة', en: 'Implant surgical kit', cost: 14500, min: 0, units: 1, tagPrefix: 'SK' },
  { sku: 'EQP-007', ar: 'كاميرا داخل الفم', en: 'Intraoral camera', cost: 6200, min: 0, units: 1, tagPrefix: 'IC' },
]

export interface SeedCatalog {
  categories: ItemCategory[]
  categoryByKey: Record<CategoryKey, ItemCategory>
  items: Item[]
  itemBySku: Map<string, Item>
  defBySku: Map<string, ItemDef>
}

export function buildCatalog(rng: Rng): SeedCatalog {
  const categoryByKey = {} as Record<CategoryKey, ItemCategory>
  const categories = CATEGORY_DEFS.map(({ key, ...d }) => {
    const c: ItemCategory = { id: rng.uuid(), ...d, illustration: `/illustrations/${key}.svg` }
    categoryByKey[key] = c
    return c
  })

  const barcode = () => `628${rng.digits(10)}`
  const items: Item[] = []
  const itemBySku = new Map<string, Item>()
  const defBySku = new Map<string, ItemDef>()

  for (const d of ITEM_DEFS) {
    const item: Item = {
      id: rng.uuid(),
      sku: d.sku,
      barcode: barcode(),
      nameAr: d.ar,
      nameEn: d.en,
      categoryId: categoryByKey[d.cat].id,
      type: 'consumable',
      unit: d.unit,
      minStock: d.min,
      unitCost: d.cost,
      trackBatch: !!d.batch,
      trackExpiry: !!d.batch,
      isActive: true,
      imageUrl: null,
    }
    items.push(item)
    itemBySku.set(d.sku, item)
    defBySku.set(d.sku, d)
  }

  for (const d of EQUIPMENT_DEFS) {
    const item: Item = {
      id: rng.uuid(),
      sku: d.sku,
      barcode: barcode(),
      nameAr: d.ar,
      nameEn: d.en,
      categoryId: categoryByKey.equipment.id,
      type: 'equipment',
      unit: 'piece',
      minStock: d.min,
      unitCost: d.cost,
      trackBatch: false,
      trackExpiry: false,
      isActive: true,
      imageUrl: null,
    }
    items.push(item)
    itemBySku.set(d.sku, item)
  }

  return { categories, categoryByKey, items, itemBySku, defBySku }
}
