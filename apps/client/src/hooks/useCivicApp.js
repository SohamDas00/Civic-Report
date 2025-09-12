import { useEffect, useState } from 'react'

export function useCivicApp() {
  const apiBase = import.meta.env.VITE_API_BASE || 'http://localhost:4000'

  const [userId, setUserId] = useState('demo-user')
  const [stats, setStats] = useState(null)
  const [toast, setToast] = useState(null)

  async function fetchStats() {
    if (!userId) return
    try {
      const res = await fetch(`${apiBase}/api/users/${encodeURIComponent(userId)}/stats`)
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      const data = await res.json()
      setStats(data)
    } catch (e) {
      console.error("Failed to fetch stats:", e)
      setToast("Error loading stats")
    }
  }

  useEffect(() => {
    fetchStats()
  }, [userId])

  return { apiBase, userId, setUserId, stats, setStats, toast, setToast, fetchStats }
}
