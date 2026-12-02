export const WEATHER_OPTIONS = [
  'Clear / Sunny',
  'Cloudy',
  'Light Rain',
  'Heavy Rain',
  'Storm / Halted',
] as const

export type SiteWeather = (typeof WEATHER_OPTIONS)[number]

export interface SiteReportPhotoMeta {
  path: string
  fileName: string
  capturedAt: string
  sizeBytes?: number
}

export interface DailySiteReport {
  id: string
  created_at: string
  updated_at: string
  user_id: string
  project_id: string
  report_date: string
  weather: SiteWeather
  masons_count: number
  helpers_count: number
  skilled_count: number
  work_done: string
  materials_consumed: string | null
  issues_blockers: string | null
  next_day_plan: string | null
  photo_paths: SiteReportPhotoMeta[]
  project?: {
    id: string
    name: string
    project_code: string
    site_address?: string
  }
}

export type DailySiteReportInsert = Omit<
  DailySiteReport,
  'id' | 'created_at' | 'updated_at' | 'user_id' | 'project'
>
