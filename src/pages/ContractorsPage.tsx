import { useState, useMemo } from 'react'
import {
  Wrench, Plus, Search, Filter, Eye, Edit, Trash2, Phone, MapPin, IndianRupee, Loader2, AlertCircle, ChevronDown, X,
} from 'lucide-react'
import { PageHeader } from '../components/PageHeader'
import { EmptyState } from '../components/EmptyState'
import { ContractorForm } from '../components/ContractorForm'
import { ContractorDetail } from '../components/ContractorDetail'
import { ConfirmDialog } from '../components/ConfirmDialog'
import { useContractors, useContractorMutations } from '../hooks/useContractors'
import { CONTRACTOR_SPECIALIZATIONS, ASSAM_DISTRICTS, type Contractor, type ContractorInsert, type ContractorUpdate } from '../types/contractor'
import { isSupabaseConfigured } from '../lib/supabase'

type View = 'list' | 'add' | 'edit' | 'detail'

function formatCurrency(n: number | null, unit: string | null) {
  if (n === null) return '—'
  const u = unit ? `/${unit.replace('_', ' ')}` : ''
  return `₹${n.toLocaleString('en-IN')}${u}`
}

export function ContractorsPage() {
  const [view, setView] = useState<View>('list')
  const [selectedContractor, setSelectedContractor] = useState<Contractor | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<Contractor | null>(null)

  const [search, setSearch] = useState('')
  const [tradeFilter, setTradeFilter] = useState('All')
  const [districtFilter, setDistrictFilter] = useState('All')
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

  function clearAllFilters() {
    setSearch('')
    setDebouncedSearch('')
    setTradeFilter('All')
    setDistrictFilter('All')
  }

  const hasActiveFilters = Boolean(debouncedSearch || tradeFilter !== 'All' || districtFilter !== 'All')

  const { contractors, loading, error, reload } = useContractors({
    search: debouncedSearch,
    trade: tradeFilter,
    district: districtFilter,
  })
  const { create, update, remove, saving, error: mutationError, clearError } = useContractorMutations()

  async function handleSave(data: ContractorInsert | ContractorUpdate): Promise<boolean> {
    if (view === 'add') {
      const res = await create(data as ContractorInsert)
      if (res) {
        setView('list')
        reload()
        return true
      }
      return false
    } else if (view === 'edit' && selectedContractor) {
      const res = await update(selectedContractor.id, data as ContractorUpdate)
      if (res) {
        setSelectedContractor(res)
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

  function openDetail(c: Contractor) {
    setSelectedContractor(c)
    setView('detail')
    clearError()
  }

  function openEdit(c?: Contractor) {
    if (c) setSelectedContractor(c)
    setView('edit')
    clearError()
  }

  function openAdd() {
    setSelectedContractor(null)
    setView('add')
    clearError()
  }

  function goToList() {
    setView('list')
    setSelectedContractor(null)
    clearError()
  }

  if (view === 'add') {
    return (
      <>
        <PageHeader title="Add Mason / Contractor" description="Register a new skilled mason, subcontractor, or labor gang." />
        <div className="bg-white rounded-xl border border-gray-200 p-5 sm:p-6">
          <ContractorForm
            onSave={handleSave}
            onCancel={goToList}
            saving={saving}
            error={mutationError}
          />
        </div>
      </>
    )
  }

  if (view === 'edit' && selectedContractor) {
    return (
      <>
        <PageHeader title="Edit Contractor" description={`Editing: ${selectedContractor.name}`} />
        <div className="bg-white rounded-xl border border-gray-200 p-5 sm:p-6">
          <ContractorForm
            contractor={selectedContractor}
            onSave={handleSave}
            onCancel={() => setView('detail')}
            saving={saving}
            error={mutationError}
          />
        </div>
      </>
    )
  }

  if (view === 'detail' && selectedContractor) {
    return (
      <>
        <ContractorDetail
          contractor={selectedContractor}
          onEdit={() => openEdit()}
          onDelete={() => setDeleteTarget(selectedContractor)}
          onBack={goToList}
          deleting={saving}
        />
        <ConfirmDialog
          open={Boolean(deleteTarget)}
          title="Delete Contractor"
          message={`Are you sure you want to delete "${deleteTarget?.name}"? If they are assigned to active projects, remove their site assignments first.`}
          confirmLabel="Delete Contractor"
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
        title="Masons & Contractors"
        description="Directory of master masons, skilled tradespeople, and labor subcontractors."
      >
        <button
          onClick={openAdd}
          disabled={!isSupabaseConfigured}
          className="px-4 py-2 text-sm font-medium text-white bg-primary-950 rounded-lg hover:bg-primary-900 transition-colors inline-flex items-center gap-1.5 disabled:opacity-50 disabled:cursor-not-allowed"
          title={!isSupabaseConfigured ? 'Connect Supabase first' : 'Add contractor'}
        >
          <Plus className="h-4 w-4" />
          Add Contractor / Mason
        </button>
      </PageHeader>

      {/* Filter and Search Bar */}
      <div className="flex flex-col md:flex-row gap-3 mb-4">
        {/* Name / General Search */}
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => handleSearchChange(e.target.value)}
            placeholder="Search by name, specialization, phone, or district..."
            className="w-full pl-9 pr-4 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-primary-500"
          />
        </div>

        {/* Trade / Specialization Filter */}
        <div className="relative md:w-64">
          <Filter className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
          <select
            value={tradeFilter}
            onChange={(e) => setTradeFilter(e.target.value)}
            className="w-full pl-9 pr-8 py-2 border border-gray-300 rounded-lg text-sm bg-white appearance-none focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-primary-500 cursor-pointer truncate"
          >
            <option value="All">All Specializations</option>
            {CONTRACTOR_SPECIALIZATIONS.map((t) => (
              <option key={t} value={t}>{t}</option>
            ))}
          </select>
          <ChevronDown className="absolute right-2.5 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400 pointer-events-none" />
        </div>

        {/* District Filter */}
        <div className="relative md:w-60">
          <MapPin className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
          <select
            value={districtFilter}
            onChange={(e) => setDistrictFilter(e.target.value)}
            className="w-full pl-9 pr-8 py-2 border border-gray-300 rounded-lg text-sm bg-white appearance-none focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-primary-500 cursor-pointer truncate"
          >
            <option value="All">All Assam Districts</option>
            {ASSAM_DISTRICTS.map((d) => (
              <option key={d} value={d}>{d}</option>
            ))}
          </select>
          <ChevronDown className="absolute right-2.5 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400 pointer-events-none" />
        </div>

        {/* Clear Filters Button */}
        {hasActiveFilters && (
          <button
            onClick={clearAllFilters}
            className="px-3 py-2 text-xs font-medium text-gray-600 bg-gray-100 hover:bg-gray-200 border border-gray-300 rounded-lg transition-colors inline-flex items-center justify-center gap-1 shrink-0"
          >
            <X className="h-3.5 w-3.5" />
            Clear Filters
          </button>
        )}
      </div>

      {/* Active Filter Chips Bar */}
      {hasActiveFilters && (
        <div className="flex flex-wrap items-center gap-2 mb-4 p-2.5 bg-gray-50 border border-gray-200 rounded-lg text-xs text-gray-600">
          <span className="font-semibold text-gray-700">Active Filters:</span>
          {debouncedSearch && (
            <span className="inline-flex items-center gap-1 bg-white border border-gray-300 px-2 py-0.5 rounded-md">
              Search: "{debouncedSearch}"
              <button onClick={() => { setSearch(''); setDebouncedSearch('') }} className="hover:text-red-600">
                <X className="h-3 w-3" />
              </button>
            </span>
          )}
          {tradeFilter !== 'All' && (
            <span className="inline-flex items-center gap-1 bg-white border border-gray-300 px-2 py-0.5 rounded-md">
              Trade: {tradeFilter}
              <button onClick={() => setTradeFilter('All')} className="hover:text-red-600">
                <X className="h-3 w-3" />
              </button>
            </span>
          )}
          {districtFilter !== 'All' && (
            <span className="inline-flex items-center gap-1 bg-white border border-gray-300 px-2 py-0.5 rounded-md">
              District: {districtFilter}
              <button onClick={() => setDistrictFilter('All')} className="hover:text-red-600">
                <X className="h-3 w-3" />
              </button>
            </span>
          )}
          <span className="ml-auto text-primary-900 font-semibold">
            {contractors.length} matching contractor{contractors.length === 1 ? '' : 's'}
          </span>
        </div>
      )}

      {error && (
        <div className="flex items-start gap-2 p-4 mb-4 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700">
          <AlertCircle className="h-4 w-4 mt-0.5 shrink-0" />
          {error}
        </div>
      )}

      {loading && (
        <div className="flex items-center justify-center py-16">
          <Loader2 className="h-6 w-6 text-primary-600 animate-spin" />
          <span className="ml-2 text-sm text-gray-500">Loading contractors & masons...</span>
        </div>
      )}

      {!loading && contractors.length === 0 && !error && (
        <div className="bg-white rounded-xl border border-gray-200">
          <EmptyState
            icon={Wrench}
            title={hasActiveFilters ? 'No contractors match your filters' : 'No contractors registered yet'}
            description={
              hasActiveFilters
                ? 'Try adjusting your search query, specialization filter, or district filter.'
                : 'Build your trade directory by adding skilled masons, carpenters, plumbers, and sub-contracting gangs.'
            }
          />
          {hasActiveFilters && (
            <div className="text-center pb-6">
              <button
                onClick={clearAllFilters}
                className="px-4 py-2 text-xs font-semibold text-primary-950 bg-primary-50 border border-primary-200 rounded-lg hover:bg-primary-100"
              >
                Clear all filters and show full directory
              </button>
            </div>
          )}
        </div>
      )}

      {!loading && contractors.length > 0 && (
        <div className="space-y-3">
          {contractors.map((c) => {
            const specializationText = c.trade === 'Other — Specify' && c.trade_other
              ? `${c.trade_other} (Other)`
              : c.trade

            const servedDistricts = c.service_districts && c.service_districts.length > 0
              ? c.service_districts
              : c.service_area
                ? c.service_area.split(',').map((s) => s.trim()).filter(Boolean)
                : []

            return (
              <div
                key={c.id}
                className="bg-white rounded-xl border border-gray-200 p-4 sm:p-5 hover:shadow-sm transition-shadow"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1 flex-wrap">
                      <h3 className="text-base font-semibold text-gray-900 truncate">{c.name}</h3>
                      <span className="text-xs bg-primary-100 text-primary-800 font-medium px-2.5 py-0.5 rounded-full border border-primary-200">
                        {specializationText}
                      </span>
                      <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${
                        c.is_active ? 'bg-emerald-100 text-emerald-800' : 'bg-gray-100 text-gray-700'
                      }`}>
                        {c.is_active ? 'Active' : 'Inactive'}
                      </span>
                      <span className="text-xs text-gray-400 capitalize">
                        ({c.entity_type})
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-sm text-gray-500 mt-2">
                      <span className="inline-flex items-center gap-1 text-xs">
                        <Phone className="h-3 w-3 text-gray-400" /> {c.phone}
                      </span>

                      {/* Display primary served districts */}
                      {servedDistricts.length > 0 && (
                        <span className="inline-flex items-center gap-1 text-xs text-gray-600">
                          <MapPin className="h-3 w-3 text-primary-600 shrink-0" />
                          <span className="font-medium text-gray-800">Districts:</span>{' '}
                          {servedDistricts.slice(0, 3).join(', ')}
                          {servedDistricts.length > 3 && ` +${servedDistricts.length - 3} more`}
                        </span>
                      )}

                      {c.rate_amount !== null && (
                        <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                          <IndianRupee className="h-3 w-3" /> {formatCurrency(c.rate_amount, c.rate_unit)}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0 self-end sm:self-center">
                    <button
                      onClick={() => openDetail(c)}
                      className="p-2 rounded-lg text-gray-400 hover:text-primary-700 hover:bg-primary-50 transition-colors"
                      title="View details & site assignments"
                    >
                      <Eye className="h-4 w-4" />
                    </button>
                    <button
                      onClick={() => openEdit(c)}
                      className="p-2 rounded-lg text-gray-400 hover:text-blue-600 hover:bg-blue-50 transition-colors"
                      title="Edit profile"
                    >
                      <Edit className="h-4 w-4" />
                    </button>
                    <button
                      onClick={() => setDeleteTarget(c)}
                      className="p-2 rounded-lg text-gray-400 hover:text-red-600 hover:bg-red-50 transition-colors"
                      title="Delete contractor"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              </div>
            )
          })}

          <div className="flex items-center justify-between text-xs text-gray-500 pt-2 px-1">
            <span>Showing {contractors.length} contractor{contractors.length === 1 ? '' : 's'}</span>
            {hasActiveFilters && (
              <button onClick={clearAllFilters} className="text-primary-800 hover:underline">
                Reset all filters
              </button>
            )}
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget) && view === 'list'}
        title="Delete Contractor"
        message={`Are you sure you want to delete "${deleteTarget?.name}"?`}
        confirmLabel="Delete Contractor"
        destructive
        loading={saving}
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </>
  )
}
