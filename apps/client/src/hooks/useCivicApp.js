import { useEffect, useState, useCallback } from 'react'

export function useCivicApp() {
  const apiBase = import.meta.env.VITE_API_BASE || 'http://localhost:4000'

  const [userId, setUserId] = useState('demo-user')
  const [stats, setStats] = useState(null)
  const [toast, setToast] = useState(null)

  // useCallback so fetchStats is stable in deps
  const fetchStats = useCallback(async (signal) => {
    if (!userId) return
    try {
      const res = await fetch(
        `${apiBase}/api/users/${encodeURIComponent(userId)}/stats`,
        { signal }
      )
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      const data = await res.json()
      setStats(data)
    } catch (e) {
      if (e.name !== 'AbortError') {
        console.error("Failed to fetch stats:", e)
        setToast("Error loading stats")
      }
    }
  }, [userId, apiBase])

  useEffect(() => {
    const controller = new AbortController()
    fetchStats(controller.signal)
    return () => controller.abort()
  }, [fetchStats])

  return { apiBase, userId, setUserId, stats, setStats, toast, setToast, fetchStats }
}
