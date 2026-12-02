import { useState } from 'react'
import {
  Camera,
  CloudSun,
  Users,
  AlertTriangle,
  ArrowRight,
  Trash2,
  AlertCircle,
} from 'lucide-react'
import type { DailySiteReport } from '../types/siteReport'
import {
  deleteDailySiteReport,
  getSitePhotoSignedUrl,
} from '../services/siteReportService'

interface SiteReportsListProps {
  reports: DailySiteReport[]
  canDelete: boolean
  onReload: () => Promise<void> | void
}

export function SiteReportsList({
  reports,
  canDelete,
  onReload,
}: SiteReportsListProps) {
  const [busyId, setBusyId] = useState<string | null>(null)
  const [actionError, setActionError] = useState<string | null>(null)

  async function handleOpenPhoto(path: string) {
    setActionError(null)
    const res = await getSitePhotoSignedUrl(path)
    if (res.data) {
      window.open(res.data, '_blank', 'noopener,noreferrer')
    } else if (res.error) {
      setActionError(res.error)
    }
  }

  async function handleDelete(report: DailySiteReport) {
    if (!window.confirm('Delete this Daily Site Report and its photos?')) return
    setBusyId(report.id)
    setActionError(null)
    const res = await deleteDailySiteReport(report.id, report.photo_paths || [])
    setBusyId(null)
    if (res.error) {
      setActionError(res.error)
      return
    }
    await onReload()
  }

  if (reports.length === 0) {
    return (
      <div className="bg-white rounded-xl border border-dashed border-gray-300 p-8 text-center">
        <CloudSun className="h-8 w-8 text-gray-400 mx-auto mb-2" />
        <p className="text-sm font-semibold text-gray-800">No Daily Site Reports submitted yet</p>
        <p className="text-xs text-gray-500 mt-1">
          Site supervisors & civil engineers can log daily progress, crew strength, weather, and timestamped site photos.
        </p>
      </div>
    )
  }

  return (
    <div className="space-y-4">
      {actionError && (
        <div className="p-3 bg-red-50 border border-red-200 text-red-700 text-xs rounded-lg flex items-center gap-2">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{actionError}</span>
        </div>
      )}

      {reports.map((rep) => {
        const totalCrew =
          (rep.masons_count || 0) + (rep.helpers_count || 0) + (rep.skilled_count || 0)
        const photos = Array.isArray(rep.photo_paths) ? rep.photo_paths : []

        return (
          <div
            key={rep.id}
            className="bg-white rounded-xl border border-gray-200 p-4 sm:p-5 space-y-3"
          >
            <div className="flex flex-wrap items-start justify-between gap-2 border-b border-gray-100 pb-3">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-mono font-bold bg-gray-100 text-gray-800 px-2 py-0.5 rounded">
                    {new Date(rep.report_date).toLocaleDateString('en-IN', {
                      day: '2-digit',
                      month: 'short',
                      year: 'numeric',
                    })}
                  </span>
                  {rep.project && (
                    <span className="text-sm font-bold text-gray-900">
                      {rep.project.project_code} — {rep.project.name}
                    </span>
                  )}
                  <span className="text-xs font-medium bg-sky-50 text-sky-800 px-2 py-0.5 rounded-full">
                    {rep.weather}
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-3 text-xs text-gray-500 mt-1.5">
                  <span className="inline-flex items-center gap-1 font-medium text-gray-700">
                    <Users className="h-3.5 w-3.5 text-primary-700" />
                    Crew: {totalCrew} ({rep.masons_count}M / {rep.helpers_count}H / {rep.skilled_count}S)
                  </span>
                </div>
              </div>

              {canDelete && (
                <button
                  type="button"
                  onClick={() => handleDelete(rep)}
                  disabled={busyId === rep.id}
                  className="p-1.5 text-gray-400 hover:text-red-600 rounded-lg hover:bg-red-50 disabled:opacity-50"
                  title="Delete report"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              )}
            </div>

            <div className="text-sm text-gray-800 whitespace-pre-wrap">{rep.work_done}</div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
              {rep.materials_consumed && (
                <div className="bg-gray-50 rounded-lg p-2.5 border border-gray-200">
                  <span className="font-semibold text-gray-700 block mb-0.5">Materials Used</span>
                  <span className="text-gray-600">{rep.materials_consumed}</span>
                </div>
              )}
              {rep.issues_blockers && (
                <div className="bg-amber-50 rounded-lg p-2.5 border border-amber-200">
                  <span className="font-semibold text-amber-900 flex items-center gap-1 mb-0.5">
                    <AlertTriangle className="h-3.5 w-3.5" /> Issues / Blockers
                  </span>
                  <span className="text-amber-800">{rep.issues_blockers}</span>
                </div>
              )}
              {rep.next_day_plan && (
                <div className="bg-emerald-50 rounded-lg p-2.5 border border-emerald-200">
                  <span className="font-semibold text-emerald-900 flex items-center gap-1 mb-0.5">
                    <ArrowRight className="h-3.5 w-3.5" /> Next-Day Plan
                  </span>
                  <span className="text-emerald-800">{rep.next_day_plan}</span>
                </div>
              )}
            </div>

            {photos.length > 0 && (
              <div className="flex flex-wrap gap-2 pt-1">
                {photos.map((photo, idx) => (
                  <button
                    key={`${photo.path}-${idx}`}
                    type="button"
                    onClick={() => handleOpenPhoto(photo.path)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-indigo-50 text-indigo-800 border border-indigo-200 hover:bg-indigo-100"
                  >
                    <Camera className="h-3.5 w-3.5" />
                    Photo #{idx + 1} (
                    {new Date(photo.capturedAt).toLocaleTimeString('en-IN', {
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                    )
                  </button>
                ))}
              </div>
            )}
          </div>
        )
      })}
    </div>
  )
}
