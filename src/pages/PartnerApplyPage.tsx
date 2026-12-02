import { useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { ArrowLeft, Award, Building2, CheckCircle2, FileUp, ShieldCheck } from 'lucide-react'
import { ASSAM_MARKETPLACE_LOCATIONS } from '../types/property'
import { submitPartnerApplication, uploadReraDocument } from '../services/partnerService'
import { useAuth } from '../context/useAuth'

const DISTRICT_OPTIONS = Array.from(
  new Set(ASSAM_MARKETPLACE_LOCATIONS.map((l) => l.district)),
)

export function PartnerApplyPage() {
  const { user } = useAuth()
  const [fullName, setFullName] = useState('')
  const [phone, setPhone] = useState('')
  const [email, setEmail] = useState(user?.email ?? '')
  const [selectedDistricts, setSelectedDistricts] = useState<string[]>(['Morigaon'])
  const [experienceYears, setExperienceYears] = useState('2')
  const [reraNumber, setReraNumber] = useState('')
  const [reraValidUntil, setReraValidUntil] = useState('')
  const [reraFile, setReraFile] = useState<File | null>(null)
  const [bankUpi, setBankUpi] = useState('')

  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [submittedCode, setSubmittedCode] = useState<string | null>(null)

  const toggleDistrict = (d: string) => {
    setSelectedDistricts((prev) =>
      prev.includes(d) ? prev.filter((item) => item !== d) : [...prev, d],
    )
  }

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setError(null)

    if (fullName.trim().length < 2) {
      setError('Please enter your full name.')
      return
    }
    if (phone.replace(/\D/g, '').length < 10) {
      setError('Please enter a valid 10-digit phone number.')
      return
    }
    if (!email.includes('@')) {
      setError('Please enter a valid email address.')
      return
    }
    if (selectedDistricts.length === 0) {
      setError('Select at least one service district.')
      return
    }

    setSubmitting(true)
    let reraDocUrl: string | undefined

    if (reraFile) {
      const uploadRes = await uploadReraDocument(reraFile, email)
      if (uploadRes.error) {
        setError(`RERA document upload failed: ${uploadRes.error}`)
        setSubmitting(false)
        return
      }
      reraDocUrl = uploadRes.url ?? undefined
    }

    const res = await submitPartnerApplication({
      full_name: fullName,
      phone,
      email,
      service_districts: selectedDistricts,
      experience_years: Number(experienceYears) || 0,
      rera_number: reraNumber,
      rera_valid_until: reraValidUntil,
      rera_doc_url: reraDocUrl,
      bank_upi_details: bankUpi,
      profile_id: user?.id ?? null,
    })

    setSubmitting(false)
    if (res.error || !res.data) {
      setError(res.error || 'Could not submit application. Please try again.')
      return
    }

    setSubmittedCode(res.data.agent_code)
  }

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="bg-primary-950 text-white border-b border-primary-900">
        <div className="max-w-4xl mx-auto px-4 py-4 flex items-center justify-between">
          <Link to="/" className="inline-flex items-center gap-2 text-sm text-primary-100 hover:text-white">
            <ArrowLeft className="h-4 w-4" />
            Back to Marketplace
          </Link>
          <div className="flex items-center gap-2 text-sm font-semibold">
            <Building2 className="h-4 w-4 text-amber-400" />
            Hassan Real Estate Partner Network
          </div>
        </div>
      </header>

      <main className="max-w-3xl mx-auto px-4 py-10">
        {submittedCode ? (
          <div className="bg-white rounded-2xl border border-emerald-200 p-8 text-center shadow-sm space-y-4">
            <div className="mx-auto h-14 w-14 rounded-2xl bg-emerald-100 text-emerald-700 flex items-center justify-center">
              <CheckCircle2 className="h-8 w-8" />
            </div>
            <h1 className="text-2xl font-bold text-gray-900">
              Application Submitted for CEO/MD Approval
            </h1>
            <p className="text-sm text-gray-600 max-w-lg mx-auto">
              Your partner profile has been registered with status{' '}
              <span className="font-semibold text-amber-700">Pending Approval</span>. Once
              Er. Kamrul Hassan (CEO/MD) approves your account, you can access the Partner
              Dashboard, earn verification points, and share referral links.
            </p>
            <div className="inline-block bg-slate-100 border border-slate-200 rounded-xl px-5 py-3">
              <div className="text-xs text-gray-500 uppercase tracking-wider">Assigned Agent Code</div>
              <div className="text-lg font-mono font-bold text-primary-950">{submittedCode}</div>
            </div>
            <div className="pt-4 flex flex-wrap justify-center gap-3">
              <Link
                to="/partner/dashboard"
                className="px-5 py-2.5 rounded-xl bg-primary-950 text-white text-sm font-semibold hover:bg-primary-900"
              >
                Go to Partner Dashboard
              </Link>
              <Link
                to="/"
                className="px-5 py-2.5 rounded-xl border border-gray-300 text-gray-700 text-sm font-semibold hover:bg-gray-50"
              >
                Return to Marketplace
              </Link>
            </div>
          </div>
        ) : (
          <div className="bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden">
            <div className="bg-gradient-to-r from-primary-950 to-primary-900 text-white p-6 sm:p-8">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 text-xs font-medium text-amber-300 mb-3">
                <Award className="h-3.5 w-3.5" />
                Verified Agent & Channel Partner Program
              </div>
              <h1 className="text-2xl font-bold">Apply as a Hassan Real Estate Partner</h1>
              <p className="text-sm text-primary-100 mt-1">
                Earn points for adding & ground-verifying properties, get RERA Verified badging, and
                track post-sale referral commissions.
              </p>
            </div>

            <form onSubmit={handleSubmit} className="p-6 sm:p-8 space-y-6">
              {error && (
                <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-sm text-red-700">
                  {error}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">
                    Full Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="e.g. Abdul Karim"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-gray-300 text-sm focus:ring-2 focus:ring-primary-950/20 focus:border-primary-950 outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">
                    Phone / WhatsApp *
                  </label>
                  <input
                    type="tel"
                    required
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+91 98765 43210"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-gray-300 text-sm focus:ring-2 focus:ring-primary-950/20 focus:border-primary-950 outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">
                    Email Address *
                  </label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="partner@example.com"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-gray-300 text-sm focus:ring-2 focus:ring-primary-950/20 focus:border-primary-950 outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">
                    Real Estate Experience (Years)
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={50}
                    value={experienceYears}
                    onChange={(e) => setExperienceYears(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-gray-300 text-sm focus:ring-2 focus:ring-primary-950/20 focus:border-primary-950 outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-2">
                  Service Districts *
                </label>
                <div className="flex flex-wrap gap-2">
                  {DISTRICT_OPTIONS.map((district) => {
                    const active = selectedDistricts.includes(district)
                    return (
                      <button
                        key={district}
                        type="button"
                        onClick={() => toggleDistrict(district)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition ${
                          active
                            ? 'bg-primary-950 text-white border-primary-950'
                            : 'bg-white text-gray-700 border-gray-300 hover:bg-gray-50'
                        }`}
                      >
                        {district}
                      </button>
                    )
                  })}
                </div>
              </div>

              <div className="p-4 rounded-xl bg-amber-50/70 border border-amber-200 space-y-4">
                <div className="flex items-center gap-2 text-sm font-semibold text-amber-950">
                  <ShieldCheck className="h-4 w-4 text-amber-700" />
                  RERA Credentials (Optional — Required for RERA Verified Badge)
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-gray-700 mb-1">
                      RERA Registration Number
                    </label>
                    <input
                      type="text"
                      value={reraNumber}
                      onChange={(e) => setReraNumber(e.target.value)}
                      placeholder="e.g. RERAA-ASSAM-2026-001"
                      className="w-full px-3.5 py-2 rounded-xl border border-gray-300 bg-white text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-gray-700 mb-1">
                      RERA Valid Until
                    </label>
                    <input
                      type="date"
                      value={reraValidUntil}
                      onChange={(e) => setReraValidUntil(e.target.value)}
                      className="w-full px-3.5 py-2 rounded-xl border border-gray-300 bg-white text-sm"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">
                    Upload RERA Certificate (PDF / Image)
                  </label>
                  <label className="flex items-center gap-2 px-4 py-2.5 rounded-xl border border-dashed border-amber-400 bg-white cursor-pointer hover:bg-amber-50/50 text-xs font-medium text-gray-700">
                    <FileUp className="h-4 w-4 text-amber-700" />
                    <span>{reraFile ? reraFile.name : 'Choose RERA certificate file...'}</span>
                    <input
                      type="file"
                      accept=".pdf,image/*"
                      className="hidden"
                      onChange={(e) => setReraFile(e.target.files?.[0] ?? null)}
                    />
                  </label>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">
                  Bank / UPI Details for Commission Payouts
                </label>
                <input
                  type="text"
                  value={bankUpi}
                  onChange={(e) => setBankUpi(e.target.value)}
                  placeholder="UPI ID (e.g. name@upi) or Bank Account + IFSC"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-gray-300 text-sm"
                />
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full py-3 px-6 rounded-xl bg-primary-950 text-white font-semibold text-sm hover:bg-primary-900 disabled:opacity-60 transition"
              >
                {submitting ? 'Submitting Application...' : 'Submit Partner Application'}
              </button>
            </form>
          </div>
        )}
      </main>
    </div>
  )
}
