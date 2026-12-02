import { useState, useRef, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { Bell, CheckCheck, RefreshCw, AlertTriangle, Info } from 'lucide-react'
import { useNotifications } from '../hooks/useNotifications'
import { useAuth } from '../context/useAuth'

interface NotificationBellProps {
  compact?: boolean
}

export function NotificationBell({ compact = false }: NotificationBellProps) {
  const { isActiveStaff } = useAuth()
  const navigate = useNavigate()
  const { notifications, unreadCount, loading, reload, markRead, markAllRead } =
    useNotifications(isActiveStaff)
  const [open, setOpen] = useState(false)
  const panelRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    function handleOutsideClick(e: MouseEvent) {
      if (panelRef.current && !panelRef.current.contains(e.target as Node)) {
        setOpen(false)
      }
    }
    if (open) document.addEventListener('mousedown', handleOutsideClick)
    return () => document.removeEventListener('mousedown', handleOutsideClick)
  }, [open])

  if (!isActiveStaff) return null

  return (
    <div className="relative" ref={panelRef}>
      <button
        type="button"
        onClick={() => setOpen((p) => !p)}
        className={
          compact
            ? 'relative p-2 rounded-md text-white hover:bg-white/10 transition-colors'
            : 'relative w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs font-medium bg-white/10 text-primary-100 hover:bg-white/15 transition-colors'
        }
        aria-label="Open notifications"
      >
        <span className="inline-flex items-center gap-2">
          <Bell className="h-4 w-4 shrink-0" />
          {!compact && <span>Alerts & Notifications</span>}
        </span>
        {unreadCount > 0 && (
          <span
            className={
              compact
                ? 'absolute -top-0.5 -right-0.5 h-4 min-w-[16px] px-1 rounded-full bg-rose-500 text-white text-[10px] font-bold flex items-center justify-center'
                : 'px-1.5 py-0.5 rounded-full bg-rose-500 text-white text-[10px] font-bold'
            }
          >
            {unreadCount > 99 ? '99+' : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div
          className={`fixed sm:absolute z-50 w-80 sm:w-96 bg-white text-gray-800 rounded-xl shadow-2xl border border-gray-200 overflow-hidden ${
            compact ? 'right-3 top-14' : 'left-4 bottom-16'
          }`}
        >
          <div className="flex items-center justify-between px-4 py-3 bg-gray-50 border-b border-gray-200">
            <div>
              <h4 className="text-xs font-bold uppercase tracking-wider text-gray-900">
                Hassan OS Alerts
              </h4>
              <p className="text-[11px] text-gray-500">{unreadCount} unread</p>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => reload()}
                disabled={loading}
                className="p-1.5 rounded-lg text-gray-500 hover:bg-gray-200"
                title="Refresh notifications"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
              </button>
              {unreadCount > 0 && (
                <button
                  type="button"
                  onClick={() => markAllRead()}
                  className="px-2 py-1 rounded text-[11px] font-semibold text-primary-700 hover:bg-primary-50 inline-flex items-center gap-1"
                >
                  <CheckCheck className="h-3.5 w-3.5" />
                  Mark all read
                </button>
              )}
            </div>
          </div>

          <div className="max-h-80 overflow-y-auto divide-y divide-gray-100">
            {notifications.length === 0 ? (
              <div className="py-10 px-4 text-center text-xs text-gray-400">
                All caught up! No overdue tasks, low-stock alerts, or pending follow-ups.
              </div>
            ) : (
              notifications.map((n) => (
                <button
                  key={n.id}
                  type="button"
                  onClick={async () => {
                    if (!n.is_read) await markRead(n.id)
                    setOpen(false)
                    if (n.link_path) navigate(n.link_path)
                  }}
                  className={`w-full text-left px-4 py-3 hover:bg-gray-50 transition-colors flex items-start gap-2.5 ${
                    n.is_read ? 'opacity-65' : 'bg-blue-50/30'
                  }`}
                >
                  <div className="mt-0.5 shrink-0">
                    {n.severity === 'critical' || n.severity === 'warning' ? (
                      <AlertTriangle
                        className={`h-4 w-4 ${
                          n.severity === 'critical' ? 'text-rose-600' : 'text-amber-600'
                        }`}
                      />
                    ) : (
                      <Info className="h-4 w-4 text-blue-600" />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-gray-900 truncate">{n.title}</span>
                      {!n.is_read && <span className="h-2 w-2 rounded-full bg-blue-600 shrink-0" />}
                    </div>
                    <p className="text-[11px] text-gray-600 mt-0.5 line-clamp-2">{n.message}</p>
                    <p className="text-[10px] text-gray-400 mt-1">
                      {new Date(n.created_at).toLocaleString('en-IN', {
                        day: '2-digit',
                        month: 'short',
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </p>
                  </div>
                </button>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  )
}
