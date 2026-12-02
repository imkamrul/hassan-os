export const RATE_LIBRARY_CATEGORIES = [
  'Civil & Earthwork',
  'RCC & Steel',
  'Masonry & Plaster',
  'Flooring & Tiling',
  'Doors & Windows',
  'Plumbing & Sanitary',
  'Electrical',
  'Painting & Finishing',
  'Waterproofing',
  'Consultancy / Design',
] as const

export type RateLibraryCategory = (typeof RATE_LIBRARY_CATEGORIES)[number]

export interface RateLibraryItem {
  id: string
  created_at: string
  updated_at: string
  user_id: string
  item_code: string
  category: string
  name: string
  description: string | null
  unit: string
  material_rate: number
  labor_rate: number
  equipment_rate: number
  unit_rate: number
  gst_rate: number
  is_active: boolean
}

export type RateLibraryInsert = Omit<
  RateLibraryItem,
  'id' | 'created_at' | 'updated_at' | 'user_id' | 'unit_rate'
>

export type RateLibraryUpdate = Partial<RateLibraryInsert>
