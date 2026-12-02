import { useState, useMemo } from 'react'
import {
  FolderKanban, Plus, Search, Filter, Eye, Edit, Trash2, MapPin, IndianRupee, Calendar, Loader2, AlertCircle, ChevronDown, User,
} from 'lucide-react'
import { PageHeader } from '../components/PageHeader'
import { EmptyState } from '../components/EmptyState'
import { ProjectForm } from '../components/ProjectForm'
import { ProjectDetail } from '../components/ProjectDetail'
import { ConfirmDialog } from '../components/ConfirmDialog'
import { useProjects, useProjectMutations } from '../hooks/useProjects'
import { useCustomers } from '../hooks/useCustomers'
import { formatWorkflowLabel, PROJECT_STATUSES, type Project, type ProjectInsert, type ProjectUpdate } from '../types/project'
import { seedWorkflowMilestones } from '../services/projectWorkService'
import { useAuth } from '../context/useAuth'
import { isSupabaseConfigured } from '../lib/supabase'

type View = 'list' | 'add' | 'edit' | 'detail'

function statusBadge(status: string) {
  switch (status) {
    case 'In Progress': return 'bg-blue-100 text-blue-800'
    case 'Approved': return 'bg-emerald-100 text-emerald-800'
    case 'Completed': return 'bg-green-100 text-green-800'
    case 'Planning': return 'bg-amber-100 text-amber-800'
    case 'Quotation': return 'bg-violet-100 text-violet-800'
    case 'On Hold': return 'bg-orange-100 text-orange-800'
    case 'Cancelled': return 'bg-red-100 text-red-800'
    default: return 'bg-gray-100 text-gray-800'
  }
}

function formatCurrency(n: number): string {
  return `₹${n.toLocaleString('en-IN')}`
}

function formatDate(d: string | null): string {
  if (!d) return '—'
  return new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })
}

