import { useState } from 'react'
import { Camera, CloudSun, Minus, Plus, X, AlertCircle } from 'lucide-react'
import { WEATHER_OPTIONS, type SiteWeather, type SiteReportPhotoMeta } from '../types/siteReport'
import type { Project } from '../types/project'
import { createDailySiteReport, uploadCompressedSitePhoto } from '../services/siteReportService'

interface SiteReportComposerModalProps {
  open: boolean
  projects: Project[]
  fixedProjectId?: string
  onClose: () => void
  onCreated: () => Promise<void> | void
}

function Stepper({
  label,
  value,
  onChange,
}: {
  label: string
  value: number
  onChange: (n: number) => void
}) {
  return (
    <div className="bg-gray-50 border border-gray-200 rounded-xl p-2.5 text-center">
      <span className="block text-[11px] font-semibold text-gray-600 mb-1.5">{label}</span>
      <div className="flex items-center justify-between gap-1">
        <button
          type="button"
          onClick={() => onChange(Math.max(0, value - 1))}
          className="h-9 w-9 rounded-lg bg-white border border-gray-300 flex items-center justify-center text-gray-700 active:bg-gray-100"
          aria-label={`Decrease ${label}`}
        >
          <Minus className="h-4 w-4" />
        </button>
        <span className="text-base font-bold font-mono text-gray-900 min-w-[2ch]">{value}</span>
        <button
          type="button"
          onClick={() => onChange(value + 1)}
          className="h-9 w-9 rounded-lg bg-white border border-gray-300 flex items-center justify-center text-gray-700 active:bg-gray-100"
          aria-label={`Increase ${label}`}
        >
          <Plus className="h-4 w-4" />
        </button>
      </div>
    </div>
  )
}

