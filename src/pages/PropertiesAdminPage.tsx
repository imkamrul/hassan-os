import { useState, useEffect, useCallback } from 'react'
import {
  Building2,
  Plus,
  Eye,
  EyeOff,
  Trash2,
  ShieldCheck,
  AlertCircle,
  X,
} from 'lucide-react'
import { PageHeader } from '../components/PageHeader'
import { EmptyState } from '../components/EmptyState'
import { useAuth } from '../context/useAuth'
import {
  ASSAM_MARKETPLACE_LOCATIONS,
  PRICE_UNITS,
  PROPERTY_TYPES,
  TRANSACTION_TYPES,
  formatAssamArea,
  type PriceUnit,
  type PropertyRecord,
  type PropertyType,
  type TransactionType,
} from '../types/property'
import {
  createPropertyAdmin,
  deletePropertyAdmin,
  fetchAllPropertiesAdmin,
  generatePropertyListingCode,
  updatePropertyAdmin,
} from '../services/marketplaceService'

export function PropertiesAdminPage() {
  const { isSuperAdmin, role } = useAuth()
  const canDelete = Boolean(isSuperAdmin || role === 'operations_manager')

  const [properties, setProperties] = useState<PropertyRecord[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [showModal, setShowModal] = useState(false)
  const [busy, setBusy] = useState(false)

  // Form state
  const [txType, setTxType] = useState<TransactionType>('buy')
  const [propType, setPropType] = useState<PropertyType>('plot')
  const [title, setTitle] = useState('')
  const [locality, setLocality] = useState('Jagiroad')
  const [district, setDistrict] = useState('Morigaon')
  const [lat, setLat] = useState('26.1211')
  const [lng, setLng] = useState('92.1931')
  const [areaSqFt, setAreaSqFt] = useState('2880')
  const [priceInr, setPriceInr] = useState('')
  const [priceUnit, setPriceUnit] = useState<PriceUnit>('total')
  const [isVerified, setIsVerified] = useState(true)
  const [badge, setBadge] = useState('Myadi Patta & Road Verified')
  const [ownerName, setOwnerName] = useState('')
  const [ownerPhone, setOwnerPhone] = useState('')

  const reload = useCallback(async () => {
    setLoading(true)
    const res = await fetchAllPropertiesAdmin()
    if (res.data) setProperties(res.data)
    setError(res.error)
    setLoading(false)
  }, [])

  useEffect(() => {
    let cancelled = false
    fetchAllPropertiesAdmin().then((res) => {
      if (cancelled) return
      if (res.data) setProperties(res.data)
      setError(res.error)
      setLoading(false)
    })
    return () => {
      cancelled = true
    }
  }, [])

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError(null)
    const res = await createPropertyAdmin({
      listing_code: generatePropertyListingCode(properties.length),
      transaction_type: txType,
      property_type: propType,
      title: title.trim(),
      description: null,
      district,
      locality,
      latitude: lat ? Number(lat) : null,
      longitude: lng ? Number(lng) : null,
      area_sqft: Number(areaSqFt) || 0,
      frontage_ft: null,
      road_width_ft: null,
      price_inr: Number(priceInr) || 0,
      price_unit: priceUnit,
      is_verified: isVerified,
      verification_badge: isVerified ? badge.trim() || 'Verified' : null,
      status: 'available',
      is_public: true,
      cover_image_url: null,
      gallery_urls: [],
      owner_name: ownerName.trim() || null,
      owner_phone: ownerPhone.trim() || null,
    })
    setBusy(false)
    if (res.error) {
      setError(res.error)
      return
    }
    setTitle('')
    setPriceInr('')
    setOwnerName('')
    setOwnerPhone('')
    setShowModal(false)
    await reload()
  }

  return (
    <>
      <PageHeader
        title="Real Estate Listings Manager"
        description="Publish verified Buy & Rent properties to the public marketplace (`public_properties` hides owner contact details)."
      >
        <button
          type="button"
          onClick={() => setShowModal(true)}
          className="px-4 py-2 text-xs font-semibold text-white bg-primary-950 rounded-lg hover:bg-primary-900 inline-flex items-center gap-1.5"
        >
          <Plus className="h-4 w-4" />
          New Property Listing
        </button>
      </PageHeader>

      {error && (
        <div className="mb-4 p-3.5 bg-amber-50 border border-amber-200 rounded-lg text-xs text-amber-900 flex items-center gap-2">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
        {properties.length === 0 && !loading ? (
          <EmptyState
            icon={Building2}
            title="No property listings published"
            description="Add plots, houses, apartments, or commercial spaces to display on the public Hassan Real Estate marketplace."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs text-gray-700">
              <thead className="bg-gray-50 text-[11px] uppercase text-gray-500 border-b">
                <tr>
                  <th className="py-2.5 px-3">Code & Title</th>
                  <th className="py-2.5 px-3">Location</th>
                  <th className="py-2.5 px-3">Area</th>
                  <th className="py-2.5 px-3 text-right">Price (₹)</th>
                  <th className="py-2.5 px-3">Visibility</th>
                  <th className="py-2.5 px-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {properties.map((p) => (
                  <tr key={p.id} className="hover:bg-gray-50/50">
                    <td className="py-3 px-3">
                      <div className="font-semibold text-gray-900">{p.title}</div>
                      <div className="text-[11px] text-gray-500 font-mono">
                        {p.listing_code} · {p.transaction_type.toUpperCase()} · {p.property_type}
                        {p.is_verified && (
                          <span className="ml-1.5 text-emerald-700 font-sans font-semibold inline-flex items-center gap-0.5">
                            <ShieldCheck className="h-3 w-3" /> Verified
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="py-3 px-3">{p.locality}, {p.district}</td>
                    <td className="py-3 px-3">
                      {Number(p.area_sqft).toLocaleString('en-IN')} sq.ft
                      <div className="text-[10px] text-gray-400">{formatAssamArea(p.area_sqft)}</div>
                    </td>
                    <td className="py-3 px-3 text-right font-mono font-bold text-primary-950">
                      ₹{Number(p.price_inr).toLocaleString('en-IN')}
                    </td>
                    <td className="py-3 px-3">
                      <button
                        type="button"
                        onClick={async () => {
                          await updatePropertyAdmin(p.id, { is_public: !p.is_public })
                          await reload()
                        }}
                        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold border ${
                          p.is_public
                            ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                            : 'bg-gray-100 text-gray-600 border-gray-200'
                        }`}
                      >
                        {p.is_public ? <Eye className="h-3 w-3" /> : <EyeOff className="h-3 w-3" />}
                        {p.is_public ? 'Public' : 'Hidden'}
                      </button>
                    </td>
                    <td className="py-3 px-3 text-right">
                      {canDelete && (
                        <button
                          type="button"
                          onClick={async () => {
                            if (!window.confirm(`Delete ${p.listing_code}?`)) return
                            await deletePropertyAdmin(p.id)
                            await reload()
                          }}
                          className="p-1 text-gray-400 hover:text-red-600"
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

      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 overflow-y-auto">
          <div className="bg-white rounded-xl shadow-xl max-w-lg w-full p-6 space-y-4 my-6">
            <div className="flex items-center justify-between border-b pb-3">
              <h3 className="text-base font-bold text-gray-900">Publish Property Listing</h3>
              <button type="button" onClick={() => setShowModal(false)}>
                <X className="h-5 w-5 text-gray-400" />
              </button>
            </div>
            <form onSubmit={handleCreate} className="space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <select value={txType} onChange={(e) => setTxType(e.target.value as TransactionType)} className="px-3 py-2 border border-gray-300 rounded-lg uppercase">
                  {TRANSACTION_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
                </select>
                <select value={propType} onChange={(e) => setPropType(e.target.value as PropertyType)} className="px-3 py-2 border border-gray-300 rounded-lg capitalize">
                  {PROPERTY_TYPES.map((pt) => <option key={pt} value={pt}>{pt}</option>)}
                </select>
              </div>
              <input type="text" required value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Listing Title (e.g. Commercial Plot near Jagiroad NH-27) *" className="w-full px-3 py-2 border border-gray-300 rounded-lg" />
              <div className="grid grid-cols-2 gap-3">
                <select
                  value={locality}
                  onChange={(e) => {
                    const loc = ASSAM_MARKETPLACE_LOCATIONS.find((l) => l.locality === e.target.value)
                    setLocality(e.target.value)
                    if (loc) {
                      setDistrict(loc.district)
                      setLat(String(loc.lat))
                      setLng(String(loc.lng))
                    }
                  }}
                  className="px-3 py-2 border border-gray-300 rounded-lg"
                >
                  {ASSAM_MARKETPLACE_LOCATIONS.map((l) => (
                    <option key={l.locality} value={l.locality}>{l.locality} ({l.district})</option>
                  ))}
                </select>
                <input type="text" value={district} onChange={(e) => setDistrict(e.target.value)} placeholder="District" className="px-3 py-2 border border-gray-300 rounded-lg" />
              </div>
              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="block text-[11px] text-gray-500 mb-0.5">Area (sq.ft)</label>
                  <input type="number" required min="1" value={areaSqFt} onChange={(e) => setAreaSqFt(e.target.value)} className="w-full px-2.5 py-2 border border-gray-300 rounded-lg font-mono" />
                </div>
                <div>
                  <label className="block text-[11px] text-gray-500 mb-0.5">Price (₹) *</label>
                  <input type="number" required min="1" value={priceInr} onChange={(e) => setPriceInr(e.target.value)} className="w-full px-2.5 py-2 border border-gray-300 rounded-lg font-mono" />
                </div>
                <div>
                  <label className="block text-[11px] text-gray-500 mb-0.5">Unit</label>
                  <select value={priceUnit} onChange={(e) => setPriceUnit(e.target.value as PriceUnit)} className="w-full px-2 py-2 border border-gray-300 rounded-lg">
                    {PRICE_UNITS.map((u) => <option key={u} value={u}>{u}</option>)}
                  </select>
                </div>
              </div>
              <p className="text-[11px] text-indigo-700 font-medium">
                Assam Conversion Preview: {formatAssamArea(Number(areaSqFt) || 0)}
              </p>
              <div className="grid grid-cols-2 gap-3">
                <input type="text" value={ownerName} onChange={(e) => setOwnerName(e.target.value)} placeholder="Owner Name (Private)" className="px-3 py-2 border border-gray-300 rounded-lg" />
                <input type="text" value={ownerPhone} onChange={(e) => setOwnerPhone(e.target.value)} placeholder="Owner Phone (Private)" className="px-3 py-2 border border-gray-300 rounded-lg" />
              </div>
              <label className="flex items-center gap-2">
                <input type="checkbox" checked={isVerified} onChange={(e) => setIsVerified(e.target.checked)} />
                <span>Mark as Verified ({badge})</span>
                <input type="text" value={badge} onChange={(e) => setBadge(e.target.value)} className="sr-only" />
              </label>
              <div className="flex justify-end gap-2 pt-3 border-t">
                <button type="button" onClick={() => setShowModal(false)} className="px-4 py-2 border border-gray-300 rounded-lg">Cancel</button>
                <button type="submit" disabled={busy} className="px-4 py-2 bg-primary-950 text-white rounded-lg font-semibold">
                  {busy ? 'Publishing...' : 'Publish Listing'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  )
}
