import { useState, useEffect, useCallback, useMemo } from 'react'
import {
  FolderArchive,
  Upload,
  Eye,
  EyeOff,
  ExternalLink,
  Trash2,
  GitBranch,
  X,
  AlertCircle,
} from 'lucide-react'
import { PageHeader } from '../components/PageHeader'
import { EmptyState } from '../components/EmptyState'
import { useAuth } from '../context/useAuth'
import { useProjects } from '../hooks/useProjects'
import { useCustomers } from '../hooks/useCustomers'
import {
  DOCUMENT_FOLDERS,
  type DocumentFolder,
  type ProjectDocument,
} from '../types/org'
import {
  buildFinancialYearOptions,
  formatFileSize,
  getIndianFinancialYear,
  getNextDocumentVersion,
  normalizeDocumentGroupKey,
} from '../lib/orgUtils'
import {
  deleteProjectDocument,
  fetchProjectDocuments,
  getVaultDocumentSignedUrl,
  toggleDocumentClientVisible,
  uploadVaultDocument,
} from '../services/orgService'

export function DocumentsPage() {
  const { role, isSuperAdmin } = useAuth()
  const { projects } = useProjects()
  const { customers } = useCustomers()

  const canUpload = Boolean(
    role &&
      ['super_admin', 'operations_manager', 'project_manager', 'civil_engineer', 'accountant', 'sales_executive'].includes(
        role
      )
  )
  const canToggleClient = Boolean(
    role &&
      ['super_admin', 'operations_manager', 'project_manager', 'civil_engineer', 'accountant'].includes(role)
  )
  const canDelete = Boolean(isSuperAdmin || role === 'operations_manager')

  const [docs, setDocs] = useState<ProjectDocument[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  // Filters
  const [projectFilter, setProjectFilter] = useState('all')
  const [customerFilter, setCustomerFilter] = useState('all')
  const [fyFilter, setFyFilter] = useState('all')
  const [folderFilter, setFolderFilter] = useState('all')
  const [latestOnly, setLatestOnly] = useState(true)

  // Upload / New Version modal
  const [showUpload, setShowUpload] = useState(false)
  const [upTitle, setUpTitle] = useState('')
  const [upGroupKey, setUpGroupKey] = useState('')
  const [upProjectId, setUpProjectId] = useState('')
  const [upCustomerId, setUpCustomerId] = useState('')
  const [upFy, setUpFy] = useState(() => getIndianFinancialYear())
  const [upFolder, setUpFolder] = useState<DocumentFolder>('Drawings & Plans')
  const [upClientVisible, setUpClientVisible] = useState(false)
  const [upNotes, setUpNotes] = useState('')
  const [upFile, setUpFile] = useState<File | null>(null)

  const fyOptions = useMemo(() => buildFinancialYearOptions(), [])

  const reload = useCallback(async () => {
    setLoading(true)
    const res = await fetchProjectDocuments({
      projectId: projectFilter,
      customerId: customerFilter,
      financialYear: fyFilter,
    })
    if (res.data) setDocs(res.data)
    setError(res.error)
    setLoading(false)
  }, [projectFilter, customerFilter, fyFilter])

  useEffect(() => {
    let cancelled = false
    fetchProjectDocuments({
      projectId: projectFilter,
      customerId: customerFilter,
      financialYear: fyFilter,
    }).then((res) => {
      if (cancelled) return
      if (res.data) setDocs(res.data)
      setError(res.error)
      setLoading(false)
    })
    return () => {
      cancelled = true
    }
  }, [projectFilter, customerFilter, fyFilter])

  const filteredDocs = useMemo(() => {
    return docs.filter((d) => {
      if (latestOnly && !d.is_latest) return false
      if (folderFilter !== 'all' && d.folder_category !== folderFilter) return false
      return true
    })
  }, [docs, latestOnly, folderFilter])

  const effectiveGroupKey = upGroupKey || normalizeDocumentGroupKey(upTitle)
  const nextVersionNumber = useMemo(
    () =>
      getNextDocumentVersion(
        docs,
        effectiveGroupKey,
        upProjectId || null,
        upCustomerId || null
      ),
    [docs, effectiveGroupKey, upProjectId, upCustomerId]
  )

  function openNewDocumentModal(existingDoc?: ProjectDocument) {
    if (existingDoc) {
      setUpTitle(existingDoc.title)
      setUpGroupKey(existingDoc.document_group_key)
      setUpProjectId(existingDoc.project_id || '')
      setUpCustomerId(existingDoc.customer_id || '')
      setUpFy(existingDoc.financial_year)
      setUpFolder(existingDoc.folder_category)
      setUpClientVisible(existingDoc.client_visible)
    } else {
      setUpTitle('')
      setUpGroupKey('')
      setUpProjectId(projectFilter !== 'all' ? projectFilter : '')
      setUpCustomerId(customerFilter !== 'all' ? customerFilter : '')
      setUpFy(getIndianFinancialYear())
      setUpFolder('Drawings & Plans')
      setUpClientVisible(false)
    }
    setUpNotes('')
    setUpFile(null)
    setError(null)
    setShowUpload(true)
  }

  async function handleUploadSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!upTitle.trim() || !upFile) {
      setError('Document title and file are required.')
      return
    }
    setBusy(true)
    setError(null)
    const res = await uploadVaultDocument({
      file: upFile,
      title: upTitle,
      folderCategory: upFolder,
      financialYear: upFy,
      projectId: upProjectId || null,
      customerId: upCustomerId || null,
      documentGroupKey: effectiveGroupKey,
      versionNumber: nextVersionNumber,
      clientVisible: upClientVisible,
      notes: upNotes,
    })
    setBusy(false)
    if (res.error) {
      setError(res.error)
      return
    }
    setShowUpload(false)
    await reload()
  }

  async function handleOpenDoc(storagePath: string) {
    setError(null)
    const res = await getVaultDocumentSignedUrl(storagePath)
    if (res.data) {
      window.open(res.data, '_blank', 'noopener,noreferrer')
    } else if (res.error) {
      setError(res.error)
    }
  }

  async function handleToggleVisible(doc: ProjectDocument) {
    setBusy(true)
    const res = await toggleDocumentClientVisible(doc.id, !doc.client_visible)
    setBusy(false)
    if (res.error) setError(res.error)
    await reload()
  }

  async function handleDelete(doc: ProjectDocument) {
    if (!window.confirm(`Delete "${doc.title}" (v${doc.version_number}) permanently?`)) return
    setBusy(true)
    const res = await deleteProjectDocument(doc.id, doc.storage_path)
    setBusy(false)
    if (res.error) setError(res.error)
    await reload()
  }

  return (
    <>
      <PageHeader
        title="Document Vault"
        description="Organized by Customer, Project & Financial Year with automatic revision versioning and Client Portal visibility controls."
      >
        {canUpload && (
          <button
            type="button"
            onClick={() => openNewDocumentModal()}
            className="px-4 py-2 text-xs font-semibold text-white bg-primary-950 rounded-lg hover:bg-primary-900 inline-flex items-center gap-1.5 shadow-sm"
          >
            <Upload className="h-4 w-4" />
            Upload Document
          </button>
        )}
      </PageHeader>

      {error && (
        <div className="mb-4 p-3.5 bg-amber-50 border border-amber-200 rounded-lg text-xs text-amber-900 flex items-center gap-2">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Filter Bar */}
      <div className="bg-white rounded-xl border border-gray-200 p-4 mb-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 text-xs">
        <select
          value={projectFilter}
          onChange={(e) => setProjectFilter(e.target.value)}
          className="px-3 py-2 border border-gray-300 rounded-lg bg-white"
        >
          <option value="all">All Projects</option>
          {projects.map((p) => (
            <option key={p.id} value={p.id}>
              {p.project_code} — {p.name}
            </option>
          ))}
        </select>

        <select
          value={customerFilter}
          onChange={(e) => setCustomerFilter(e.target.value)}
          className="px-3 py-2 border border-gray-300 rounded-lg bg-white"
        >
          <option value="all">All Customers</option>
          {customers.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>

        <select
          value={fyFilter}
          onChange={(e) => setFyFilter(e.target.value)}
          className="px-3 py-2 border border-gray-300 rounded-lg bg-white"
        >
          <option value="all">All Financial Years</option>
          {fyOptions.map((fy) => (
            <option key={fy} value={fy}>
              {fy}
            </option>
          ))}
        </select>

        <select
          value={folderFilter}
          onChange={(e) => setFolderFilter(e.target.value)}
          className="px-3 py-2 border border-gray-300 rounded-lg bg-white"
        >
          <option value="all">All Folders</option>
          {DOCUMENT_FOLDERS.map((f) => (
            <option key={f} value={f}>
              {f}
            </option>
          ))}
        </select>

        <label className="inline-flex items-center gap-2 px-3 py-2 border border-gray-200 rounded-lg bg-gray-50 font-medium text-gray-700 cursor-pointer">
          <input
            type="checkbox"
            checked={latestOnly}
            onChange={(e) => setLatestOnly(e.target.checked)}
            className="rounded border-gray-300"
          />
          Show latest versions only
        </label>
      </div>

      {/* Vault Table */}
      <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
        {filteredDocs.length === 0 && !loading ? (
          <EmptyState
            icon={FolderArchive}
            title="No vault documents match"
            description="Upload architectural drawings, municipal sanctions, agreements, or invoices with revision history."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs text-gray-700">
              <thead className="bg-gray-50 text-[11px] uppercase text-gray-500 border-b">
                <tr>
                  <th className="py-2.5 px-3">Document & Folder</th>
                  <th className="py-2.5 px-3">Project / Client</th>
                  <th className="py-2.5 px-3">FY</th>
                  <th className="py-2.5 px-3">Version</th>
                  <th className="py-2.5 px-3">Client Portal</th>
                  <th className="py-2.5 px-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {filteredDocs.map((doc) => (
                  <tr key={doc.id} className="hover:bg-gray-50/50">
                    <td className="py-3 px-3">
                      <div className="font-semibold text-gray-900">{doc.title}</div>
                      <div className="text-[11px] text-gray-500">
                        {doc.folder_category} · {doc.file_name} ({formatFileSize(doc.file_size_bytes)})
                      </div>
                    </td>
                    <td className="py-3 px-3">
                      <div className="font-medium text-gray-900">
                        {doc.project ? `${doc.project.project_code} — ${doc.project.name}` : 'Company Vault'}
                      </div>
                      <div className="text-[11px] text-gray-500">{doc.customer?.name || '—'}</div>
                    </td>
                    <td className="py-3 px-3 font-mono">{doc.financial_year}</td>
                    <td className="py-3 px-3">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                          doc.is_latest
                            ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                            : 'bg-gray-100 text-gray-600'
                        }`}
                      >
                        v{doc.version_number} {doc.is_latest ? '(Latest)' : ''}
                      </span>
                    </td>
                    <td className="py-3 px-3">
                      {canToggleClient ? (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => handleToggleVisible(doc)}
                          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold border transition-colors ${
                            doc.client_visible
                              ? 'bg-indigo-50 text-indigo-800 border-indigo-200 hover:bg-indigo-100'
                              : 'bg-gray-50 text-gray-600 border-gray-200 hover:bg-gray-100'
                          }`}
                        >
                          {doc.client_visible ? <Eye className="h-3 w-3" /> : <EyeOff className="h-3 w-3" />}
                          {doc.client_visible ? 'Client Visible' : 'Internal Only'}
                        </button>
                      ) : (
                        <span className="text-[11px] text-gray-500">
                          {doc.client_visible ? 'Client Visible' : 'Internal Only'}
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-3 text-right space-x-2 whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => handleOpenDoc(doc.storage_path)}
                        className="inline-flex items-center gap-1 text-[11px] font-semibold text-primary-700 hover:underline"
                      >
                        <ExternalLink className="h-3.5 w-3.5" />
                        Open
                      </button>
                      {canUpload && doc.is_latest && (
                        <button
                          type="button"
                          onClick={() => openNewDocumentModal(doc)}
                          className="inline-flex items-center gap-1 text-[11px] font-semibold text-indigo-700 hover:underline"
                        >
                          <GitBranch className="h-3.5 w-3.5" />
                          New v{doc.version_number + 1}
                        </button>
                      )}
                      {canDelete && (
                        <button
                          type="button"
                          onClick={() => handleDelete(doc)}
                          className="p-1 text-gray-400 hover:text-red-600"
                          title="Delete version"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Upload / New Version Modal */}
      {showUpload && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 overflow-y-auto">
          <div className="bg-white rounded-xl shadow-xl max-w-lg w-full p-6 space-y-4 my-6">
            <div className="flex items-center justify-between border-b pb-3">
              <h3 className="text-base font-bold text-gray-900">
                {upGroupKey ? `Upload Revision v${nextVersionNumber}` : 'Upload Document to Vault'}
              </h3>
              <button type="button" onClick={() => setShowUpload(false)} className="text-gray-400 hover:text-gray-600">
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleUploadSubmit} className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold text-gray-700 mb-1">Document Title *</label>
                <input
                  type="text"
                  required
                  value={upTitle}
                  onChange={(e) => setUpTitle(e.target.value)}
                  placeholder="e.g. Ground Floor Working Plan (Architectural)"
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-gray-700 mb-1">Project Site</label>
                  <select
                    value={upProjectId}
                    onChange={(e) => {
                      const pid = e.target.value
                      setUpProjectId(pid)
                      const proj = projects.find((p) => p.id === pid)
                      if (proj && proj.customer_id) setUpCustomerId(proj.customer_id)
                    }}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg"
                  >
                    <option value="">Company / General</option>
                    {projects.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.project_code} — {p.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block font-semibold text-gray-700 mb-1">Customer</label>
                  <select
                    value={upCustomerId}
                    onChange={(e) => setUpCustomerId(e.target.value)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg"
                  >
                    <option value="">None / Internal</option>
                    {customers.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-gray-700 mb-1">Folder Category</label>
                  <select
                    value={upFolder}
                    onChange={(e) => setUpFolder(e.target.value as DocumentFolder)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg"
                  >
                    {DOCUMENT_FOLDERS.map((f) => (
                      <option key={f} value={f}>
                        {f}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block font-semibold text-gray-700 mb-1">Financial Year</label>
                  <select
                    value={upFy}
                    onChange={(e) => setUpFy(e.target.value)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg"
                  >
                    {fyOptions.map((fy) => (
                      <option key={fy} value={fy}>
                        {fy}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-semibold text-gray-700 mb-1">
                  Select File (PDF, Image, XLSX, DOCX, CSV, ZIP up to 15 MB) *
                </label>
                <input
                  type="file"
                  required
                  onChange={(e) => setUpFile(e.target.files?.[0] || null)}
                  className="w-full text-xs border border-gray-300 rounded-lg p-2"
                />
              </div>

              <label className="flex items-center gap-2 p-3 bg-indigo-50/70 border border-indigo-200 rounded-lg cursor-pointer">
                <input
                  type="checkbox"
                  checked={upClientVisible}
                  onChange={(e) => setUpClientVisible(e.target.checked)}
                />
                <span className="font-medium text-indigo-950">
                  Share this document in the Client Portal (`client_visible = true`)
                </span>
              </label>

              <div>
                <label className="block font-semibold text-gray-700 mb-1">Revision Notes</label>
                <input
                  type="text"
                  value={upNotes}
                  onChange={(e) => setUpNotes(e.target.value)}
                  placeholder="Optional change summary..."
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg"
                />
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t">
                <button
                  type="button"
                  onClick={() => setShowUpload(false)}
                  className="px-4 py-2 border border-gray-300 rounded-lg text-gray-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={busy}
                  className="px-4 py-2 bg-primary-950 text-white rounded-lg font-semibold hover:bg-primary-900 disabled:opacity-50"
                >
                  {busy ? 'Uploading...' : `Upload v${nextVersionNumber}`}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  )
}
