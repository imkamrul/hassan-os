import { useState, useMemo } from 'react'
import {
  CalendarClock, Plus, Search, CheckCircle2, Clock, AlertTriangle, Trash2, Edit, User, FolderKanban, Loader2, AlertCircle,
} from 'lucide-react'
import { PageHeader } from '../components/PageHeader'
import { EmptyState } from '../components/EmptyState'
import { FollowUpForm } from '../components/FollowUpForm'
import { ConfirmDialog } from '../components/ConfirmDialog'
import { useFollowUps, useFollowUpMutations } from '../hooks/useFollowUps'
import { useLeads } from '../hooks/useLeads'
import { useCustomers } from '../hooks/useCustomers'
import { useProjects } from '../hooks/useProjects'
import type { FollowUp, FollowUpInsert, FollowUpUpdate } from '../types/followUp'
import { isSupabaseConfigured } from '../lib/supabase'

type Tab = 'all' | 'dueToday' | 'overdue' | 'upcoming' | 'completed' | 'cancelled'
type View = 'list' | 'add' | 'edit'

function priorityBadge(p: string) {
  switch (p) {
    case 'Urgent': return 'bg-red-100 text-red-800'
    case 'High': return 'bg-orange-100 text-orange-800'
    case 'Medium': return 'bg-blue-100 text-blue-800'
    default: return 'bg-gray-100 text-gray-800'
  }
}

function formatDate(d: string): string {
  return new Date(d).toLocaleDateString('en-IN', {
    day: 'numeric', month: 'short', year: 'numeric',
  })
}

function isDateOverdue(d: string, status: string): boolean {
  if (status !== 'Pending') return false
  const today = new Date().toISOString().split('T')[0]
  return d < today
}

function isDateToday(d: string): boolean {
  const today = new Date().toISOString().split('T')[0]
  return d === today
}

