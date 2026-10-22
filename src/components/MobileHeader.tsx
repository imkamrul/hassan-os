import { Menu, Building2 } from 'lucide-react'

interface MobileHeaderProps {
  onMenuClick: () => void
}

export function MobileHeader({ onMenuClick }: MobileHeaderProps) {
  return (
    <header className="lg:hidden flex items-center justify-between h-14 px-4 bg-primary-950 text-white sticky top-0 z-20">
      <button
        onClick={onMenuClick}
        className="p-2 -ml-2 rounded-md hover:bg-white/10 transition-colors"
        aria-label="Open menu"
      >
        <Menu className="h-5 w-5" />
      </button>
      <div className="flex items-center gap-2">
        <Building2 className="h-5 w-5 text-primary-300" />
        <span className="font-semibold text-sm">Hassan CRM</span>
      </div>
      <div className="w-9" /> {/* Spacer for centering */}
    </header>
  )
}