export function SiteReportComposerModal({
  open,
  projects,
  fixedProjectId,
  onClose,
  onCreated,
}: SiteReportComposerModalProps) {
  const [projectId, setProjectId] = useState(fixedProjectId || '')
  const [reportDate, setReportDate] = useState(() => new Date().toISOString().split('T')[0])
  const [weather, setWeather] = useState<SiteWeather>('Clear / Sunny')
  const [masonsCount, setMasonsCount] = useState(2)
  const [helpersCount, setHelpersCount] = useState(4)
  const [skilledCount, setSkilledCount] = useState(0)
  const [workDone, setWorkDone] = useState('')
  const [materialsConsumed, setMaterialsConsumed] = useState('')
  const [issuesBlockers, setIssuesBlockers] = useState('')
  const [nextDayPlan, setNextDayPlan] = useState('')
  const [photoFiles, setPhotoFiles] = useState<File[]>([])
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  if (!open) return null

  const targetProjectId = fixedProjectId || projectId

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!targetProjectId) {
      setError('Please select a construction project site.')
      return
    }
    if (workDone.trim().length < 3) {
      setError('Please describe today’s site progress.')
      return
    }

    setSaving(true)
    setError(null)

    const uploadedPhotos: SiteReportPhotoMeta[] = []
    for (const file of photoFiles) {
      const up = await uploadCompressedSitePhoto(targetProjectId, file)
      if (up.error || !up.data) {
        setSaving(false)
        setError(up.error || 'Failed to upload compressed site photo.')
        return
      }
      uploadedPhotos.push(up.data)
    }

    const res = await createDailySiteReport({
      project_id: targetProjectId,
      report_date: reportDate,
      weather,
      masons_count: masonsCount,
      helpers_count: helpersCount,
      skilled_count: skilledCount,
      work_done: workDone.trim(),
      materials_consumed: materialsConsumed.trim() || null,
      issues_blockers: issuesBlockers.trim() || null,
      next_day_plan: nextDayPlan.trim() || null,
      photo_paths: uploadedPhotos,
    })

    setSaving(false)
    if (res.error) {
      setError(res.error)
      return
    }

    setWorkDone('')
    setMaterialsConsumed('')
    setIssuesBlockers('')
    setNextDayPlan('')
    setPhotoFiles([])
    onClose()
    await onCreated()
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/55 sm:p-4 overflow-y-auto">
      <div className="bg-white rounded-t-2xl sm:rounded-2xl shadow-xl border border-gray-200 w-full max-w-xl max-h-[92vh] overflow-y-auto">
        <div className="sticky top-0 z-10 flex items-center justify-between px-5 py-4 border-b bg-gray-50">
          <h3 className="text-base font-bold text-gray-900 flex items-center gap-2">
            <CloudSun className="h-5 w-5 text-primary-700" />
            Submit Daily Site Report
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-gray-400 hover:text-gray-700 hover:bg-gray-200"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4 text-xs">
          {error && (
            <div className="p-3 bg-red-50 border border-red-200 text-red-700 rounded-lg flex items-center gap-2">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {!fixedProjectId && (
              <div>
                <label className="block font-semibold text-gray-700 mb-1">Project Site *</label>
                <select
                  required
                  value={projectId}
                  onChange={(e) => setProjectId(e.target.value)}
                  className="w-full px-3 py-2.5 border border-gray-300 rounded-lg text-sm"
                >
                  <option value="">Select site...</option>
                  {projects.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.project_code} — {p.name}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div>
              <label className="block font-semibold text-gray-700 mb-1">Report Date *</label>
              <input
                type="date"
                required
                value={reportDate}
                onChange={(e) => setReportDate(e.target.value)}
                className="w-full px-3 py-2.5 border border-gray-300 rounded-lg text-sm"
              />
            </div>

            <div className={fixedProjectId ? '' : 'sm:col-span-2'}>
              <label className="block font-semibold text-gray-700 mb-1">Site Weather</label>
              <div className="flex flex-wrap gap-1.5">
                {WEATHER_OPTIONS.map((w) => (
                  <button
                    key={w}
                    type="button"
                    onClick={() => setWeather(w)}
                    className={`px-3 py-1.5 rounded-full font-semibold border transition-colors ${
                      weather === w
                        ? 'bg-primary-950 text-white border-primary-950'
                        : 'bg-white text-gray-700 border-gray-300'
                    }`}
                  >
                    {w}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Mobile Worker Steppers */}
          <div className="grid grid-cols-3 gap-2.5">
            <Stepper label="Masons" value={masonsCount} onChange={setMasonsCount} />
            <Stepper label="Helpers" value={helpersCount} onChange={setHelpersCount} />
            <Stepper label="Skilled / Bar" value={skilledCount} onChange={setSkilledCount} />
          </div>

          <div>
            <label className="block font-semibold text-gray-700 mb-1">Work Executed Today *</label>
            <textarea
              rows={3}
              required
              value={workDone}
              onChange={(e) => setWorkDone(e.target.value)}
              placeholder="e.g. Shuttering completed for first-floor beam grid B1-B6; 6 columns cured."
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-gray-700 mb-1">Materials Consumed</label>
              <input
                type="text"
                value={materialsConsumed}
                onChange={(e) => setMaterialsConsumed(e.target.value)}
                placeholder="e.g. 24 bags cement, 180 cft sand"
                className="w-full px-3 py-2 border border-gray-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block font-semibold text-gray-700 mb-1">Issues / Blockers</label>
              <input
                type="text"
                value={issuesBlockers}
                onChange={(e) => setIssuesBlockers(e.target.value)}
                placeholder="e.g. Water pump repair needed"
                className="w-full px-3 py-2 border border-gray-300 rounded-lg"
              />
            </div>
          </div>

          <div>
            <label className="block font-semibold text-gray-700 mb-1">Next-Day Plan</label>
            <input
              type="text"
              value={nextDayPlan}
              onChange={(e) => setNextDayPlan(e.target.value)}
              placeholder="e.g. Steel bar binding for slab panel S1-S4"
              className="w-full px-3 py-2 border border-gray-300 rounded-lg"
            />
          </div>

          {/* Compressed Timestamp Photo Uploader */}
          <div>
            <label className="block font-semibold text-gray-700 mb-1">
              Site Progress Photos (Auto-Compressed & Timestamped)
            </label>
            <label className="flex items-center justify-center gap-2 p-4 border-2 border-dashed border-gray-300 rounded-xl text-gray-600 hover:bg-gray-50 cursor-pointer">
              <Camera className="h-5 w-5 text-primary-700" />
              <span className="font-medium">
                {photoFiles.length > 0
                  ? `${photoFiles.length} photo${photoFiles.length > 1 ? 's' : ''} ready for compression & upload`
                  : 'Tap to capture site camera photo or choose gallery images'}
              </span>
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                capture="environment"
                multiple
                onChange={(e) => setPhotoFiles(Array.from(e.target.files || []).slice(0, 5))}
                className="hidden"
              />
            </label>
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 border border-gray-300 rounded-lg font-medium text-gray-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2.5 bg-primary-950 text-white rounded-lg font-semibold hover:bg-primary-900 disabled:opacity-50"
            >
              {saving ? 'Compressing & Submitting...' : 'Submit Site Report'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
