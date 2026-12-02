import { useState, useEffect, useCallback } from 'react'
import {
  fetchNotifications,
  markAllNotificationsRead,
  markNotificationRead,
  syncDueNotifications,
} from '../services/orgService'
import type { NotificationItem } from '../types/org'

export function useNotifications(enabled = true) {
  const [items, setItems] = useState<NotificationItem[]>([])
  const [loading, setLoading] = useState(enabled)

  const reload = useCallback(async () => {
    if (!enabled) return
    setLoading(true)
    await syncDueNotifications()
    const res = await fetchNotifications()
    if (res.data) setItems(res.data)
    setLoading(false)
  }, [enabled])

  useEffect(() => {
    if (!enabled) return
    let cancelled = false
    syncDueNotifications()
      .then(() => fetchNotifications())
      .then((res) => {
        if (cancelled) return
        if (res.data) setItems(res.data)
        setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [enabled])

  const unreadCount = items.filter((n) => !n.is_read).length

  const markRead = useCallback(async (id: string) => {
    setItems((prev) =>
      prev.map((n) => (n.id === id ? { ...n, is_read: true } : n))
    )
    await markNotificationRead(id)
  }, [])

  const markAllRead = useCallback(async () => {
    const unreadIds = items.filter((n) => !n.is_read).map((n) => n.id)
    if (unreadIds.length === 0) return
    setItems((prev) => prev.map((n) => ({ ...n, is_read: true })))
    await markAllNotificationsRead(unreadIds)
  }, [items])

  return {
    notifications: items,
    unreadCount,
    loading: enabled ? loading : false,
    reload,
    markRead,
    markAllRead,
  }
}
