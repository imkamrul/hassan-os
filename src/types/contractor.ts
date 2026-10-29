export const CONTRACTOR_ENTITY_TYPES = ['individual', 'business'] as const
export type ContractorEntityType = (typeof CONTRACTOR_ENTITY_TYPES)[number]

export const RATE_UNITS = [
  'per_day',
  'per_sqft',
  'per_hour',
  'lumpsum',
] as const
export type RateUnit = (typeof RATE_UNITS)[number]

export const COMMON_TRADES = [
  'Masonry/Brickwork',
  'RCC Work',
  'Flooring- Tile, Marble, Epoxy others',
  'Paint',
  'Electrical Works',
  'False Ceiling',
  'Interior Furniture',
  'Other Mention',
] as const

export const ASSAM_DISTRICTS = [
  'Baksa',
  'Barpeta',
  'Biswanath',
  'Bongaigaon',
  'Cachar',
  'Charaideo',
  'Chirang',
  'Darrang',
  'Dhemaji',
  'Dhubri',
  'Dibrugarh',
  'Dima Hasao',
  'Goalpara',
  'Golaghat',
  'Hailakandi',
  'Hojai',
  'Jorhat',
  'Kamrup Metropolitan',
  'Kamrup Rural',
  'Karbi Anglong',
  'Karimganj',
  'Kokrajhar',
  'Lakhimpur',
  'Majuli',
  'Morigaon',
  'Nagaon',
  'Nalbari',
  'Sivasagar',
  'Sonitpur',
  'South Salmara-Mankachar',
  'Tamulpur',
  'Tinsukia',
  'Udalguri',
  'West Karbi Anglong',
] as const

export interface Contractor {
  id: string
  created_at: string
  updated_at: string
  user_id: string

  name: string
  entity_type: ContractorEntityType
  trade: string

  phone: string
  email: string | null
  address: string | null
  service_area: string | null

  rate_amount: number | null
  rate_unit: RateUnit | null

  is_active: boolean
  notes: string | null
}

export type ContractorInsert = Omit<Contractor, 'id' | 'created_at' | 'updated_at' | 'user_id'>
export type ContractorUpdate = Partial<ContractorInsert>

export const ASSIGNMENT_STATUSES = ['assigned', 'active', 'completed', 'terminated'] as const
export type AssignmentStatus = (typeof ASSIGNMENT_STATUSES)[number]

export interface ProjectContractor {
  id: string
  created_at: string
  updated_at: string
  user_id: string

  project_id: string
  contractor_id: string

  role_on_project: string
  agreed_rate: number | null
  rate_unit: RateUnit | null

  start_date: string | null
  end_date: string | null
  status: AssignmentStatus
  notes: string | null

  // Relational joins
  contractor?: {
    id: string
    name: string
    phone: string
    trade: string
    entity_type: ContractorEntityType
  }
  project?: {
    id: string
    name: string
    project_code: string
    site_address: string
    status: string
  }
}

export type ProjectContractorInsert = Omit<ProjectContractor, 'id' | 'created_at' | 'updated_at' | 'user_id' | 'contractor' | 'project'>
export type ProjectContractorUpdate = Partial<ProjectContractorInsert>