export function FollowUpsPage() {
  const [view, setView] = useState<View>('list')
  const [activeTab, setActiveTab] = useState<Tab>('all')
  const [search, setSearch] = useState('')
  const [debouncedSearch, setDebouncedSearch] = useState('')

  const [selectedFollowUp, setSelectedFollowUp] = useState<FollowUp | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<FollowUp | null>(null)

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

  const { followUps, loading, error, reload } = useFollowUps({
    tab: activeTab,
    search: debouncedSearch,
  })
  const { create, update, remove, saving, error: mutationError, clearError } = useFollowUpMutations()

  const { leads } = useLeads()
  const { customers } = useCustomers()
  const { projects } = useProjects()

  async function handleSave(data: FollowUpInsert | FollowUpUpdate): Promise<boolean> {
    if (view === 'add') {
      const res = await create(data as FollowUpInsert)
      if (res) {
        setView('list')
        reload()
        return true
      }
      return false
    } else if (view === 'edit' && selectedFollowUp) {
      const res = await update(selectedFollowUp.id, data as FollowUpUpdate)
      if (res) {
        setView('list')
        setSelectedFollowUp(null)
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
      reload()
    }
  }

  async function handleToggleStatus(item: FollowUp, nextStatus: 'Completed' | 'Pending') {
    await update(item.id, { status: nextStatus })
    reload()
  }

  function openEdit(item: FollowUp) {
    setSelectedFollowUp(item)
    setView('edit')
    clearError()
  }

  function openAdd() {
    setSelectedFollowUp(null)
    setView('add')
    clearError()
  }

  function goToList() {
    setView('list')
    setSelectedFollowUp(null)
    clearError()
  }

  if (view === 'add') {
    return (
      <>
        <PageHeader title="New Follow-up" description="Schedule a follow-up call, client meeting or site reminder." />
        <div className="bg-white rounded-xl border border-gray-200 p-5 sm:p-6">
          <FollowUpForm
            leads={leads}
            customers={customers}
            projects={projects}
            onSave={handleSave}
            onCancel={goToList}
            saving={saving}
            error={mutationError}
          />
        </div>
      </>
    )
  }

  if (view === 'edit' && selectedFollowUp) {
    return (
      <>
        <PageHeader title="Edit Follow-up" description={`Editing: ${selectedFollowUp.title}`} />
        <div className="bg-white rounded-xl border border-gray-200 p-5 sm:p-6">
          <FollowUpForm
            followUp={selectedFollowUp}
            leads={leads}
            customers={customers}
            projects={projects}
            onSave={handleSave}
            onCancel={goToList}
            saving={saving}
            error={mutationError}
          />
        </div>
      </>
    )
  }

  return (
    <>
      <PageHeader
        title="Follow-ups"
        description="Schedule and track client interactions, site visits, and project follow-ups."
      >
        <button
          onClick={openAdd}
          disabled={!isSupabaseConfigured}
          className="px-4 py-2 text-sm font-medium text-white bg-primary-950 rounded-lg hover:bg-primary-900 transition-colors inline-flex items-center gap-1.5 disabled:opacity-50 disabled:cursor-not-allowed"
          title={!isSupabaseConfigured ? 'Connect Supabase first' : 'Add follow-up'}
        >
          <Plus className="h-4 w-4" />
          Add Follow-up
        </button>
      </PageHeader>

      {/* Tabs */}
      <div className="flex border-b border-gray-200 gap-4 mb-4 overflow-x-auto text-sm font-medium text-gray-500">
        {(['all', 'dueToday', 'overdue', 'upcoming', 'completed', 'cancelled'] as Tab[]).map((tab) => {
          const labels: Record<Tab, string> = {
            all: 'All',
            dueToday: 'Due Today',
            overdue: 'Overdue',
            upcoming: 'Upcoming',
            completed: 'Completed',
            cancelled: 'Cancelled',
          }
          const isActive = activeTab === tab
          return (
            <button
              key={tab}
              onClick={() => setActiveTab(tab)}
              className={`pb-2.5 px-1 border-b-2 transition-colors whitespace-nowrap ${
                isActive
                  ? 'border-primary-950 text-primary-950 font-semibold'
                  : 'border-transparent hover:text-gray-900 hover:border-gray-300'
              }`}
            >
              {labels[tab]}
            </button>
          )
        })}
      </div>

      {/* Search */}
      <div className="mb-4">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => handleSearchChange(e.target.value)}
            placeholder="Search follow-ups by title or notes..."
            className="w-full pl-9 pr-4 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-primary-500"
          />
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
          <span className="ml-2 text-sm text-gray-500">Loading follow-ups...</span>
        </div>
      )}

      {!loading && followUps.length === 0 && !error && (
        <div className="bg-white rounded-xl border border-gray-200">
          <EmptyState
            icon={CalendarClock}
            title={debouncedSearch || activeTab !== 'all' ? 'No matching follow-ups found' : 'No follow-ups scheduled'}
            description={
              debouncedSearch || activeTab !== 'all'
                ? 'Try switching tabs or adjusting search query.'
                : 'Stay organized by adding reminders for client calls, design proposals, or site visits.'
            }
          />
        </div>
      )}

      {!loading && followUps.length > 0 && (
        <div className="space-y-3">
          {followUps.map((item) => {
            const overdue = isDateOverdue(item.due_date, item.status)
            const today = isDateToday(item.due_date)

            return (
              <div
                key={item.id}
                className={`bg-white rounded-xl border p-4 sm:p-5 hover:shadow-sm transition-shadow ${
                  overdue ? 'border-red-200 bg-red-50/20' : 'border-gray-200'
                }`}
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-start gap-3 flex-1 min-w-0">
                    <button
                      onClick={() => handleToggleStatus(item, item.status === 'Completed' ? 'Pending' : 'Completed')}
                      className={`mt-0.5 p-1 rounded-full border transition-colors shrink-0 ${
                        item.status === 'Completed'
                          ? 'bg-emerald-600 border-emerald-600 text-white'
                          : 'border-gray-300 hover:border-emerald-600 text-transparent'
                      }`}
                      title={item.status === 'Completed' ? 'Mark pending' : 'Mark completed'}
                    >
                      <CheckCircle2 className="h-4 w-4 fill-current" />
                    </button>

                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 flex-wrap mb-1">
                        <h3 className={`text-base font-semibold truncate ${
                          item.status === 'Completed' ? 'line-through text-gray-400' : 'text-gray-900'
                        }`}>
                          {item.title}
                        </h3>
                        <span className={`text-[11px] font-semibold px-2 py-0.5 rounded-full ${priorityBadge(item.priority)}`}>
                          {item.priority}
                        </span>
                        {overdue && (
                          <span className="inline-flex items-center gap-1 text-[11px] font-bold bg-red-100 text-red-700 px-2 py-0.5 rounded-full">
                            <AlertTriangle className="h-3 w-3" /> Overdue
                          </span>
                        )}
                        {today && item.status === 'Pending' && (
                          <span className="text-[11px] font-bold bg-amber-100 text-amber-800 px-2 py-0.5 rounded-full">
                            Due Today
                          </span>
                        )}
                      </div>

                      {item.notes && (
                        <p className="text-xs text-gray-600 line-clamp-2 mb-1.5">{item.notes}</p>
                      )}

                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-gray-500">
                        <span className="inline-flex items-center gap-1 font-medium text-gray-700">
                          <Clock className="h-3.5 w-3.5" />
                          {formatDate(item.due_date)} {item.due_time ? `@ ${item.due_time}` : ''}
                        </span>

                        {item.lead && (
                          <span className="inline-flex items-center gap-1 text-primary-700">
                            <User className="h-3 w-3" /> Lead: {item.lead.name}
                          </span>
                        )}

                        {item.customer && (
                          <span className="inline-flex items-center gap-1 text-emerald-700">
                            <User className="h-3 w-3" /> Customer: {item.customer.name}
                          </span>
                        )}

                        {item.project && (
                          <span className="inline-flex items-center gap-1 text-violet-700">
                            <FolderKanban className="h-3 w-3" /> Project: {item.project.name} ({item.project.project_code})
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0 self-end sm:self-center">
                    <button
                      onClick={() => openEdit(item)}
                      className="p-2 rounded-lg text-gray-400 hover:text-blue-600 hover:bg-blue-50 transition-colors"
                      title="Edit follow-up"
                    >
                      <Edit className="h-4 w-4" />
                    </button>
                    <button
                      onClick={() => setDeleteTarget(item)}
                      className="p-2 rounded-lg text-gray-400 hover:text-red-600 hover:bg-red-50 transition-colors"
                      title="Delete follow-up"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              </div>
            )
          })}

          <p className="text-xs text-gray-400 text-right pt-1">
            Total Follow-ups: {followUps.length}
          </p>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Follow-up"
        message={`Are you sure you want to delete follow-up task "${deleteTarget?.title}"?`}
        confirmLabel="Delete Task"
        destructive
        loading={saving}
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </>
  )
}
