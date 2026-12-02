import { useState, useMemo } from 'react'
import { Plus, CloudSun, AlertCircle } from 'lucide-react'
import { PageHeader } from '../components/PageHeader'
import { SiteReportsList } from '../components/SiteReportsList'
import { SiteReportComposerModal } from '../components/SiteReportComposerModal'
import { useAuth } from '../context/useAuth'
import { useProjects } from '../hooks/useProjects'
import { useSiteReports } from '../hooks/useSiteReports'

function getTodayIsoDate(): string {
  return new Date().toISOString().split('T')[0]
}

export function SiteReportsPage() {
  const { role } = useAuth()
  const { projects } = useProjects()
  const [projectFilter, setProjectFilter] = useState<string>('all')
  const [showComposer, setShowComposer] = useState(false)

  const { reports, loading, error, reload } = useSiteReports(
    projectFilter === 'all' ? undefined : projectFilter
  )

  const canSubmit = Boolean(
    role && ['super_admin', 'operations_manager', 'project_manager', 'civil_engineer', 'site_supervisor'].includes(role)
  )
  const canDelete = Boolean(role && ['super_admin', 'operations_manager'].includes(role))

  const todayCount = useMemo(() => {
    const today = getTodayIsoDate()
    return reports.filter((r) => r.report_date === today).length
  }, [reports])

  return (
    <>
      <PageHeader
        title="Mobile Daily Site Reports"
        description="On-site daily logs with weather, crew counts, work progress, materials, next-day plan, and compressed timestamped photos."
      >
        {canSubmit && (
          <button
            type="button"
            onClick={() => setShowComposer(true)}
            className="px-4 py-2.5 text-xs font-semibold text-white bg-primary-950 rounded-lg hover:bg-primary-900 inline-flex items-center gap-1.5 shadow-sm"
          >
            <Plus className="h-4 w-4" />
            New Daily Site Report
          </button>
        )}
      </PageHeader>

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5">
        <div className="flex items-center gap-3 text-xs text-gray-600">
          <span className="inline-flex items-center gap-1.5 bg-white px-3 py-1.5 rounded-lg border border-gray-200 font-semibold">
            <CloudSun className="h-4 w-4 text-primary-700" />
            {reports.length} Reports · {todayCount} Logged Today
          </span>
        </div>

        <select
          value={projectFilter}
          onChange={(e) => setProjectFilter(e.target.value)}
          className="py-2 px-3 border border-gray-300 rounded-lg text-xs bg-white"
        >
          <option value="all">All Accessible Sites</option>
          {projects.map((p) => (
            <option key={p.id} value={p.id}>
              {p.project_code} — {p.name}
            </option>
          ))}
        </select>
      </div>

      {error && (
        <div className="mb-4 p-3.5 bg-amber-50 border border-amber-200 text-amber-900 text-xs rounded-lg flex items-center gap-2">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {loading ? (
        <div className="py-12 text-center text-sm text-gray-400">Loading daily site reports...</div>
      ) : (
        <SiteReportsList reports={reports} canDelete={canDelete} onReload={reload} />
      )}

      <SiteReportComposerModal
        open={showComposer}
        projects={projects}
        fixedProjectId={projectFilter === 'all' ? undefined : projectFilter}
        onClose={() => setShowComposer(false)}
        onCreated={reload}
      />
    </>
  )
}
