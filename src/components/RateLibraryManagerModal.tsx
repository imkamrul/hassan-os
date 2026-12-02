import { useState } from 'react'
import { Plus, Trash2, X, BookOpen, AlertCircle, Check } from 'lucide-react'
import { useRateLibrary } from '../hooks/useRateLibrary'
import {
  RATE_LIBRARY_CATEGORIES,
  type RateLibraryItem,
} from '../types/rateLibrary'
import { QUOTATION_ITEM_UNITS } from '../types/quotation'
import { createRateItem, deleteRateItem } from '../services/rateLibraryService'

interface RateLibraryManagerModalProps {
  open: boolean
  onClose: () => void
  onPickItem?: (item: RateLibraryItem) => void
}

export function RateLibraryManagerModal({
  open,
  onClose,
  onPickItem,
}: RateLibraryManagerModalProps) {
  const { rates, loading, error: loadError, reload } = useRateLibrary(false)
  const [search, setSearch] = useState('')
  const [catFilter, setCatFilter] = useState('All')
  const [showAdd, setShowAdd] = useState(false)

  // Form state
  const [itemCode, setItemCode] = useState('')
  const [category, setCategory] = useState<string>(RATE_LIBRARY_CATEGORIES[0])
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [unit, setUnit] = useState('sqft')
  const [matRate, setMatRate] = useState('0')
  const [labRate, setLabRate] = useState('0')
  const [eqRate, setEqRate] = useState('0')
  const [gstRate, setGstRate] = useState('18')
  const [busy, setBusy] = useState(false)
  const [actionError, setActionError] = useState<string | null>(null)

  if (!open) return null

  const filteredRates = rates.filter((r) => {
    const q = search.trim().toLowerCase()
    const matchesSearch =
      !q ||
      r.item_code.toLowerCase().includes(q) ||
      r.name.toLowerCase().includes(q) ||
      (r.description && r.description.toLowerCase().includes(q))
    const matchesCat = catFilter === 'All' || r.category === catFilter
    return matchesSearch && matchesCat
  })

  const totalPreview =
    (Number(matRate) || 0) + (Number(labRate) || 0) + (Number(eqRate) || 0)

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault()
    if (!name.trim()) {
      setActionError('Rate item name is required.')
      return
    }
    const code =
      itemCode.trim().toUpperCase() ||
      `HC-RT-${String(rates.length + 1).padStart(3, '0')}`
    setBusy(true)
    setActionError(null)
    const res = await createRateItem({
      item_code: code,
      category,
      name: name.trim(),
      description: description.trim() || null,
      unit,
      material_rate: Math.max(0, Number(matRate) || 0),
      labor_rate: Math.max(0, Number(labRate) || 0),
      equipment_rate: Math.max(0, Number(eqRate) || 0),
      gst_rate: Math.max(0, Number(gstRate) || 18),
      is_active: true,
    })
    setBusy(false)
    if (res.error) {
      setActionError(res.error)
      return
    }
    setItemCode('')
    setName('')
    setDescription('')
    setMatRate('0')
    setLabRate('0')
    setEqRate('0')
    setShowAdd(false)
    await reload()
  }

  async function handleDelete(id: string) {
    setBusy(true)
    setActionError(null)
    const res = await deleteRateItem(id)
    setBusy(false)
    if (res.error) {
      setActionError(res.error)
      return
    }
    await reload()
  }

  const combinedError = actionError || loadError

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/55 overflow-y-auto">
      <div className="bg-white rounded-xl shadow-xl border border-gray-200 w-full max-w-4xl my-6 overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b bg-gray-50">
          <div>
            <h3 className="text-base font-bold text-gray-900 flex items-center gap-2">
              <BookOpen className="h-5 w-5 text-primary-700" />
              Configurable Engineering Rate Library
            </h3>
            <p className="text-xs text-gray-500">
              Company-configured Material + Labor + Equipment composite rates stored in PostgreSQL.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-lg text-gray-400 hover:text-gray-600 hover:bg-gray-200"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="p-5 space-y-4 max-h-[82vh] overflow-y-auto">
          {combinedError && (
            <div className="p-3 bg-amber-50 border border-amber-200 text-amber-900 text-xs rounded-lg flex items-center gap-2">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{combinedError}</span>
            </div>
          )}

          {/* Toolbar */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2 flex-1">
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search code or item..."
                className="px-3 py-1.5 border border-gray-300 rounded-lg text-xs w-full sm:w-52"
              />
              <select
                value={catFilter}
                onChange={(e) => setCatFilter(e.target.value)}
                className="px-3 py-1.5 border border-gray-300 rounded-lg text-xs bg-white"
              >
                <option value="All">All Categories</option>
                {RATE_LIBRARY_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <button
              type="button"
              onClick={() => setShowAdd((p) => !p)}
              className="px-3.5 py-2 text-xs font-semibold text-white bg-primary-950 rounded-lg hover:bg-primary-900 inline-flex items-center gap-1.5 shrink-0"
            >
              <Plus className="h-3.5 w-3.5" />
              {showAdd ? 'Cancel New Rate' : 'Add Rate Item'}
            </button>
          </div>

          {showAdd && (
            <form
              onSubmit={handleCreate}
              className="p-4 bg-gray-50 border border-gray-200 rounded-xl space-y-3"
            >
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold text-gray-700 mb-1">
                    Rate Code (Optional)
                  </label>
                  <input
                    type="text"
                    value={itemCode}
                    onChange={(e) => setItemCode(e.target.value)}
                    placeholder={`HC-RT-${String(rates.length + 1).padStart(3, '0')}`}
                    className="w-full px-2.5 py-1.5 border border-gray-300 rounded text-xs font-mono"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-gray-700 mb-1">
                    Category
                  </label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="w-full px-2.5 py-1.5 border border-gray-300 rounded text-xs bg-white"
                  >
                    {RATE_LIBRARY_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-[11px] font-semibold text-gray-700 mb-1">
                    Work Item Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g. M20 RCC Slab Casting with Shuttering"
                    className="w-full px-2.5 py-1.5 border border-gray-300 rounded text-xs"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-6 gap-2.5 items-end">
                <div>
                  <label className="block text-[11px] font-semibold text-gray-700 mb-1">Unit</label>
                  <select
                    value={unit}
                    onChange={(e) => setUnit(e.target.value)}
                    className="w-full px-2 py-1.5 border border-gray-300 rounded text-xs bg-white uppercase"
                  >
                    {QUOTATION_ITEM_UNITS.map((u) => (
                      <option key={u} value={u}>
                        {u}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-gray-700 mb-1">
                    Material (₹)
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={matRate}
                    onChange={(e) => setMatRate(e.target.value)}
                    className="w-full px-2 py-1.5 border border-gray-300 rounded text-xs font-mono"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-gray-700 mb-1">
                    Labor (₹)
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={labRate}
                    onChange={(e) => setLabRate(e.target.value)}
                    className="w-full px-2 py-1.5 border border-gray-300 rounded text-xs font-mono"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-gray-700 mb-1">
                    Equipment (₹)
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={eqRate}
                    onChange={(e) => setEqRate(e.target.value)}
                    className="w-full px-2 py-1.5 border border-gray-300 rounded text-xs font-mono"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-gray-700 mb-1">
                    GST (%)
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="0.5"
                    value={gstRate}
                    onChange={(e) => setGstRate(e.target.value)}
                    className="w-full px-2 py-1.5 border border-gray-300 rounded text-xs font-mono"
                  />
                </div>
                <div className="text-right">
                  <span className="block text-[10px] text-gray-500">Composite Rate</span>
                  <span className="text-sm font-bold font-mono text-primary-950">
                    ₹{totalPreview.toLocaleString('en-IN')} / {unit}
                  </span>
                </div>
              </div>

              <div className="flex flex-col sm:flex-row gap-2 items-center">
                <input
                  type="text"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Specification notes (brand grade, mix ratio, finish standard)"
                  className="w-full px-2.5 py-1.5 border border-gray-300 rounded text-xs"
                />
                <button
                  type="submit"
                  disabled={busy}
                  className="px-4 py-1.5 text-xs font-semibold text-white bg-primary-950 rounded hover:bg-primary-900 shrink-0 disabled:opacity-50"
                >
                  {busy ? 'Saving...' : 'Save to Rate Library'}
                </button>
              </div>
            </form>
          )}

          {/* Table */}
          <div className="border border-gray-200 rounded-xl overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-gray-50 text-[11px] uppercase text-gray-500 border-b">
                <tr>
                  <th className="py-2.5 px-3">Code / Category</th>
                  <th className="py-2.5 px-3">Work Item</th>
                  <th className="py-2.5 px-3">Unit</th>
                  <th className="py-2.5 px-3 text-right">Material</th>
                  <th className="py-2.5 px-3 text-right">Labor</th>
                  <th className="py-2.5 px-3 text-right">Composite Rate</th>
                  <th className="py-2.5 px-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {loading ? (
                  <tr>
                    <td colSpan={7} className="py-8 text-center text-gray-400">
                      Loading configured rates...
                    </td>
                  </tr>
                ) : filteredRates.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-8 text-center text-gray-500">
                      No configured rates match. Click &ldquo;Add Rate Item&rdquo; to enter your custom market rates.
                    </td>
                  </tr>
                ) : (
                  filteredRates.map((item) => (
                    <tr key={item.id} className="hover:bg-gray-50/60">
                      <td className="py-2.5 px-3">
                        <span className="font-mono font-semibold text-gray-900 block">
                          {item.item_code}
                        </span>
                        <span className="text-[10px] text-gray-500">{item.category}</span>
                      </td>
                      <td className="py-2.5 px-3">
                        <div className="font-semibold text-gray-900">{item.name}</div>
                        {item.description && (
                          <div className="text-[11px] text-gray-500">{item.description}</div>
                        )}
                      </td>
                      <td className="py-2.5 px-3 uppercase font-mono text-gray-600">{item.unit}</td>
                      <td className="py-2.5 px-3 text-right font-mono text-gray-600">
                        ₹{Number(item.material_rate).toLocaleString('en-IN')}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono text-gray-600">
                        ₹{Number(item.labor_rate).toLocaleString('en-IN')}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono font-bold text-primary-950">
                        ₹{Number(item.unit_rate).toLocaleString('en-IN')}
                      </td>
                      <td className="py-2.5 px-3 text-right space-x-2">
                        {onPickItem && (
                          <button
                            type="button"
                            onClick={() => {
                              onPickItem(item)
                              onClose()
                            }}
                            className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold text-emerald-800 bg-emerald-50 border border-emerald-200 rounded hover:bg-emerald-100"
                          >
                            <Check className="h-3 w-3" />
                            Use
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => handleDelete(item.id)}
                          disabled={busy}
                          className="p-1 text-gray-400 hover:text-red-600"
                          title="Delete rate"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  )
}
