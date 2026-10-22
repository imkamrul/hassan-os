import { Settings } from 'lucide-react'
import { PageHeader } from '../components/PageHeader'

export function SettingsPage() {
  return (
    <>
      <PageHeader
        title="Settings"
        description="Configure your CRM preferences, profile, and integrations."
      />

      <div className="space-y-6">
        {/* Profile section */}
        <div className="bg-white rounded-xl border border-gray-200 p-6">
          <h2 className="text-base font-semibold text-gray-900 mb-4 flex items-center gap-2">
            <Settings className="h-5 w-5 text-gray-400" />
            General Settings
          </h2>
          <div className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Business Name</label>
                <input
                  type="text"
                  defaultValue="Hassan Construction"
                  disabled
                  className="w-full px-3 py-2 border border-gray-200 rounded-lg bg-gray-50 text-gray-500 text-sm"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Location</label>
                <input
                  type="text"
                  defaultValue="Assam, India"
                  disabled
                  className="w-full px-3 py-2 border border-gray-200 rounded-lg bg-gray-50 text-gray-500 text-sm"
                />
              </div>
            </div>
            <p className="text-xs text-gray-400">
              Settings will be editable once the backend is connected.
            </p>
          </div>
        </div>

        {/* Future sections hint */}
        <div className="bg-white rounded-xl border border-gray-200 p-6">
          <h2 className="text-base font-semibold text-gray-900 mb-2">Coming Soon</h2>
          <ul className="text-sm text-gray-500 space-y-1.5 list-disc list-inside">
            <li>User account management & employee access</li>
            <li>Notification preferences</li>
            <li>Data export & backup</li>
            <li>Supabase database connection</li>
            <li>Theme customization</li>
          </ul>
        </div>
      </div>
    </>
  )
}
