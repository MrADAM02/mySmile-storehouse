import type { Id, Localized } from './common'

export type Role = 'owner' | 'storekeeper' | 'dentist'

export type Specialty =
  | 'general'
  | 'endodontics'
  | 'orthodontics'
  | 'prosthodontics'
  | 'oral_surgery'
  | 'pediatric'
  | 'implantology'
  | 'periodontics'

/** Avatar initials are derived from the localized name in the UI. */
export interface User extends Localized {
  id: Id
  role: Role
  specialty: Specialty | null
  email: string
  phone: string
  isActive: boolean
}

export interface LoginOptions {
  owner: User
  storekeeper: User
  dentists: User[]
}
