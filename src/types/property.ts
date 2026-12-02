export const TRANSACTION_TYPES = ['buy', 'rent'] as const
export type TransactionType = (typeof TRANSACTION_TYPES)[number]

export const PROPERTY_TYPES = [
  'plot',
  'house',
  'apartment',
  'commercial',
  'warehouse',
] as const
export type PropertyType = (typeof PROPERTY_TYPES)[number]

export const PRICE_UNITS = ['total', 'per_katha', 'per_month'] as const
export type PriceUnit = (typeof PRICE_UNITS)[number]

export const PROPERTY_STATUSES = ['available', 'under_offer', 'closed'] as const
export type PropertyStatus = (typeof PROPERTY_STATUSES)[number]

export const ASSAM_MARKETPLACE_LOCATIONS = [
  { district: 'Morigaon', locality: 'Morigaon Town', lat: 26.2528, lng: 92.3423 },
  { district: 'Morigaon', locality: 'Jagiroad', lat: 26.1211, lng: 92.1931 },
  { district: 'Morigaon', locality: 'Dharamtul', lat: 26.1667, lng: 92.3500 },
  { district: 'Morigaon', locality: 'Bhurbandha', lat: 26.2750, lng: 92.2917 },
  { district: 'Morigaon', locality: 'Mayong', lat: 26.2553, lng: 92.0436 },
  { district: 'Nagaon', locality: 'Nagaon Town', lat: 26.3464, lng: 92.6840 },
  { district: 'Kamrup Metro', locality: 'Guwahati', lat: 26.1445, lng: 91.7362 },
] as const

export interface PublicProperty {
  id: string
  created_at: string
  listing_code: string
  transaction_type: TransactionType
  property_type: PropertyType
  title: string
  description: string | null
  district: string
  locality: string
  latitude: number | null
  longitude: number | null
  area_sqft: number
  frontage_ft: number | null
  road_width_ft: number | null
  price_inr: number
  price_unit: PriceUnit
  is_verified: boolean
  verification_badge: string | null
  status: PropertyStatus
  cover_image_url: string | null
  gallery_urls: string[]
}

export interface PropertyRecord extends PublicProperty {
  updated_at: string
  created_by: string | null
  is_public: boolean
  owner_name: string | null
  owner_phone: string | null
}

export type PropertyInsert = Omit<
  PropertyRecord,
  'id' | 'created_at' | 'updated_at' | 'created_by'
>

export interface PublicContractor {
  id: string
  full_name: string
  skill_category: string
  service_areas: string[]
  experience_years: number
  availability: 'Available' | 'Busy'
  rating: number
}

/**
 * Assam Land Area Converter:
 * 1 Bigha = 5 Katha = 100 Lessa = 14,400 sq. ft.
 * 1 Katha = 2,880 sq. ft. | 1 Lessa = 144 sq. ft.
 */
export function formatAssamArea(sqFt: number): string {
  const total = Math.max(0, Number(sqFt) || 0)
  if (total === 0) return '0 Lessa'

  const bigha = Math.floor(total / 14400)
  const remAfterBigha = total - bigha * 14400
  const katha = Math.floor(remAfterBigha / 2880)
  const remAfterKatha = remAfterBigha - katha * 2880
  const lessa = Math.round((remAfterKatha / 144) * 10) / 10

  const parts: string[] = []
  if (bigha > 0) parts.push(`${bigha} Bigha`)
  if (katha > 0) parts.push(`${katha} Katha`)
  if (lessa > 0 || parts.length === 0) parts.push(`${lessa} Lessa`)
  return parts.join(' · ')
}

/**
 * Haversine distance in kilometers between two GPS coordinates.
 */
export function haversineDistanceKm(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180
  const R = 6371
  const dLat = toRad(lat2 - lat1)
  const dLon = toRad(lon2 - lon1)
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2)
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))
  return Math.round(R * c * 10) / 10
}
