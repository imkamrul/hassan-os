import { useState, useEffect, useMemo } from 'react'
import { Link } from 'react-router-dom'
import {
  Building2,
  MapPin,
  Navigation,
  ShieldCheck,
  Search,
  HardHat,
  Home,
  Star,
  CheckCircle2,
  AlertCircle,
  X,
  UserCheck,
  Lock,
} from 'lucide-react'
import {
  ASSAM_MARKETPLACE_LOCATIONS,
  PROPERTY_TYPES,
  formatAssamArea,
  haversineDistanceKm,
  type PropertyType,
  type PublicContractor,
  type PublicProperty,
} from '../types/property'
import {
  fetchPublicContractors,
  fetchPublicProperties,
  submitPublicMarketplaceLead,
} from '../services/marketplaceService'
import {
  fetchPublicAgentByCode,
  getStoredReferralCode,
  saveReferralAttribution,
} from '../services/partnerService'
import type { PublicAgentBadge } from '../types/partner'

type HeroTab = 'buy' | 'rent' | 'sell' | 'contractor'

export function PublicMarketplacePage() {
  const [heroTab, setHeroTab] = useState<HeroTab>('buy')
  const [properties, setProperties] = useState<PublicProperty[]>([])
  const [contractors, setContractors] = useState<PublicContractor[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [referringAgent, setReferringAgent] = useState<PublicAgentBadge | null>(null)

  // Search & Filters
  const [locationFilter, setLocationFilter] = useState('All')
  const [typeFilter, setTypeFilter] = useState<'all' | PropertyType>('all')
  const [budgetMax, setBudgetMax] = useState('')
  const [verifiedOnly, setVerifiedOnly] = useState(false)
  const [userCoords, setUserCoords] = useState<{ lat: number; lng: number } | null>(null)
  const [gpsStatus, setGpsStatus] = useState<string | null>(null)

  // Enquiry Modal (Buy / Rent / Custom Sourcing / Contractor)
  const [enquiryModal, setEnquiryModal] = useState<{
    open: boolean
    leadType: 'buy_property' | 'rent_property' | 'find_contractor' | 'construction_project'
    title: string
    serviceOrTrade: string
    propertyId?: string
    district?: string
    locality?: string
  } | null>(null)
  const [eqName, setEqName] = useState('')
  const [eqPhone, setEqPhone] = useState('')
  const [eqEmail, setEqEmail] = useState('')
  const [eqBudget, setEqBudget] = useState('')
  const [eqMessage, setEqMessage] = useState('')
  const [eqSaving, setEqSaving] = useState(false)
  const [eqSuccess, setEqSuccess] = useState<string | null>(null)

  // Sell / Lease Out Form State
  const [sellName, setSellName] = useState('')
  const [sellPhone, setSellPhone] = useState('')
  const [sellDistrict, setSellDistrict] = useState('Morigaon')
  const [sellLocality, setSellLocality] = useState('Jagiroad')
  const [sellType, setSellType] = useState<PropertyType>('plot')
  const [sellArea, setSellArea] = useState('')
  const [sellPrice, setSellPrice] = useState('')
  const [sellNotes, setSellNotes] = useState('')
  const [sellSaving, setSellSaving] = useState(false)
  const [sellDone, setSellDone] = useState<string | null>(null)

  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    const refFromUrl = params.get('ref')
    if (refFromUrl) {
      saveReferralAttribution(refFromUrl)
    }
    const activeCode = refFromUrl || getStoredReferralCode()
    if (activeCode) {
      fetchPublicAgentByCode(activeCode).then((res) => {
        if (res.data) setReferringAgent(res.data)
      })
    }
  }, [])

  useEffect(() => {
    let cancelled = false
    Promise.all([fetchPublicProperties(), fetchPublicContractors()]).then(
      ([propRes, contRes]) => {
        if (cancelled) return
        if (propRes.data) setProperties(propRes.data)
        if (contRes.data) setContractors(contRes.data)
        setError(propRes.error || contRes.error)
        setLoading(false)
      }
    )
    return () => {
      cancelled = true
    }
  }, [])

  function handleNearMe() {
    if (!navigator.geolocation) {
      setGpsStatus('GPS is not supported on this browser. Please select a locality.')
      return
    }
    setGpsStatus('Detecting your location...')
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setUserCoords({ lat: pos.coords.latitude, lng: pos.coords.longitude })
        setLocationFilter('All')
        setGpsStatus('Sorted by nearest properties to your GPS location.')
      },
      () => {
        setGpsStatus('Location permission denied. Showing properties by locality.')
      },
      { enableHighAccuracy: false, timeout: 8000 }
    )
  }

  const filteredProperties = useMemo(() => {
    const txTarget = heroTab === 'rent' ? 'rent' : 'buy'
    const maxB = Number(budgetMax) || 0

    const list = properties
      .filter((p) => {
        if (heroTab === 'buy' || heroTab === 'rent') {
          if (p.transaction_type !== txTarget) return false
        }
        if (locationFilter !== 'All') {
          const matchesLoc =
            p.locality.toLowerCase().includes(locationFilter.toLowerCase()) ||
            p.district.toLowerCase().includes(locationFilter.toLowerCase())
          if (!matchesLoc) return false
        }
        if (typeFilter !== 'all' && p.property_type !== typeFilter) return false
        if (verifiedOnly && !p.is_verified) return false
        if (maxB > 0 && Number(p.price_inr) > maxB) return false
        return true
      })
      .map((p) => {
        const distanceKm =
          userCoords && p.latitude !== null && p.longitude !== null
            ? haversineDistanceKm(userCoords.lat, userCoords.lng, Number(p.latitude), Number(p.longitude))
            : null
        return { ...p, distanceKm }
      })

    if (userCoords) {
      list.sort((a, b) => (a.distanceKm ?? 99999) - (b.distanceKm ?? 99999))
    }
    return list
  }, [properties, heroTab, locationFilter, typeFilter, verifiedOnly, budgetMax, userCoords])

  async function handleEnquirySubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!enquiryModal) return
    setEqSaving(true)
    setError(null)
    const res = await submitPublicMarketplaceLead({
      lead_type: enquiryModal.leadType,
      name: eqName,
      phone: eqPhone,
      email: eqEmail || null,
      district: enquiryModal.district || null,
      locality: enquiryModal.locality || null,
      property_id: enquiryModal.propertyId || null,
      service_or_trade: enquiryModal.serviceOrTrade,
      budget_or_asking_inr: eqBudget ? Number(eqBudget) : null,
      message: eqMessage || null,
      referred_by_agent_id: referringAgent?.id ?? null,
      referral_code_used: referringAgent?.agent_code ?? null,
    })
    setEqSaving(false)
    if (res.error) {
      setError(res.error)
      return
    }
    setEqSuccess('Thank you! Your enquiry has been received by Hassan Construction & Real Estate.')
    setEqName('')
    setEqPhone('')
    setEqEmail('')
    setEqBudget('')
    setEqMessage('')
    setEnquiryModal(null)
  }

  async function handleSellSubmit(e: React.FormEvent) {
    e.preventDefault()
    setSellSaving(true)
    setError(null)
    const res = await submitPublicMarketplaceLead({
      lead_type: 'sell_property',
      name: sellName,
      phone: sellPhone,
      district: sellDistrict,
      locality: sellLocality,
      service_or_trade: `Sell/Lease ${sellType}`,
      area_details: sellArea || null,
      budget_or_asking_inr: sellPrice ? Number(sellPrice) : null,
      message: sellNotes || null,
      referred_by_agent_id: referringAgent?.id ?? null,
      referral_code_used: referringAgent?.agent_code ?? null,
    })
    setSellSaving(false)
    if (res.error) {
      setError(res.error)
      return
    }
    setSellDone('Property submission received! Our verification team will contact you shortly.')
    setSellName('')
    setSellPhone('')
    setSellArea('')
    setSellPrice('')
    setSellNotes('')
  }

  return (
    <div className="min-h-screen bg-surface text-gray-900">
      {/* Top Navigation */}
      <header className="bg-primary-950 text-white sticky top-0 z-30 shadow-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <Link to="/" className="flex items-center gap-2.5">
            <div className="p-2 bg-white/10 rounded-lg">
              <Building2 className="h-5 w-5 text-primary-300" />
            </div>
            <div>
              <span className="font-bold text-sm sm:text-base tracking-tight block leading-tight">
                Hassan Construction &amp; Real Estate
              </span>
              <span className="text-[10px] text-primary-300 uppercase tracking-wider hidden sm:block">
                Assam&apos;s Verified Property &amp; Turnkey Ecosystem
              </span>
            </div>
          </Link>

          <nav className="hidden md:flex items-center gap-5 text-xs font-semibold text-primary-100">
            <button type="button" onClick={() => setHeroTab('buy')} className="hover:text-white">
              Buy / Rent
            </button>
            <button type="button" onClick={() => setHeroTab('sell')} className="hover:text-white">
              Sell Property
            </button>
            <button type="button" onClick={() => setHeroTab('contractor')} className="hover:text-white">
              Find Contractor
            </button>
            <Link to="/partner/apply" className="text-amber-300 hover:text-amber-200">
              Become a Partner
            </Link>
          </nav>

          <div className="flex items-center gap-2">
            <Link
              to="/client-portal"
              className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-white/10 hover:bg-white/20 inline-flex items-center gap-1.5"
            >
              <UserCheck className="h-3.5 w-3.5" />
              Customer Login
            </Link>
            <Link
              to="/login"
              className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-primary-600 hover:bg-primary-500 text-white inline-flex items-center gap-1.5"
            >
              <Lock className="h-3.5 w-3.5" />
              Company Login
            </Link>
          </div>
        </div>
      </header>

      {referringAgent && (
        <div className="bg-emerald-50 border-b border-emerald-200">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2 text-emerald-950">
              <UserCheck className="h-4 w-4 text-emerald-700" />
              <span>
                Referred by Partner <strong>{referringAgent.full_name}</strong> ({referringAgent.agent_code})
              </span>
              {referringAgent.rera_verified && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-600 text-white font-semibold text-[11px]">
                  <ShieldCheck className="h-3 w-3" />
                  RERA Verified {referringAgent.rera_number ? `• ${referringAgent.rera_number}` : ''}
                </span>
              )}
            </div>
            <span className="text-emerald-700 font-medium">30-day partner attribution active</span>
          </div>
        </div>
      )}

      {/* Hero & Unified Search Bar */}
      <section className="bg-gradient-to-br from-primary-950 via-primary-900 to-slate-900 text-white py-10 sm:py-14 px-4">
        <div className="max-w-6xl mx-auto space-y-6">
          <div className="max-w-3xl">
            <h1 className="text-2xl sm:text-4xl font-extrabold tracking-tight">
              Verified Land, Homes &amp; Turnkey Construction Across Assam
            </h1>
            <p className="text-sm sm:text-base text-primary-200 mt-2">
              Search verified plots in Morigaon, Jagiroad, Dharamtul, Bhurbandha, Nagaon &amp; Guwahati, list your property, or hire vetted civil contractors.
            </p>
          </div>

          {/* Search Tabs */}
          <div className="bg-white text-gray-900 rounded-2xl p-4 sm:p-5 shadow-xl space-y-4">
            <div className="flex flex-wrap gap-2 border-b border-gray-200 pb-3">
              {(
                [
                  { id: 'buy', label: 'Buy Property' },
                  { id: 'rent', label: 'Rent / Lease' },
                  { id: 'sell', label: 'Sell / Rent Out' },
                  { id: 'contractor', label: 'Find Contractor / Build' },
                ] as const
              ).map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setHeroTab(t.id)}
                  className={`px-4 py-2 rounded-lg text-xs font-bold transition-colors ${
                    heroTab === t.id
                      ? 'bg-primary-950 text-white'
                      : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            {(heroTab === 'buy' || heroTab === 'rent') && (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 text-xs">
                <select
                  value={locationFilter}
                  onChange={(e) => setLocationFilter(e.target.value)}
                  className="px-3 py-2.5 border border-gray-300 rounded-lg bg-white"
                >
                  <option value="All">All Assam Locations</option>
                  {ASSAM_MARKETPLACE_LOCATIONS.map((loc) => (
                    <option key={loc.locality} value={loc.locality}>
                      {loc.locality} ({loc.district})
                    </option>
                  ))}
                </select>

                <select
                  value={typeFilter}
                  onChange={(e) => setTypeFilter(e.target.value as 'all' | PropertyType)}
                  className="px-3 py-2.5 border border-gray-300 rounded-lg bg-white capitalize"
                >
                  <option value="all">All Property Types</option>
                  {PROPERTY_TYPES.map((pt) => (
                    <option key={pt} value={pt}>
                      {pt}
                    </option>
                  ))}
                </select>

                <input
                  type="number"
                  min="0"
                  value={budgetMax}
                  onChange={(e) => setBudgetMax(e.target.value)}
                  placeholder="Max Budget (₹)"
                  className="px-3 py-2.5 border border-gray-300 rounded-lg font-mono"
                />

                <label className="inline-flex items-center gap-2 px-3 py-2.5 border border-gray-300 rounded-lg bg-gray-50 font-medium cursor-pointer">
                  <input
                    type="checkbox"
                    checked={verifiedOnly}
                    onChange={(e) => setVerifiedOnly(e.target.checked)}
                  />
                  Verified Only
                </label>

                <button
                  type="button"
                  onClick={handleNearMe}
                  className="px-4 py-2.5 bg-emerald-700 hover:bg-emerald-800 text-white rounded-lg font-bold inline-flex items-center justify-center gap-1.5"
                >
                  <Navigation className="h-3.5 w-3.5" />
                  Near Me (GPS)
                </button>
              </div>
            )}

            {gpsStatus && (
              <p className="text-xs text-emerald-700 font-medium">{gpsStatus}</p>
            )}
          </div>
        </div>
      </section>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-10">
        {error && (
          <div className="p-4 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-900 flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}
        {eqSuccess && (
          <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-xl text-xs text-emerald-900 flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-2 font-semibold">
              <CheckCircle2 className="h-4 w-4 text-emerald-700" />
              {eqSuccess}
            </span>
            <button type="button" onClick={() => setEqSuccess(null)} className="font-bold">
              ×
            </button>
          </div>
        )}

        {/* BUY / RENT LISTINGS */}
        {(heroTab === 'buy' || heroTab === 'rent') && (
          <section className="space-y-5">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-gray-900">
                {heroTab === 'rent' ? 'Properties for Rent / Lease' : 'Verified Properties for Sale'} ({filteredProperties.length})
              </h2>
            </div>

            {loading ? (
              <div className="py-12 text-center text-sm text-gray-400">Loading verified properties...</div>
            ) : filteredProperties.length === 0 ? (
              <div className="bg-white rounded-2xl border border-dashed border-gray-300 p-8 text-center space-y-3">
                <Search className="h-8 w-8 text-gray-400 mx-auto" />
                <h3 className="text-base font-bold text-gray-900">
                  Can&apos;t find your exact plot or home?
                </h3>
                <p className="text-xs text-gray-500 max-w-md mx-auto">
                  Request custom land or property sourcing in Morigaon, Jagiroad, Nagaon, or Guwahati and our team will match verified options.
                </p>
                <button
                  type="button"
                  onClick={() =>
                    setEnquiryModal({
                      open: true,
                      leadType: heroTab === 'rent' ? 'rent_property' : 'buy_property',
                      title: 'Request Custom Property Sourcing',
                      serviceOrTrade: 'Custom Property Sourcing',
                      locality: locationFilter !== 'All' ? locationFilter : undefined,
                    })
                  }
                  className="px-4 py-2 bg-primary-950 text-white rounded-lg text-xs font-semibold hover:bg-primary-900"
                >
                  Request Custom Sourcing
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                {filteredProperties.map((p) => (
                  <div
                    key={p.id}
                    className="bg-white rounded-2xl border border-gray-200 overflow-hidden shadow-2xs flex flex-col justify-between"
                  >
                    <div className="p-5 space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-mono font-bold bg-gray-100 text-gray-700 px-2 py-0.5 rounded">
                          {p.listing_code}
                        </span>
                        <div className="flex items-center gap-1.5">
                          {p.distanceKm !== null && (
                            <span className="text-[11px] font-semibold bg-sky-50 text-sky-800 px-2 py-0.5 rounded-full">
                              {p.distanceKm} km away
                            </span>
                          )}
                          {p.is_verified && (
                            <span className="inline-flex items-center gap-1 text-[11px] font-semibold bg-emerald-50 text-emerald-800 px-2 py-0.5 rounded-full">
                              <ShieldCheck className="h-3 w-3" />
                              Verified
                            </span>
                          )}
                        </div>
                      </div>

                      <div>
                        <h3 className="text-base font-bold text-gray-900">{p.title}</h3>
                        <p className="text-xs text-gray-500 flex items-center gap-1 mt-0.5">
                          <MapPin className="h-3.5 w-3.5 text-primary-700" />
                          {p.locality}, {p.district}
                        </p>
                      </div>

                      <div className="bg-gray-50 rounded-xl p-3 border border-gray-100 space-y-1 text-xs">
                        <div className="flex justify-between">
                          <span className="text-gray-500">Price</span>
                          <span className="font-mono font-bold text-primary-950 text-sm">
                            ₹{Number(p.price_inr).toLocaleString('en-IN')}{' '}
                            <span className="text-[11px] font-normal text-gray-500">
                              / {p.price_unit.replace('_', ' ')}
                            </span>
                          </span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-gray-500">Area</span>
                          <span className="font-semibold text-gray-800">
                            {Number(p.area_sqft).toLocaleString('en-IN')} sq.ft ({formatAssamArea(p.area_sqft)})
                          </span>
                        </div>
                        {(p.frontage_ft || p.road_width_ft) && (
                          <div className="flex justify-between text-[11px] text-gray-500">
                            <span>Dimensions</span>
                            <span>
                              {p.frontage_ft ? `Frontage ${p.frontage_ft} ft` : ''}{' '}
                              {p.road_width_ft ? `· Road ${p.road_width_ft} ft` : ''}
                            </span>
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="px-5 pb-5">
                      <button
                        type="button"
                        onClick={() =>
                          setEnquiryModal({
                            open: true,
                            leadType: p.transaction_type === 'rent' ? 'rent_property' : 'buy_property',
                            title: `Enquire: ${p.title}`,
                            serviceOrTrade: `${p.transaction_type.toUpperCase()} ${p.property_type} (${p.listing_code})`,
                            propertyId: p.id,
                            district: p.district,
                            locality: p.locality,
                          })
                        }
                        className="w-full py-2.5 bg-primary-950 hover:bg-primary-900 text-white rounded-xl text-xs font-bold transition-colors"
                      >
                        Book Site Visit / Enquire
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        )}

        {/* SELL / RENT OUT FORM */}
        {heroTab === 'sell' && (
          <section className="max-w-2xl mx-auto bg-white rounded-2xl border border-gray-200 p-6 space-y-4">
            <div className="flex items-center gap-2">
              <Home className="h-5 w-5 text-primary-700" />
              <h2 className="text-lg font-bold text-gray-900">Sell or Rent Out Your Property</h2>
            </div>
            <p className="text-xs text-gray-500">
              Submit your plot, house, or commercial space. Our team verifies documents and connects genuine buyers/tenants without exposing your personal phone publicly.
            </p>
            {sellDone && (
              <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-lg text-xs font-semibold">
                {sellDone}
              </div>
            )}
            <form onSubmit={handleSellSubmit} className="space-y-3 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input type="text" required value={sellName} onChange={(e) => setSellName(e.target.value)} placeholder="Owner Full Name *" className="px-3 py-2.5 border border-gray-300 rounded-lg" />
                <input type="tel" required value={sellPhone} onChange={(e) => setSellPhone(e.target.value)} placeholder="10-Digit Mobile Number *" className="px-3 py-2.5 border border-gray-300 rounded-lg" />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <input type="text" required value={sellDistrict} onChange={(e) => setSellDistrict(e.target.value)} placeholder="District *" className="px-3 py-2.5 border border-gray-300 rounded-lg" />
                <input type="text" required value={sellLocality} onChange={(e) => setSellLocality(e.target.value)} placeholder="Locality / Town *" className="px-3 py-2.5 border border-gray-300 rounded-lg" />
                <select value={sellType} onChange={(e) => setSellType(e.target.value as PropertyType)} className="px-3 py-2.5 border border-gray-300 rounded-lg capitalize">
                  {PROPERTY_TYPES.map((pt) => <option key={pt} value={pt}>{pt}</option>)}
                </select>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input type="text" value={sellArea} onChange={(e) => setSellArea(e.target.value)} placeholder="Area (e.g. 2 Katha or 2400 sq.ft)" className="px-3 py-2.5 border border-gray-300 rounded-lg" />
                <input type="number" min="0" value={sellPrice} onChange={(e) => setSellPrice(e.target.value)} placeholder="Expected Price / Rent (₹)" className="px-3 py-2.5 border border-gray-300 rounded-lg font-mono" />
              </div>
              <textarea rows={3} value={sellNotes} onChange={(e) => setSellNotes(e.target.value)} placeholder="Patta status, road width, or landmarks..." className="w-full px-3 py-2.5 border border-gray-300 rounded-lg" />
              <button type="submit" disabled={sellSaving} className="px-5 py-2.5 bg-primary-950 text-white rounded-lg font-bold hover:bg-primary-900 disabled:opacity-50">
                {sellSaving ? 'Submitting...' : 'Submit Property for Verification'}
              </button>
            </form>
          </section>
        )}

        {/* FIND CONTRACTOR / BUILD */}
        {heroTab === 'contractor' && (
          <section className="space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-bold text-gray-900 flex items-center gap-2">
                  <HardHat className="h-5 w-5 text-amber-600" />
                  Verified Contractors &amp; Construction Teams ({contractors.length})
                </h2>
                <p className="text-xs text-gray-500">
                  Vetted masons, turnkey teams, electricians, plumbers, and interior specialists across Assam.
                </p>
              </div>
              <button
                type="button"
                onClick={() =>
                  setEnquiryModal({
                    open: true,
                    leadType: 'find_contractor',
                    title: 'Request Construction Estimate / Hire Team',
                    serviceOrTrade: 'Turnkey House Construction',
                  })
                }
                className="px-4 py-2.5 bg-primary-950 text-white rounded-lg text-xs font-bold hover:bg-primary-900"
              >
                Request Estimate / Hire Team
              </button>
            </div>

            {contractors.length === 0 ? (
              <div className="bg-white rounded-xl border border-gray-200 p-8 text-center text-xs text-gray-500">
                Public contractor profiles will appear here once listed by Hassan Construction. You can still click &ldquo;Request Estimate / Hire Team&rdquo; above.
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {contractors.map((c) => (
                  <div key={c.id} className="bg-white rounded-xl border border-gray-200 p-5 space-y-3">
                    <div className="flex items-start justify-between">
                      <div>
                        <h3 className="text-sm font-bold text-gray-900">{c.full_name}</h3>
                        <p className="text-xs font-medium text-primary-700">{c.skill_category}</p>
                      </div>
                      <span className="inline-flex items-center gap-1 text-xs font-bold bg-amber-50 text-amber-800 px-2 py-0.5 rounded-full">
                        <Star className="h-3 w-3 fill-amber-500 text-amber-500" />
                        {Number(c.rating).toFixed(1)}
                      </span>
                    </div>
                    <div className="text-xs text-gray-500 space-y-1">
                      <p>Experience: {c.experience_years} years · {c.availability}</p>
                      {c.service_areas.length > 0 && (
                        <p className="truncate">Areas: {c.service_areas.join(', ')}</p>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        setEnquiryModal({
                          open: true,
                          leadType: 'find_contractor',
                          title: `Hire / Request Quote: ${c.skill_category}`,
                          serviceOrTrade: c.skill_category,
                        })
                      }
                      className="w-full py-2 bg-gray-100 hover:bg-primary-950 hover:text-white text-gray-800 rounded-lg text-xs font-semibold transition-colors"
                    >
                      Request Estimate
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>
        )}
      </main>

      {/* Public Enquiry Modal */}
      {enquiryModal?.open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50">
          <div className="bg-white rounded-2xl shadow-xl max-w-md w-full p-6 space-y-4">
            <div className="flex items-center justify-between border-b pb-3">
              <h3 className="text-base font-bold text-gray-900">{enquiryModal.title}</h3>
              <button type="button" onClick={() => setEnquiryModal(null)}>
                <X className="h-5 w-5 text-gray-400" />
              </button>
            </div>
            <form onSubmit={handleEnquirySubmit} className="space-y-3 text-xs">
              <input type="text" required value={eqName} onChange={(e) => setEqName(e.target.value)} placeholder="Your Full Name *" className="w-full px-3 py-2.5 border border-gray-300 rounded-lg" />
              <input type="tel" required value={eqPhone} onChange={(e) => setEqPhone(e.target.value)} placeholder="10-Digit Mobile Number *" className="w-full px-3 py-2.5 border border-gray-300 rounded-lg" />
              <input type="email" value={eqEmail} onChange={(e) => setEqEmail(e.target.value)} placeholder="Email (Optional)" className="w-full px-3 py-2.5 border border-gray-300 rounded-lg" />
              <input type="number" min="0" value={eqBudget} onChange={(e) => setEqBudget(e.target.value)} placeholder="Estimated Budget (₹ Optional)" className="w-full px-3 py-2.5 border border-gray-300 rounded-lg font-mono" />
              <textarea rows={2} value={eqMessage} onChange={(e) => setEqMessage(e.target.value)} placeholder="Preferred visit date or project details..." className="w-full px-3 py-2.5 border border-gray-300 rounded-lg" />
              <div className="flex justify-end gap-2 pt-2 border-t">
                <button type="button" onClick={() => setEnquiryModal(null)} className="px-4 py-2 border border-gray-300 rounded-lg">Cancel</button>
                <button type="submit" disabled={eqSaving} className="px-4 py-2 bg-primary-950 text-white rounded-lg font-bold disabled:opacity-50">
                  {eqSaving ? 'Sending...' : 'Submit Enquiry'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
