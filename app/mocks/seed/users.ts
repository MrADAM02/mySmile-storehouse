import type { Specialty, User } from '~/types'
import type { Rng } from './rng'

export type GloveSize = 'S' | 'M' | 'L'

/** Seed-only profile data that drives realistic consumption. */
export interface DentistProfile {
  key: string
  gloveSize: GloveSize
  /** Multipliers on specific SKUs (e.g. the composite outlier). */
  overrides?: Record<string, number>
}

interface UserDef {
  key: string
  nameAr: string
  nameEn: string
  role: User['role']
  specialty: Specialty | null
  email: string
  gloveSize?: GloveSize
  overrides?: Record<string, number>
}

const COMPOSITE_SKUS = ['RST-001', 'RST-002', 'RST-003', 'RST-004', 'RST-005']

const USER_DEFS: UserDef[] = [
  { key: 'owner', nameAr: 'د. خالد العتيبي', nameEn: 'Dr. Khalid Al-Otaibi', role: 'owner', specialty: null, email: 'khalid.alotaibi' },
  { key: 'storekeeper', nameAr: 'فهد الحربي', nameEn: 'Fahad Al-Harbi', role: 'storekeeper', specialty: null, email: 'fahad.alharbi' },
  { key: 'sarah', nameAr: 'د. سارة القحطاني', nameEn: 'Dr. Sarah Al-Qahtani', role: 'dentist', specialty: 'general', email: 'sarah.alqahtani', gloveSize: 'S' },
  { key: 'mohammed', nameAr: 'د. محمد الشهري', nameEn: 'Dr. Mohammed Al-Shehri', role: 'dentist', specialty: 'general', email: 'mohammed.alshehri', gloveSize: 'L' },
  { key: 'turki', nameAr: 'د. تركي البقمي', nameEn: 'Dr. Turki Al-Buqami', role: 'dentist', specialty: 'general', email: 'turki.albuqami', gloveSize: 'M', overrides: Object.fromEntries(COMPOSITE_SKUS.map(s => [s, 2.6])) },
  { key: 'yousef', nameAr: 'د. يوسف المالكي', nameEn: 'Dr. Yousef Al-Malki', role: 'dentist', specialty: 'general', email: 'yousef.almalki', gloveSize: 'M' },
  { key: 'noura', nameAr: 'د. نورة الدوسري', nameEn: 'Dr. Noura Al-Dosari', role: 'dentist', specialty: 'endodontics', email: 'noura.aldosari', gloveSize: 'S' },
  { key: 'abdullah', nameAr: 'د. عبدالله الغامدي', nameEn: 'Dr. Abdullah Al-Ghamdi', role: 'dentist', specialty: 'endodontics', email: 'abdullah.alghamdi', gloveSize: 'M' },
  { key: 'reem', nameAr: 'د. ريم الزهراني', nameEn: 'Dr. Reem Al-Zahrani', role: 'dentist', specialty: 'orthodontics', email: 'reem.alzahrani', gloveSize: 'S' },
  { key: 'faisal', nameAr: 'د. فيصل المطيري', nameEn: 'Dr. Faisal Al-Mutairi', role: 'dentist', specialty: 'prosthodontics', email: 'faisal.almutairi', gloveSize: 'L' },
  { key: 'majed', nameAr: 'د. ماجد السبيعي', nameEn: 'Dr. Majed Al-Subaie', role: 'dentist', specialty: 'oral_surgery', email: 'majed.alsubaie', gloveSize: 'L' },
  { key: 'hind', nameAr: 'د. هند العنزي', nameEn: 'Dr. Hind Al-Anazi', role: 'dentist', specialty: 'pediatric', email: 'hind.alanazi', gloveSize: 'M' },
  { key: 'lama', nameAr: 'د. لمى الشمري', nameEn: 'Dr. Lama Al-Shammari', role: 'dentist', specialty: 'implantology', email: 'lama.alshammari', gloveSize: 'S' },
  { key: 'amal', nameAr: 'د. أمل الرشيدي', nameEn: 'Dr. Amal Al-Rashidi', role: 'dentist', specialty: 'periodontics', email: 'amal.alrashidi', gloveSize: 'M' },
]

export interface SeedUsers {
  users: User[]
  byKey: Record<string, User>
  owner: User
  storekeeper: User
  dentists: User[]
  profiles: Map<string, DentistProfile>
}

export function buildUsers(rng: Rng): SeedUsers {
  const byKey: Record<string, User> = {}
  const profiles = new Map<string, DentistProfile>()
  const users = USER_DEFS.map((d) => {
    const user: User = {
      id: rng.uuid(),
      nameAr: d.nameAr,
      nameEn: d.nameEn,
      role: d.role,
      specialty: d.specialty,
      email: `${d.email}@ebtisamaty.sa`,
      phone: `+9665${rng.int(0, 9)}${rng.digits(7)}`,
      isActive: true,
    }
    byKey[d.key] = user
    if (d.role === 'dentist') profiles.set(user.id, { key: d.key, gloveSize: d.gloveSize ?? 'M', overrides: d.overrides })
    return user
  })
  return {
    users,
    byKey,
    owner: byKey.owner!,
    storekeeper: byKey.storekeeper!,
    dentists: users.filter(u => u.role === 'dentist'),
    profiles,
  }
}
