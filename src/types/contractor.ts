export const CONTRACTOR_ENTITY_TYPES = ['individual', 'business'] as const
export type ContractorEntityType = (typeof CONTRACTOR_ENTITY_TYPES)[number]

export const RATE_UNITS = [
  'per_day',
  'per_sqft',
  'per_hour',
  'lumpsum',
] as const
export type RateUnit = (typeof RATE_UNITS)[number]

export const CONTRACTOR_SPECIALIZATIONS = [
  'Masonry / Brickwork',
  'RCC Work',
  'Flooring — Tile',
  'Flooring — Marble',
  'Flooring — Epoxy',
  'Other Flooring',
  'Painting',
  'Electrical Works',
  'False Ceiling',
  'Interior Furniture',
  'Plumbing',
  'Carpentry',
  'Waterproofing',
  'Fabrication / Welding',
  'Other — Specify',
] as const
export type ContractorSpecialization = (typeof CONTRACTOR_SPECIALIZATIONS)[number]

// Maintain COMMON_TRADES for backward-compatibility aliases
export const COMMON_TRADES = CONTRACTOR_SPECIALIZATIONS

export const ASSAM_DISTRICTS = [
  'Bajali',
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
  'Kamrup',
  'Kamrup Metropolitan',
  'Karbi Anglong',
  'Kokrajhar',
  'Lakhimpur',
  'Majuli',
  'Morigaon',
  'Nagaon',
  'Nalbari',
  'Sivasagar',
  'Sonitpur',
  'South Salmara-Mankachar',
  'Sribhumi (formerly Karimganj)',
  'Tamulpur',
  'Tinsukia',
  'Udalguri',
  'West Karbi Anglong',
] as const
export type AssamDistrict = (typeof ASSAM_DISTRICTS)[number]

export interface Contractor {
  id: string
  created_at: string
  updated_at: string
  user_id: string

  name: string
  entity_type: ContractorEntityType
  trade: string // Primary Trade / Specialization
  trade_other?: string | null // Custom specification when 'Other — Specify' is chosen

  phone: string
  email: string | null
  address: string | null
  service_area: string | null // Comma-separated or legacy text representation of served areas
  service_districts?: string[] | null // Structured array of served districts

  rate_amount: number | null
  rate_unit: RateUnit | null

  is_active: boolean
  notes: string | null

  party_type?: 'contractor' | 'supplier' | 'both'
  gstin?: string | null
  rating_avg?: number
  rating_count?: number
}

export interface ContractorRating {
  id: string
  created_at: string
  user_id: string
  contractor_id: string
  project_id: string | null
  quality_score: number
  timeliness_score: number
  safety_score: number
  overall_score: number
  review_notes: string | null
  project?: {
    id: string
    name: string
    project_code: string
  } | null
}

export type ContractorRatingInsert = Omit<
  ContractorRating,
  'id' | 'created_at' | 'user_id' | 'overall_score' | 'project'
>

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
