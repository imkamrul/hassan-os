import { supabase, isSupabaseConfigured } from '../lib/supabase'
import { sanitizeServiceError } from '../lib/postgrest'
import { compressSitePhotoWithTimestamp } from '../lib/imageCompression'
import type {
  DailySiteReport,
  DailySiteReportInsert,
  SiteReportPhotoMeta,
} from '../types/siteReport'

export interface ServiceResult<T> {
  data: T | null
  error: string | null
}

function notConfigured<T>(fallback: T | null = null): ServiceResult<T> {
  return {
    data: fallback,
    error: 'Supabase is not configured. Add credentials to .env and restart.',
  }
}

export async function fetchDailySiteReports(
  projectId?: string
): Promise<ServiceResult<DailySiteReport[]>> {
  if (!isSupabaseConfigured || !supabase) return notConfigured([])

  let q = supabase
    .from('daily_site_reports')
    .select(`
      *,
      project:projects ( id, name, project_code, site_address )
    `)
    .order('report_date', { ascending: false })
    .order('created_at', { ascending: false })

  if (projectId) {
    q = q.eq('project_id', projectId)
  }

  const { data, error } = await q
  if (error) {
    if (error.code === '42P01' || error.code === 'PGRST205') {
      return {
        data: [],
        error: 'Daily Site Reports require Migration 020 in Supabase SQL Editor.',
      }
    }
    return {
      data: null,
      error: sanitizeServiceError(error, 'load daily site reports', 'SiteReportService'),
    }
  }
  return { data: (data as DailySiteReport[]) || [], error: null }
}

const ALLOWED_IMAGE_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp'])
const MAX_RAW_PHOTO_BYTES = 12 * 1024 * 1024

export async function uploadCompressedSitePhoto(
  projectId: string,
  file: File
): Promise<ServiceResult<SiteReportPhotoMeta>> {
  if (!isSupabaseConfigured || !supabase) return notConfigured()

  if (!ALLOWED_IMAGE_TYPES.has(file.type)) {
    return {
      data: null,
      error: 'Unsupported photo format. Upload JPG, PNG, or WEBP.',
    }
  }
  if (file.size > MAX_RAW_PHOTO_BYTES) {
    return {
      data: null,
      error: 'Source photo exceeds 12 MB limit.',
    }
  }

  const compressed = await compressSitePhotoWithTimestamp(file)
  const storagePath = `${projectId}/${Date.now()}_${compressed.fileName}`

  const { error } = await supabase.storage
    .from('site-report-photos')
    .upload(storagePath, compressed.blob, {
      contentType: 'image/jpeg',
      upsert: false,
    })

  if (error) {
    return {
      data: null,
      error: sanitizeServiceError(error, 'upload site photo', 'SiteReportService'),
    }
  }

  return {
    data: {
      path: storagePath,
      fileName: compressed.fileName,
      capturedAt: compressed.capturedAt,
      sizeBytes: compressed.sizeBytes,
    },
    error: null,
  }
}

export async function getSitePhotoSignedUrl(storagePath: string): Promise<ServiceResult<string>> {
  if (!isSupabaseConfigured || !supabase) return notConfigured()

  const { data, error } = await supabase.storage
    .from('site-report-photos')
    .createSignedUrl(storagePath, 300)

  if (error || !data?.signedUrl) {
    return {
      data: null,
      error: sanitizeServiceError(error, 'load site photo URL', 'SiteReportService'),
    }
  }
  return { data: data.signedUrl, error: null }
}

export async function createDailySiteReport(
  payload: DailySiteReportInsert
): Promise<ServiceResult<DailySiteReport>> {
  if (!isSupabaseConfigured || !supabase) return notConfigured()

  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { data: null, error: 'You must be signed in to submit site reports.' }

  const { data, error } = await supabase
    .from('daily_site_reports')
    .insert({ ...payload, user_id: user.id })
    .select(`
      *,
      project:projects ( id, name, project_code, site_address )
    `)
    .single()

  if (error) {
    return {
      data: null,
      error: sanitizeServiceError(error, 'save daily site report', 'SiteReportService'),
    }
  }
  return { data: data as DailySiteReport, error: null }
}

export async function deleteDailySiteReport(
  id: string,
  photos: SiteReportPhotoMeta[] = []
): Promise<ServiceResult<boolean>> {
  if (!isSupabaseConfigured || !supabase) return notConfigured(false)

  const { error } = await supabase.from('daily_site_reports').delete().eq('id', id)
  if (error) {
    return {
      data: false,
      error: sanitizeServiceError(error, 'delete daily site report', 'SiteReportService'),
    }
  }

  const paths = photos.map((p) => p.path).filter(Boolean)
  if (paths.length > 0) {
    await supabase.storage.from('site-report-photos').remove(paths)
  }

  return { data: true, error: null }
}
