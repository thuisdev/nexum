import { getApiErrorMessage } from '@/lib/getApiErrorMessage'
import {
  countUnreadNotifications,
  deleteNotification,
  listNotifications,
  markNotificationRead,
  NOTIFICATIONS_CHANGED_EVENT,
} from '@/lib/notifications.api'
import { formatRelativeTime } from '@/lib/projectDisplay'
import { ROUTES } from '@/router/routes'
import axios from 'axios'
import { useCallback, useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import type { Notification } from '@/types/notification'

/** Matches the API page size. A full page can hide older unread items. */
export const NOTIFICATION_PAGE_SIZE = 50

export function unreadCountAfterList(
  current: number,
  notifications: { readAt: string | null }[],
  pageSize = NOTIFICATION_PAGE_SIZE,
) {
  const unreadInList = notifications.reduce(
    (count, item) => count + (item.readAt ? 0 : 1),
    0,
  )

  if (notifications.length < pageSize) return unreadInList
  return Math.max(current, unreadInList)
}

export function useNotifications(enabled = true) {
  const navigate = useNavigate()
  const [notifications, setNotifications] = useState<Notification[]>([])
  const [unreadCount, setUnreadCount] = useState(0)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const fetchGen = useRef(0)
  const countGen = useRef(0)

  if (!enabled && notifications.length > 0) {
    setNotifications([])
  }
  if (!enabled && unreadCount !== 0) {
    setUnreadCount(0)
  }
  if (!enabled && loading) {
    setLoading(false)
  }
  if (!enabled && error) {
    setError(null)
  }

  const refreshUnreadCount = useCallback(() => {
    const gen = ++countGen.current
    void countUnreadNotifications()
      .then((count) => {
        if (gen !== countGen.current) return
        setUnreadCount(count)
      })
      .catch(() => {
        // Keep the last unread count. A failed request is not "all caught up".
      })
  }, [])

  const load = useCallback(async (gen: number) => {
    const countSnapshot = countGen.current
    try {
      const data = await listNotifications()
      if (gen !== fetchGen.current) return
      setNotifications(data)
      setUnreadCount((current) =>
        countSnapshot === countGen.current
          ? unreadCountAfterList(current, data)
          : current,
      )
      setError(null)
    } catch (err) {
      if (gen !== fetchGen.current) return
      if (axios.isAxiosError(err) && err.response?.status === 401) return
      setError(getApiErrorMessage(err, 'Could not load notifications'))
    } finally {
      if (gen === fetchGen.current) setLoading(false)
    }
  }, [])

  const refresh = useCallback(async () => {
    if (!enabled) return
    const gen = ++fetchGen.current
    setLoading(true)
    await load(gen)
  }, [enabled, load])

  useEffect(() => {
    if (!enabled) {
      fetchGen.current += 1
      return
    }

    refreshUnreadCount()

    const onChanged = () => refreshUnreadCount()
    window.addEventListener(NOTIFICATIONS_CHANGED_EVENT, onChanged)

    return () => {
      fetchGen.current += 1
      countGen.current += 1
      window.removeEventListener(NOTIFICATIONS_CHANGED_EVENT, onChanged)
    }
  }, [enabled, refreshUnreadCount])

  const visibleNotifications = enabled ? notifications : []

  const handleNotificationClick = async (notification: Notification) => {
    if (!notification.readAt) {
      try {
        await markNotificationRead(notification.id)
        setNotifications((prev) =>
          prev.map((item) =>
            item.id === notification.id
              ? { ...item, readAt: new Date().toISOString() }
              : item,
          ),
        )
        setUnreadCount((count) => Math.max(0, count - 1))
      } catch {
        // still navigate if possible
      }
    }

    if (notification.projectId) {
      if (notification.type === 'APPLICATION_RECEIVED') {
        navigate(`${ROUTES.project(notification.projectId)}?applications=1`)
        return
      }

      navigate(ROUTES.project(notification.projectId))
    }
  }

  const handleDelete = async (notificationId: string) => {
    const target = notifications.find((item) => item.id === notificationId)
    try {
      await deleteNotification(notificationId)
      setNotifications((prev) => prev.filter((item) => item.id !== notificationId))
      if (target && !target.readAt) {
        setUnreadCount((count) => Math.max(0, count - 1))
      }
    } catch {
      // ignore
    }
  }

  const items = visibleNotifications.map((notification) => ({
    id: notification.id,
    message: notification.message,
    time: formatRelativeTime(notification.createdAt),
    unread: !notification.readAt,
    onClick: () => void handleNotificationClick(notification),
    onDelete: () => void handleDelete(notification.id),
  }))

  return { items, unreadCount, loading, error, refresh }
}
