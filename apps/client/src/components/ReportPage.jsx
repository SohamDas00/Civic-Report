import { useEffect, useRef, useState } from 'react'
import { useTheme } from '../contexts/ThemeContext'

function ReportPage({ apiBase, userId, stats, setStats, setToast }) {
  const { isDark } = useTheme()
  const [form, setForm] = useState({
    title: '',
    description: '',
    photoUrl: '',
    latitude: '',
    longitude: '',
    category: 'other',
    severity: 'Low'
  })
  const [aiLoading, setAiLoading] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const fileInputRef = useRef(null)

  function handleChange(e) {
    const { name, value } = e.target
    setForm(prev => ({ ...prev, [name]: value }))
  }

  async function fetchStats() {
    if (!userId) return
    try {
      const res = await fetch(`${apiBase}/api/users/${encodeURIComponent(userId)}/stats`)
      const data = await res.json()
      setStats(data)
    } catch (e) {
      // ignore
    }
  }

  useEffect(() => {
    fetchStats()
  }, [userId])

  useEffect(() => {
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          const { latitude, longitude } = pos.coords
          setForm(prev => ({ ...prev, latitude: String(latitude), longitude: String(longitude) }))
        },
        () => {},
        { enableHighAccuracy: true, maximumAge: 30000, timeout: 10000 }
      )
    }
  }, [])

  function onFileChange(e) {
    const file = e.target.files?.[0]
    if (!file) return
    const reader = new FileReader()
    reader.onload = () => {
      setForm(prev => ({ ...prev, photoUrl: String(reader.result || '') }))
      setToast({ type: 'info', message: 'Photo attached' })
      setTimeout(() => setToast(null), 1500)
      if (fileInputRef.current) {
        fileInputRef.current.value = ''
      }
    }
    reader.readAsDataURL(file)
  }

  function requestLocation() {
    if (!navigator.geolocation) {
      setToast({ type: 'error', message: 'Geolocation not supported' })
      setTimeout(() => setToast(null), 2000)
      return
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const { latitude, longitude } = pos.coords
        setForm(prev => ({ ...prev, latitude: String(latitude), longitude: String(longitude) }))
        setToast({ type: 'success', message: 'Location set' })
        setTimeout(() => setToast(null), 1500)
      },
      (err) => {
        setToast({ type: 'error', message: err.message || 'Location failed' })
        setTimeout(() => setToast(null), 2000)
      },
      { enableHighAccuracy: true, maximumAge: 30000, timeout: 10000 }
    )
  }

  async function handleCategorize() {
    try {
      setAiLoading(true)
      const res = await fetch(`${apiBase}/api/categorize`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title: form.title, description: form.description })
      })
      const data = await res.json()
      setForm(prev => ({ ...prev, category: data.category || 'other' }))
      setToast({ type: 'success', message: `AI categorized as: ${data.category} (${Math.round((data.confidence || 0) * 100)}% confidence)` })
      setTimeout(() => setToast(null), 3000)
    } catch (e) {
      setToast({ type: 'error', message: 'AI categorization failed' })
      setTimeout(() => setToast(null), 2000)
    } finally {
      setAiLoading(false)
    }
  }

  async function handleSubmit(e) {
    e.preventDefault()
    try {
      setSubmitting(true)
      const payload = {
        ...form,
        userId,
        latitude: Number(form.latitude),
        longitude: Number(form.longitude)
      }
      const res = await fetch(`${apiBase}/api/issues`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      })
      const data = await res.json()
      if (res.ok) {
        await fetchStats()
        setForm({ title: '', description: '', photoUrl: '', latitude: '', longitude: '', category: 'other', severity: 'Low' })
        setToast({ type: data.duplicate ? 'info' : 'success', message: data.duplicate ? `Merged into ${data.mergedInto}` : 'Issue created' })
        setTimeout(() => setToast(null), 2500)
      } else {
        setToast({ type: 'error', message: data.error || 'Failed to submit' })
        setTimeout(() => setToast(null), 2500)
      }
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="max-w-4xl mx-auto px-6 py-8">
      <div className={`backdrop-blur-sm rounded-2xl shadow-xl border p-8 hover:shadow-2xl transition-all duration-300 ${
        isDark 
          ? 'bg-slate-800/80 border-slate-700/20' 
          : 'bg-white/80 border-white/20'
      }`}>
        <div className="flex items-center gap-4 mb-8">
          <div className="w-12 h-12 bg-gradient-to-br from-indigo-500 to-purple-500 rounded-xl flex items-center justify-center">
            <span className="text-white text-xl font-bold">📝</span>
          </div>
          <div>
            <h1 className={`text-3xl font-bold ${isDark ? 'text-slate-100' : 'text-slate-800'}`}>Report a Community Issue</h1>
            <p className={`mt-1 ${isDark ? 'text-slate-300' : 'text-slate-600'}`}>Help improve your community by reporting issues that need attention</p>
          </div>
        </div>
        
        <form onSubmit={handleSubmit} className="space-y-6">
          <div className="grid md:grid-cols-2 gap-6">
            <div className="md:col-span-2">
              <label className={`block text-sm font-semibold mb-2 ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>Issue Title *</label>
              <input 
                className={`w-full px-4 py-3 rounded-xl border backdrop-blur-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition-all duration-200 ${
                  isDark 
                    ? 'border-slate-600 bg-slate-700/80 text-slate-100 placeholder-slate-400' 
                    : 'border-slate-300 bg-white/80 text-slate-900 placeholder-slate-400'
                }`}
                name="title" 
                value={form.title} 
                onChange={handleChange}
                placeholder="Brief description of the issue"
                required
              />
            </div>
            
            <div className="md:col-span-2">
              <label className={`block text-sm font-semibold mb-2 ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>Description</label>
              <textarea 
                className={`w-full px-4 py-3 rounded-xl border backdrop-blur-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition-all duration-200 resize-none ${
                  isDark 
                    ? 'border-slate-600 bg-slate-700/80 text-slate-100 placeholder-slate-400' 
                    : 'border-slate-300 bg-white/80 text-slate-900 placeholder-slate-400'
                }`}
                rows="4" 
                name="description" 
                value={form.description} 
                onChange={handleChange}
                placeholder="Provide more details about the issue, location, and any other relevant information"
              />
            </div>
            
            <div className="md:col-span-2">
              <label className={`block text-sm font-semibold mb-2 ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>Upload Photo</label>
              <div className="relative">
                <input 
                  ref={fileInputRef}
                  className={`w-full px-4 py-3 rounded-xl border backdrop-blur-sm file:mr-4 file:py-2 file:px-4 file:rounded-lg file:border-0 file:text-sm file:font-semibold transition-all duration-200 ${
                    isDark 
                      ? 'border-slate-600 bg-slate-700/80 text-slate-100 file:bg-indigo-600 file:text-white hover:file:bg-indigo-700' 
                      : 'border-slate-300 bg-white/80 text-slate-900 file:bg-indigo-50 file:text-indigo-700 hover:file:bg-indigo-100'
                  }`}
                  type="file" 
                  accept="image/*" 
                  onChange={onFileChange} 
                />
                {form.photoUrl && (
                  <div className={`mt-3 flex items-center gap-2 px-3 py-2 rounded-lg border ${
                    isDark 
                      ? 'bg-emerald-900/50 border-emerald-700' 
                      : 'bg-emerald-50 border-emerald-200'
                  }`}>
                    <div className="w-2 h-2 rounded-full bg-emerald-500"></div>
                    <span className={`text-sm font-medium ${isDark ? 'text-emerald-300' : 'text-emerald-700'}`}>Image attached successfully</span>
                  </div>
                )}
              </div>
            </div>
            
            <div className="md:col-span-2">
              <label className={`block text-sm font-semibold mb-2 ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>Location *</label>
              <div className="flex items-center gap-3">
                <button 
                  type="button" 
                  className={`px-4 py-3 rounded-xl border backdrop-blur-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 transition-all duration-200 font-medium ${
                    isDark 
                      ? 'border-slate-600 bg-slate-700/80 text-slate-100 hover:bg-slate-600' 
                      : 'border-slate-300 bg-white/80 text-slate-700 hover:bg-slate-50'
                  }`}
                  onClick={requestLocation}
                >
                  📍 Use Current Location
                </button>
                {(form.latitude && form.longitude) ? (
                  <div className={`flex items-center gap-2 px-3 py-2 rounded-lg border ${
                    isDark 
                      ? 'bg-indigo-900/50 border-indigo-700' 
                      : 'bg-indigo-50 border-indigo-200'
                  }`}>
                    <div className="w-2 h-2 rounded-full bg-indigo-500"></div>
                    <span className={`text-xs font-mono ${isDark ? 'text-indigo-300' : 'text-indigo-700'}`}>{Number(form.latitude).toFixed(5)}, {Number(form.longitude).toFixed(5)}</span>
                  </div>
                ) : (
                  <span className={`text-xs ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>Location not set</span>
                )}
              </div>
            </div>
            
            <div>
              <label className={`block text-sm font-semibold mb-2 ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>Category</label>
              <select 
                className={`w-full px-4 py-3 rounded-xl border backdrop-blur-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition-all duration-200 ${
                  isDark 
                    ? 'border-slate-600 bg-slate-700/80 text-slate-100' 
                    : 'border-slate-300 bg-white/80 text-slate-900'
                }`}
                name="category" 
                value={form.category} 
                onChange={handleChange}
              >
                <option value="pothole">🕳️ Pothole</option>
                <option value="streetlight_outage">💡 Street Light Outage</option>
                <option value="graffiti">🎨 Graffiti</option>
                <option value="trash">🗑️ Trash</option>
                <option value="vandalism">🔨 Vandalism</option>
                <option value="flooding">🌊 Flooding</option>
                <option value="noise">🔊 Noise</option>
                <option value="parking">🅿️ Parking</option>
                <option value="other">📋 Other</option>
              </select>
            </div>
            
            <div>
              <label className={`block text-sm font-semibold mb-2 ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>Severity</label>
              <select 
                className={`w-full px-4 py-3 rounded-xl border backdrop-blur-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition-all duration-200 ${
                  isDark 
                    ? 'border-slate-600 bg-slate-700/80 text-slate-100' 
                    : 'border-slate-300 bg-white/80 text-slate-900'
                }`}
                name="severity" 
                value={form.severity} 
                onChange={handleChange}
              >
                <option value="Critical">🔴 Critical</option>
                <option value="Medium">🟡 Medium</option>
                <option value="Low">🟢 Low</option>
              </select>
            </div>
          </div>
          
          <div className="flex gap-4 pt-4">
            <button 
              type="button"
              className="px-6 py-3 rounded-xl bg-slate-800 hover:bg-slate-900 text-white disabled:opacity-50 disabled:cursor-not-allowed transition-all duration-200 font-semibold flex items-center justify-center gap-2" 
              onClick={handleCategorize} 
              disabled={aiLoading}
            >
              {aiLoading ? (
                <>
                  <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin"></div>
                  Processing...
                </>
              ) : (
                <>
                  🤖 AI Categorize
                </>
              )}
            </button>
            <button 
              type="submit"
              className="flex-1 px-6 py-3 rounded-xl bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-700 hover:to-purple-700 text-white disabled:opacity-50 disabled:cursor-not-allowed transition-all duration-200 font-semibold flex items-center justify-center gap-2" 
              disabled={submitting}
            >
              {submitting ? (
                <>
                  <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin"></div>
                  Submitting...
                </>
              ) : (
                <>
                  ✨ Submit Issue
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

export default ReportPage