export function ProjectsPage() {
  const { canViewFinancials } = useAuth()
  const [view, setView] = useState<View>('list')
  const [selectedProject, setSelectedProject] = useState<Project | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<Project | null>(null)

  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('All')
  const [debouncedSearch, setDebouncedSearch] = useState('')

  const searchTimeout = useMemo(() => {
    return (val: string) => {
      const id = setTimeout(() => setDebouncedSearch(val), 300)
      return () => clearTimeout(id)
    }
  }, [])

  function handleSearchChange(val: string) {
    setSearch(val)
    searchTimeout(val)
  }

  const { projects, loading, error, reload } = useProjects({
    search: debouncedSearch,
    status: statusFilter,
  })
  const { customers } = useCustomers()
  const { create, update, remove, saving, error: mutationError, clearError } = useProjectMutations()

  async function handleSave(data: ProjectInsert | ProjectUpdate): Promise<boolean> {
    if (view === 'add') {
      const res = await create(data as ProjectInsert)
      if (res) {
        await seedWorkflowMilestones(res.id, res.service_workflow)
        setView('list')
        reload()
        return true
      }
      return false
    } else if (view === 'edit' && selectedProject) {
      const res = await update(selectedProject.id, data as ProjectUpdate)
      if (res) {
        setSelectedProject(res)
        setView('detail')
        reload()
        return true
      }
      return false
    }
    return false
  }

  async function handleDelete() {
    if (!deleteTarget) return
    const success = await remove(deleteTarget.id)
    if (success) {
      setDeleteTarget(null)
      if (view === 'detail') setView('list')
      reload()
    }
  }

  function openDetail(p: Project) {
    setSelectedProject(p)
    setView('detail')
    clearError()
  }

  function openEdit(p?: Project) {
    if (p) setSelectedProject(p)
    setView('edit')
    clearError()
  }

  function openAdd() {
    setSelectedProject(null)
    setView('add')
    clearError()
  }

  function goToList() {
    setView('list')
    setSelectedProject(null)
    clearError()
  }

  if (view === 'add') {
    return (
      <>
        <PageHeader title="New Project" description="Register a new residential or commercial project." />
        <div className="bg-white rounded-xl border border-gray-200 p-5 sm:p-6">
          <ProjectForm
            customers={customers}
            existingProjectCount={projects.length}
            onSave={handleSave}
            onCancel={goToList}
            saving={saving}
            error={mutationError}
          />
        </div>
      </>
    )
  }

  if (view === 'edit' && selectedProject) {
    return (
      <>
        <PageHeader title="Edit Project" description={`Editing: ${selectedProject.name}`} />
        <div className="bg-white rounded-xl border border-gray-200 p-5 sm:p-6">
          <ProjectForm
            project={selectedProject}
            customers={customers}
            onSave={handleSave}
            onCancel={() => setView('detail')}
            saving={saving}
            error={mutationError}
          />
        </div>
      </>
    )
  }

  if (view === 'detail' && selectedProject) {
    return (
      <>
        <ProjectDetail
          project={selectedProject}
          onEdit={() => openEdit()}
          onDelete={() => setDeleteTarget(selectedProject)}
          onBack={goToList}
          deleting={saving}
        />
        <ConfirmDialog
          open={Boolean(deleteTarget)}
          title="Delete Project"
          message={`Are you sure you want to delete project "${deleteTarget?.name}" (${deleteTarget?.project_code})? This action cannot be undone.`}
          confirmLabel="Delete Project"
          destructive
          loading={saving}
          onConfirm={handleDelete}
          onCancel={() => setDeleteTarget(null)}
        />
      </>
    )
  }

  return (
    <>
      <PageHeader
        title="Projects"
        description="Track active residential, commercial, and renovation projects from start to completion."
      >
        <button
          onClick={openAdd}
          disabled={!isSupabaseConfigured}
          className="px-4 py-2 text-sm font-medium text-white bg-primary-950 rounded-lg hover:bg-primary-900 transition-colors inline-flex items-center gap-1.5 disabled:opacity-50 disabled:cursor-not-allowed"
          title={!isSupabaseConfigured ? 'Connect Supabase first' : 'Add new project'}
        >
          <Plus className="h-4 w-4" />
          Add Project
        </button>
      </PageHeader>

      {/* Filter and Search */}
      <div className="flex flex-col sm:flex-row gap-3 mb-4">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => handleSearchChange(e.target.value)}
            placeholder="Search projects by name, code, or location..."
            className="w-full pl-9 pr-4 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-primary-500"
          />
        </div>
        <div className="relative">
          <Filter className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="pl-9 pr-8 py-2 border border-gray-300 rounded-lg text-sm bg-white appearance-none focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-primary-500 cursor-pointer"
          >
            <option value="All">All Phases</option>
            {PROJECT_STATUSES.map((s) => (
              <option key={s} value={s}>{s}</option>
            ))}
          </select>
          <ChevronDown className="absolute right-2.5 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400 pointer-events-none" />
        </div>
      </div>

      {error && (
        <div className="flex items-start gap-2 p-4 mb-4 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700">
          <AlertCircle className="h-4 w-4 mt-0.5 shrink-0" />
          {error}
        </div>
      )}

      {loading && (
        <div className="flex items-center justify-center py-16">
          <Loader2 className="h-6 w-6 text-primary-600 animate-spin" />
          <span className="ml-2 text-sm text-gray-500">Loading construction projects...</span>
        </div>
      )}

      {!loading && projects.length === 0 && !error && (
        <div className="bg-white rounded-xl border border-gray-200">
          <EmptyState
            icon={FolderKanban}
            title={debouncedSearch || statusFilter !== 'All' ? 'No projects match your filter' : 'No projects yet'}
            description={
              debouncedSearch || statusFilter !== 'All'
                ? 'Try adjusting your search criteria or phase filter.'
                : 'Create your first construction project and link it to an existing customer.'
            }
          />
        </div>
      )}

      {!loading && projects.length > 0 && (
        <div className="space-y-3">
          {projects.map((p) => (
            <div
              key={p.id}
              className="bg-white rounded-xl border border-gray-200 p-4 sm:p-5 hover:shadow-sm transition-shadow"
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-1 flex-wrap">
                    <span className="text-xs font-mono font-semibold bg-gray-100 text-gray-700 px-2 py-0.5 rounded">
                      {p.project_code}
                    </span>
                    <h3 className="text-base font-semibold text-gray-900 truncate">{p.name}</h3>
                    <span className={`shrink-0 px-2 py-0.5 rounded-full text-xs font-semibold ${statusBadge(p.status)}`}>
                      {p.status}
                    </span>
                    <span className="shrink-0 px-2 py-0.5 rounded-full text-xs font-medium bg-indigo-50 text-indigo-700">
                      {formatWorkflowLabel(p.service_workflow)}
                    </span>
                    <span className="shrink-0 px-2 py-0.5 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700">
                      {p.progress_pct ?? 0}% complete
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-gray-500">
                    {p.customer && (
                      <span className="inline-flex items-center gap-1 text-xs text-primary-700 font-medium">
                        <User className="h-3 w-3" /> {p.customer.name}
                      </span>
                    )}
                    <span className="inline-flex items-center gap-1 text-xs text-gray-500">
                      <MapPin className="h-3 w-3" /> {p.site_address}
                    </span>
                    {canViewFinancials && (
                      <span className="inline-flex items-center gap-1 text-xs text-gray-900 font-medium">
                        <IndianRupee className="h-3 w-3 text-emerald-600" /> {formatCurrency(p.contract_value)}
                      </span>
                    )}
                    {p.planned_completion_date && (
                      <span className="inline-flex items-center gap-1 text-xs text-gray-400">
                        <Calendar className="h-3 w-3" /> Due: {formatDate(p.planned_completion_date)}
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    onClick={() => openDetail(p)}
                    className="p-2 rounded-lg text-gray-400 hover:text-primary-700 hover:bg-primary-50 transition-colors"
                    title="View project details"
                  >
                    <Eye className="h-4 w-4" />
                  </button>
                  <button
                    onClick={() => openEdit(p)}
                    className="p-2 rounded-lg text-gray-400 hover:text-blue-600 hover:bg-blue-50 transition-colors"
                    title="Edit project"
                  >
                    <Edit className="h-4 w-4" />
                  </button>
                  <button
                    onClick={() => setDeleteTarget(p)}
                    className="p-2 rounded-lg text-gray-400 hover:text-red-600 hover:bg-red-50 transition-colors"
                    title="Delete project"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </div>
          ))}

          <p className="text-xs text-gray-400 text-right pt-1">
            Total Projects: {projects.length}
          </p>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget) && view === 'list'}
        title="Delete Project"
        message={`Are you sure you want to delete project "${deleteTarget?.name}"? This action cannot be undone.`}
        confirmLabel="Delete Project"
        destructive
        loading={saving}
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </>
  )
}
