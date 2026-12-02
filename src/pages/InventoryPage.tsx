import { useState, useMemo } from 'react'
import {
  Package,
  AlertTriangle,
  Plus,
  ArrowLeftRight,
  Download,
  FileSpreadsheet,
  Search,
  Trash2,
  X,
  AlertCircle,
} from 'lucide-react'
import { PageHeader } from '../components/PageHeader'
import { EmptyState } from '../components/EmptyState'
import { ConfirmDialog } from '../components/ConfirmDialog'
import { useAuth } from '../context/useAuth'
import { useInventory } from '../hooks/useInventory'
import { useProjects } from '../hooks/useProjects'
import { useContractors } from '../hooks/useContractors'
import {
  MATERIAL_CATEGORIES,
  MATERIAL_TX_TYPES,
  MATERIAL_UNITS,
  type MaterialItem,
  type MaterialTxType,
} from '../types/inventory'
import {
  createMaterial,
  deleteMaterial,
  recordMaterialMovement,
} from '../services/inventoryService'
import { downloadCsvFile, downloadFinanceWorkbook } from '../lib/financeExport'

export function InventoryPage() {
  const { role, isSuperAdmin } = useAuth()
  const { materials, transactions, lowStockItems, loading, error: loadError, reload } = useInventory()
  const { projects } = useProjects()
  const { contractors } = useContractors({ isActive: true })

  const canManageCatalog = Boolean(
    role && ['super_admin', 'operations_manager', 'project_manager', 'procurement_manager', 'civil_engineer'].includes(role)
  )
  const canRecordPurchase = Boolean(
    role && ['super_admin', 'operations_manager', 'project_manager', 'procurement_manager'].includes(role)
  )
  const canMoveStock = Boolean(
    role && ['super_admin', 'operations_manager', 'project_manager', 'procurement_manager', 'civil_engineer', 'site_supervisor'].includes(role)
  )

  const [activeTab, setActiveTab] = useState<'stock' | 'ledger'>('stock')
  const [search, setSearch] = useState('')
  const [lowStockOnly, setLowStockOnly] = useState(false)
  const [projectFilter, setProjectFilter] = useState('all')
  const [actionError, setActionError] = useState<string | null>(null)

  // Add Material Modal
  const [showAddMat, setShowAddMat] = useState(false)
  const [sku, setSku] = useState('')
  const [matName, setMatName] = useState('')
  const [matCat, setMatCat] = useState<string>(MATERIAL_CATEGORIES[0])
  const [matUnit, setMatUnit] = useState<string>('bags')
  const [initStock, setInitStock] = useState('0')
  const [reorderLevel, setReorderLevel] = useState('25')
  const [unitCost, setUnitCost] = useState('0')
  const [supplierId, setSupplierId] = useState('')
  const [storeLocation, setStoreLocation] = useState('Central Store — Guwahati')

  // Movement Modal
  const [showMoveModal, setShowMoveModal] = useState(false)
  const [moveMatId, setMoveMatId] = useState('')
  const [moveType, setMoveType] = useState<MaterialTxType>('issue_to_site')
  const [moveQty, setMoveQty] = useState('')
  const [moveProjectId, setMoveProjectId] = useState('')
  const [moveUnitCost, setMoveUnitCost] = useState('')
  const [moveDate, setMoveDate] = useState(() => new Date().toISOString().split('T')[0])
  const [moveRef, setMoveRef] = useState('')
  const [moveNotes, setMoveNotes] = useState('')

  const [busy, setBusy] = useState(false)
  const [deleteTarget, setDeleteTarget] = useState<MaterialItem | null>(null)

  const filteredMaterials = useMemo(() => {
    const q = search.trim().toLowerCase()
    return materials.filter((m) => {
      const matchesQ =
        !q ||
        m.name.toLowerCase().includes(q) ||
        m.sku.toLowerCase().includes(q) ||
        m.category.toLowerCase().includes(q)
      const isLow = Number(m.current_stock) <= Number(m.reorder_level)
      return matchesQ && (!lowStockOnly || isLow)
    })
  }, [materials, search, lowStockOnly])

  const filteredTx = useMemo(() => {
    const q = search.trim().toLowerCase()
    return transactions.filter((tx) => {
      const matchesProj = projectFilter === 'all' || tx.project_id === projectFilter
      const matchesQ =
        !q ||
        (tx.material?.name && tx.material.name.toLowerCase().includes(q)) ||
        (tx.reference_no && tx.reference_no.toLowerCase().includes(q)) ||
        (tx.project?.name && tx.project.name.toLowerCase().includes(q))
      return matchesProj && matchesQ
    })
  }, [transactions, projectFilter, search])

  const totalInventoryValue = useMemo(
    () =>
      materials.reduce(
        (sum, m) => sum + Number(m.current_stock || 0) * Number(m.unit_cost || 0),
        0
      ),
    [materials]
  )

  function openMovementModal(presetMat?: MaterialItem, presetType: MaterialTxType = 'issue_to_site') {
    setMoveMatId(presetMat?.id || materials[0]?.id || '')
    setMoveType(presetType)
    setMoveQty('')
    setMoveUnitCost(presetMat ? String(presetMat.unit_cost) : '')
    setMoveRef('')
    setMoveNotes('')
    setActionError(null)
    setShowMoveModal(true)
  }

  async function handleCreateMaterial(e: React.FormEvent) {
    e.preventDefault()
    if (!matName.trim()) {
      setActionError('Material name is required.')
      return
    }
    const autoSku =
      sku.trim().toUpperCase() || `MAT-${String(materials.length + 1).padStart(3, '0')}`
    setBusy(true)
    setActionError(null)
    const res = await createMaterial({
      sku: autoSku,
      name: matName.trim(),
      category: matCat,
      unit: matUnit,
      current_stock: Math.max(0, Number(initStock) || 0),
      reorder_level: Math.max(0, Number(reorderLevel) || 0),
      unit_cost: Math.max(0, Number(unitCost) || 0),
      supplier_id: supplierId || null,
      location_store: storeLocation.trim() || null,
      is_active: true,
    })
    setBusy(false)
    if (res.error) {
      setActionError(res.error)
      return
    }
    setSku('')
    setMatName('')
    setShowAddMat(false)
    await reload()
  }

  async function handleRecordMovement(e: React.FormEvent) {
    e.preventDefault()
    const qty = Number(moveQty)
    if (!moveMatId || !(qty > 0)) {
      setActionError('Select a material and enter a quantity greater than zero.')
      return
    }
    if (moveType === 'issue_to_site' && !moveProjectId) {
      setActionError('Select a target project site when issuing stock.')
      return
    }
    setBusy(true)
    setActionError(null)
    const res = await recordMaterialMovement({
      materialId: moveMatId,
      txType: moveType,
      quantity: qty,
      projectId: moveProjectId || null,
      unitCost: moveUnitCost ? Number(moveUnitCost) : null,
      txDate: moveDate,
      referenceNo: moveRef.trim() || undefined,
      notes: moveNotes.trim() || undefined,
    })
    setBusy(false)
    if (res.error) {
      setActionError(res.error)
      return
    }
    setShowMoveModal(false)
    await reload()
  }

  async function handleDeleteMaterial() {
    if (!deleteTarget) return
    setBusy(true)
    const res = await deleteMaterial(deleteTarget.id)
    setBusy(false)
    if (res.error) setActionError(res.error)
    setDeleteTarget(null)
    await reload()
  }

  function handleExportCsv() {
    const today = new Date().toISOString().split('T')[0]
    downloadCsvFile(
      `hassan_os_inventory_${today}.csv`,
      ['SKU', 'Material', 'Category', 'Current Stock', 'Reorder Level', 'Unit', 'Unit Cost', 'Low Stock?'],
      filteredMaterials.map((m) => [
        m.sku,
        m.name,
        m.category,
        Number(m.current_stock),
        Number(m.reorder_level),
        m.unit,
        Number(m.unit_cost),
        Number(m.current_stock) <= Number(m.reorder_level) ? 'YES' : 'OK',
      ])
    )
  }

  function handleExportExcel() {
    const today = new Date().toISOString().split('T')[0]
    downloadFinanceWorkbook(`hassan_os_inventory_ledger_${today}.xlsx`, [
      {
        name: 'Stock Catalog',
        rows: filteredMaterials.map((m) => ({
          SKU: m.sku,
          Material: m.name,
          Category: m.category,
          'Current Stock': Number(m.current_stock),
          'Reorder Level': Number(m.reorder_level),
          Unit: m.unit,
          'Unit Cost': Number(m.unit_cost),
          Supplier: m.supplier?.name || '',
          Store: m.location_store || '',
        })),
      },
      {
        name: 'Material Movements',
        rows: filteredTx.map((t) => ({
          Date: t.tx_date,
          Material: t.material?.name || '',
          Type: t.tx_type,
          Quantity: Number(t.quantity),
          Unit: t.material?.unit || '',
          Project: t.project?.name || 'Central Store',
          Reference: t.reference_no || '',
          Notes: t.notes || '',
        })),
      },
    ])
  }

  const combinedError = actionError || loadError

  return (
    <>
      <PageHeader
        title="Inventory & Material Management"
        description="Track store stock levels, low-stock alerts, site material issues, returns, and wastage."
      >
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleExportCsv}
            className="px-3 py-2 text-xs font-semibold text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 inline-flex items-center gap-1.5"
          >
            <Download className="h-3.5 w-3.5" />
            CSV
          </button>
          <button
            type="button"
            onClick={handleExportExcel}
            className="px-3 py-2 text-xs font-semibold text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 inline-flex items-center gap-1.5"
          >
            <FileSpreadsheet className="h-3.5 w-3.5 text-emerald-700" />
            Excel
          </button>
          {canMoveStock && materials.length > 0 && (
            <button
              type="button"
              onClick={() => openMovementModal()}
              className="px-3.5 py-2 text-xs font-semibold text-indigo-900 bg-indigo-50 border border-indigo-200 rounded-lg hover:bg-indigo-100 inline-flex items-center gap-1.5"
            >
              <ArrowLeftRight className="h-3.5 w-3.5" />
              Issue / Receive Stock
            </button>
          )}
          {canManageCatalog && (
            <button
              type="button"
              onClick={() => setShowAddMat(true)}
              className="px-3.5 py-2 text-xs font-semibold text-white bg-primary-950 rounded-lg hover:bg-primary-900 inline-flex items-center gap-1.5"
            >
              <Plus className="h-3.5 w-3.5" />
              New Material
            </button>
          )}
        </div>
      </PageHeader>

      {lowStockItems.length > 0 && (
        <div className="mb-5 p-4 bg-amber-50 border border-amber-200 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-2.5 text-xs text-amber-950">
            <AlertTriangle className="h-5 w-5 text-amber-600 shrink-0 mt-0.5" />
            <div>
              <p className="font-bold">
                Low-Stock Alert: {lowStockItems.length} material{lowStockItems.length > 1 ? 's' : ''} at or below reorder level
              </p>
              <p className="text-amber-800 mt-0.5">
                {lowStockItems
                  .slice(0, 4)
                  .map((m) => `${m.name} (${m.current_stock} ${m.unit})`)
                  .join(' · ')}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              setActiveTab('stock')
              setLowStockOnly((p) => !p)
            }}
            className="px-3 py-1.5 text-xs font-semibold bg-white border border-amber-300 text-amber-900 rounded-lg hover:bg-amber-100 shrink-0"
          >
            {lowStockOnly ? 'Show All Stock' : 'Filter Low Stock'}
          </button>
        </div>
      )}

      {/* Metrics Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <div className="bg-white rounded-xl border border-gray-200 p-4">
          <span className="text-[11px] uppercase font-semibold text-gray-500">Tracked Materials</span>
          <p className="text-2xl font-bold font-mono text-gray-900 mt-1">{materials.length}</p>
        </div>
        <div className="bg-white rounded-xl border border-amber-200 p-4">
          <span className="text-[11px] uppercase font-semibold text-amber-800">Low-Stock Alerts</span>
          <p className="text-2xl font-bold font-mono text-amber-700 mt-1">{lowStockItems.length}</p>
        </div>
        <div className="bg-white rounded-xl border border-gray-200 p-4">
          <span className="text-[11px] uppercase font-semibold text-gray-500">Store Stock Value</span>
          <p className="text-2xl font-bold font-mono text-primary-950 mt-1">
            ₹{Math.round(totalInventoryValue).toLocaleString('en-IN')}
          </p>
        </div>
        <div className="bg-white rounded-xl border border-gray-200 p-4">
          <span className="text-[11px] uppercase font-semibold text-gray-500">Stock Movements</span>
          <p className="text-2xl font-bold font-mono text-gray-900 mt-1">{transactions.length}</p>
        </div>
      </div>

      {combinedError && (
        <div className="mb-4 p-3.5 bg-red-50 border border-red-200 rounded-lg text-xs text-red-700 flex items-center gap-2">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{combinedError}</span>
        </div>
      )}

      {/* Tabs & Search */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
        <div className="flex items-center gap-1 bg-gray-100 p-1 rounded-lg">
          <button
            type="button"
            onClick={() => setActiveTab('stock')}
            className={`px-3.5 py-1.5 text-xs font-semibold rounded-md ${
              activeTab === 'stock' ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-600'
            }`}
          >
            Stock Catalog ({filteredMaterials.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('ledger')}
            className={`px-3.5 py-1.5 text-xs font-semibold rounded-md ${
              activeTab === 'ledger' ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-600'
            }`}
          >
            Site Issue & Wastage Log ({filteredTx.length})
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-gray-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search SKU, material, challan..."
              className="pl-8 pr-3 py-1.5 border border-gray-300 rounded-lg text-xs"
            />
          </div>
          {activeTab === 'ledger' && (
            <select
              value={projectFilter}
              onChange={(e) => setProjectFilter(e.target.value)}
              className="py-1.5 px-3 border border-gray-300 rounded-lg text-xs bg-white"
            >
              <option value="all">All Projects & Central Store</option>
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.project_code} — {p.name}
                </option>
              ))}
            </select>
          )}
        </div>
      </div>

      {/* Content */}
      <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
        {activeTab === 'stock' ? (
          filteredMaterials.length === 0 && !loading ? (
            <EmptyState
              icon={Package}
              title="No materials in store catalog"
              description="Add cement, TMT steel, bricks, sand, tiles, and fittings to track site stock and wastage."
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs text-gray-700">
                <thead className="bg-gray-50 text-[11px] uppercase text-gray-500 border-b">
                  <tr>
                    <th className="py-2.5 px-3">SKU & Material</th>
                    <th className="py-2.5 px-3">Category</th>
                    <th className="py-2.5 px-3 text-right">On Hand</th>
                    <th className="py-2.5 px-3 text-right">Reorder Level</th>
                    <th className="py-2.5 px-3 text-right">Unit Cost (₹)</th>
                    <th className="py-2.5 px-3">Supplier / Store</th>
                    <th className="py-2.5 px-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {filteredMaterials.map((m) => {
                    const isLow = Number(m.current_stock) <= Number(m.reorder_level)
                    return (
                      <tr key={m.id} className={isLow ? 'bg-amber-50/40' : 'hover:bg-gray-50/50'}>
                        <td className="py-3 px-3">
                          <div className="font-semibold text-gray-900">{m.name}</div>
                          <div className="text-[10px] font-mono text-gray-500">{m.sku}</div>
                        </td>
                        <td className="py-3 px-3 text-gray-600">{m.category}</td>
                        <td className="py-3 px-3 text-right font-mono font-bold">
                          <span className={isLow ? 'text-amber-800' : 'text-gray-900'}>
                            {Number(m.current_stock).toLocaleString('en-IN')} {m.unit}
                          </span>
                          {isLow && (
                            <span className="ml-1.5 text-[10px] font-semibold px-1.5 py-0.5 rounded bg-amber-100 text-amber-800">
                              LOW
                            </span>
                          )}
                        </td>
                        <td className="py-3 px-3 text-right font-mono text-gray-500">
                          {Number(m.reorder_level).toLocaleString('en-IN')} {m.unit}
                        </td>
                        <td className="py-3 px-3 text-right font-mono">
                          ₹{Number(m.unit_cost).toLocaleString('en-IN')}
                        </td>
                        <td className="py-3 px-3 text-[11px] text-gray-600">
                          <div>{m.supplier?.name || 'Open Market'}</div>
                          {m.location_store && <div className="text-gray-400">{m.location_store}</div>}
                        </td>
                        <td className="py-3 px-3 text-right space-x-2">
                          {canMoveStock && (
                            <button
                              type="button"
                              onClick={() => openMovementModal(m, 'issue_to_site')}
                              className="px-2 py-1 text-[11px] font-semibold text-indigo-800 bg-indigo-50 rounded hover:bg-indigo-100"
                            >
                              Issue
                            </button>
                          )}
                          {isSuperAdmin && (
                            <button
                              type="button"
                              onClick={() => setDeleteTarget(m)}
                              className="p-1 text-gray-400 hover:text-red-600"
                              title="Delete material"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )
        ) : filteredTx.length === 0 && !loading ? (
          <EmptyState
            icon={ArrowLeftRight}
            title="No material transactions yet"
            description="Issue stock to active construction sites, receive supplier deliveries, or log returns/wastage."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs text-gray-700">
              <thead className="bg-gray-50 text-[11px] uppercase text-gray-500 border-b">
                <tr>
                  <th className="py-2.5 px-3">Date</th>
                  <th className="py-2.5 px-3">Material</th>
                  <th className="py-2.5 px-3">Type</th>
                  <th className="py-2.5 px-3">Project / Location</th>
                  <th className="py-2.5 px-3 text-right">Qty</th>
                  <th className="py-2.5 px-3">Ref / Notes</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {filteredTx.map((tx) => {
                  const isOut = tx.tx_type === 'issue_to_site' || tx.tx_type === 'wastage_loss'
                  return (
                    <tr key={tx.id} className="hover:bg-gray-50/50">
                      <td className="py-2.5 px-3 text-gray-500">
                        {new Date(tx.tx_date).toLocaleDateString('en-IN')}
                      </td>
                      <td className="py-2.5 px-3 font-semibold text-gray-900">
                        {tx.material?.name || 'Material'}
                      </td>
                      <td className="py-2.5 px-3">
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                            tx.tx_type === 'wastage_loss'
                              ? 'bg-rose-100 text-rose-800'
                              : isOut
                              ? 'bg-amber-100 text-amber-800'
                              : 'bg-emerald-100 text-emerald-800'
                          }`}
                        >
                          {MATERIAL_TX_TYPES.find((t) => t.value === tx.tx_type)?.label.split(' (')[0] ||
                            tx.tx_type}
                        </span>
                      </td>
                      <td className="py-2.5 px-3">
                        {tx.project ? `${tx.project.project_code} — ${tx.project.name}` : 'Central Store'}
                      </td>
                      <td className={`py-2.5 px-3 text-right font-mono font-bold ${isOut ? 'text-rose-700' : 'text-emerald-700'}`}>
                        {isOut ? '-' : '+'}
                        {Number(tx.quantity).toLocaleString('en-IN')} {tx.material?.unit || ''}
                      </td>
                      <td className="py-2.5 px-3 text-gray-500">
                        {tx.reference_no ? `${tx.reference_no} · ` : ''}
                        {tx.notes || '—'}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Add Material Modal */}
      {showAddMat && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 overflow-y-auto">
          <div className="bg-white rounded-xl shadow-xl max-w-md w-full p-6 space-y-4 my-6">
            <div className="flex items-center justify-between border-b pb-3">
              <h3 className="text-base font-bold text-gray-900">Add Inventory Material</h3>
              <button type="button" onClick={() => setShowAddMat(false)} className="text-gray-400 hover:text-gray-600">
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleCreateMaterial} className="space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium text-gray-700 mb-1">Material Name *</label>
                  <input type="text" required value={matName} onChange={(e) => setMatName(e.target.value)} placeholder="e.g. OPC 53 Cement" className="w-full px-3 py-2 border border-gray-300 rounded-lg" />
                </div>
                <div>
                  <label className="block font-medium text-gray-700 mb-1">SKU Code</label>
                  <input type="text" value={sku} onChange={(e) => setSku(e.target.value)} placeholder="Auto if blank" className="w-full px-3 py-2 border border-gray-300 rounded-lg font-mono" />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium text-gray-700 mb-1">Category</label>
                  <select value={matCat} onChange={(e) => setMatCat(e.target.value)} className="w-full px-3 py-2 border border-gray-300 rounded-lg">
                    {MATERIAL_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block font-medium text-gray-700 mb-1">Unit</label>
                  <select value={matUnit} onChange={(e) => setMatUnit(e.target.value)} className="w-full px-3 py-2 border border-gray-300 rounded-lg uppercase">
                    {MATERIAL_UNITS.map((u) => <option key={u} value={u}>{u}</option>)}
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block font-medium text-gray-700 mb-1">Opening Stock</label>
                  <input type="number" min="0" step="0.01" value={initStock} onChange={(e) => setInitStock(e.target.value)} className="w-full px-3 py-2 border border-gray-300 rounded-lg font-mono" />
                </div>
                <div>
                  <label className="block font-medium text-gray-700 mb-1">Reorder Alert</label>
                  <input type="number" min="0" step="0.01" value={reorderLevel} onChange={(e) => setReorderLevel(e.target.value)} className="w-full px-3 py-2 border border-gray-300 rounded-lg font-mono" />
                </div>
                <div>
                  <label className="block font-medium text-gray-700 mb-1">Unit Cost (₹)</label>
                  <input type="number" min="0" step="0.01" value={unitCost} onChange={(e) => setUnitCost(e.target.value)} className="w-full px-3 py-2 border border-gray-300 rounded-lg font-mono" />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium text-gray-700 mb-1">Preferred Supplier</label>
                  <select value={supplierId} onChange={(e) => setSupplierId(e.target.value)} className="w-full px-3 py-2 border border-gray-300 rounded-lg">
                    <option value="">Open Market / None</option>
                    {contractors.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block font-medium text-gray-700 mb-1">Store Location</label>
                  <input type="text" value={storeLocation} onChange={(e) => setStoreLocation(e.target.value)} className="w-full px-3 py-2 border border-gray-300 rounded-lg" />
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-3 border-t">
                <button type="button" onClick={() => setShowAddMat(false)} className="px-3 py-2 border border-gray-300 rounded-lg text-gray-700">Cancel</button>
                <button type="submit" disabled={busy} className="px-4 py-2 bg-primary-950 text-white rounded-lg font-semibold disabled:opacity-50">
                  {busy ? 'Saving...' : 'Save Material'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Stock Movement Modal */}
      {showMoveModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 overflow-y-auto">
          <div className="bg-white rounded-xl shadow-xl max-w-md w-full p-6 space-y-4 my-6">
            <div className="flex items-center justify-between border-b pb-3">
              <h3 className="text-base font-bold text-gray-900">Record Stock Movement</h3>
              <button type="button" onClick={() => setShowMoveModal(false)} className="text-gray-400 hover:text-gray-600">
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleRecordMovement} className="space-y-3 text-xs">
              <div>
                <label className="block font-medium text-gray-700 mb-1">Material *</label>
                <select required value={moveMatId} onChange={(e) => setMoveMatId(e.target.value)} className="w-full px-3 py-2 border border-gray-300 rounded-lg">
                  <option value="">Select material...</option>
                  {materials.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name} (Avail: {m.current_stock} {m.unit})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-medium text-gray-700 mb-1">Transaction Type *</label>
                <select value={moveType} onChange={(e) => setMoveType(e.target.value as MaterialTxType)} className="w-full px-3 py-2 border border-gray-300 rounded-lg">
                  {MATERIAL_TX_TYPES.filter((t) => canRecordPurchase || t.value !== 'purchase_in').map((t) => (
                    <option key={t.value} value={t.value}>{t.label}</option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium text-gray-700 mb-1">Quantity *</label>
                  <input type="number" required min="0.001" step="any" value={moveQty} onChange={(e) => setMoveQty(e.target.value)} className="w-full px-3 py-2 border border-gray-300 rounded-lg font-mono font-bold" />
                </div>
                <div>
                  <label className="block font-medium text-gray-700 mb-1">Date</label>
                  <input type="date" required value={moveDate} onChange={(e) => setMoveDate(e.target.value)} className="w-full px-3 py-2 border border-gray-300 rounded-lg" />
                </div>
              </div>
              <div>
                <label className="block font-medium text-gray-700 mb-1">
                  Project Site {moveType === 'issue_to_site' ? '*' : '(Optional)'}
                </label>
                <select
                  required={moveType === 'issue_to_site'}
                  value={moveProjectId}
                  onChange={(e) => setMoveProjectId(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg"
                >
                  <option value="">Central Store / General</option>
                  {projects.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.project_code} — {p.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium text-gray-700 mb-1">Challan / Slip Ref</label>
                  <input type="text" value={moveRef} onChange={(e) => setMoveRef(e.target.value)} placeholder="e.g. CH-204" className="w-full px-3 py-2 border border-gray-300 rounded-lg" />
                </div>
                <div>
                  <label className="block font-medium text-gray-700 mb-1">Unit Cost (₹)</label>
                  <input type="number" min="0" step="0.01" value={moveUnitCost} onChange={(e) => setMoveUnitCost(e.target.value)} className="w-full px-3 py-2 border border-gray-300 rounded-lg font-mono" />
                </div>
              </div>
              <div>
                <label className="block font-medium text-gray-700 mb-1">Notes</label>
                <input type="text" value={moveNotes} onChange={(e) => setMoveNotes(e.target.value)} placeholder="Slab casting issue, unloading remarks..." className="w-full px-3 py-2 border border-gray-300 rounded-lg" />
              </div>
              <div className="flex justify-end gap-2 pt-3 border-t">
                <button type="button" onClick={() => setShowMoveModal(false)} className="px-3 py-2 border border-gray-300 rounded-lg text-gray-700">Cancel</button>
                <button type="submit" disabled={busy} className="px-4 py-2 bg-primary-950 text-white rounded-lg font-semibold disabled:opacity-50">
                  {busy ? 'Recording...' : 'Save Stock Entry'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Material Item"
        message={`Delete "${deleteTarget?.name}" (${deleteTarget?.sku})? Items with transaction history cannot be deleted.`}
        confirmLabel="Delete Material"
        destructive
        loading={busy}
        onConfirm={handleDeleteMaterial}
        onCancel={() => setDeleteTarget(null)}
      />
    </>
  )
}
