import { useEffect, useState } from 'react'
import { useTheme } from '../contexts/ThemeContext'

function IssuesPage({ apiBase, userId, setToast }) {
  const { isDark } = useTheme()
  const [issues, setIssues] = useState([])
  const [buckets, setBuckets] = useState([])
  const [loading, setLoading] = useState(true)
  const [filter, setFilter] = useState({
    status: '',
    category: '',
    severity: ''
  })
  const [sortBy, setSortBy] = useState('votes')

  const maxBucketCount = buckets.reduce((m, b) => Math.max(m, b.count || 0), 0)

  async function fetchIssues() {
    try {
      setLoading(true)
      const params = new URLSearchParams()
      if (filter.status) params.append('status', filter.status)
      if (filter.category) params.append('category', filter.category)
      if (filter.severity) params.append('severity', filter.severity)
      params.append('sortBy', sortBy)
      
      const res = await fetch(`${apiBase}/api/issues?${params.toString()}`)
      const data = await res.json()
      setIssues(data.issues || [])
    } catch (e) {
      setToast({ type: 'error', message: 'Failed to load issues' })
      setTimeout(() => setToast(null), 2000)
    } finally {
      setLoading(false)
    }
  }

  async function fetchHeatmap() {
    try {
      const res = await fetch(`${apiBase}/api/heatmap?precision=3`)
      const data = await res.json()
      setBuckets(data.buckets || [])
    } catch (e) {
      // silently ignore for now
    }
  }

  useEffect(() => {
    fetchIssues()
    fetchHeatmap()
  }, [filter, sortBy])

  async function verify(id, exists) {
    const res = await fetch(`${apiBase}/api/issues/${id}/verify`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userId, exists })
    })
    const data = await res.json()
    if (!res.ok) {
      if (res.status === 400 && data.error && data.error.includes('already')) {
        setToast({ type: 'error', message: 'You have already verified this issue!' })
      } else {
        setToast({ type: 'error', message: data.error || 'Verification failed' })
      }
      setTimeout(() => setToast(null), 2500)
    } else {
      setToast({ type: 'success', message: 'Thanks for verifying!' })
      setTimeout(() => setToast(null), 2000)
    }
    await fetchIssues()
  }

  async function resolveIssue(id) {
    const res = await fetch(`${apiBase}/api/issues/${id}/resolve`, { method: 'POST' })
    const data = await res.json()
    if (!res.ok) {
      setToast({ type: 'error', message: data.error || 'Failed to resolve' })
      setTimeout(() => setToast(null), 2500)
    } else {
      setToast({ type: 'success', message: 'Issue resolved' })
      setTimeout(() => setToast(null), 1500)
    }
    await fetchIssues()
  }

  async function voteOnIssue(id, vote) {
    const res = await fetch(`${apiBase}/api/issues/${id}/vote`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userId, vote })
    })
    const data = await res.json()
    if (!res.ok) {
      if (res.status === 400 && data.error && data.error.includes('already')) {
        setToast({ type: 'error', message: 'You have already voted on this issue!' })
      } else {
        setToast({ type: 'error', message: data.error || 'Voting failed' })
      }
      setTimeout(() => setToast(null), 2500)
    } else {
      setToast({ type: 'success', message: vote ? 'Vote added!' : 'Vote removed!' })
      setTimeout(() => setToast(null), 2000)
    }
    await fetchIssues()
  }

  const filteredIssues = issues.filter(i => i.status !== 'resolved')

  return (
    <div className="max-w-7xl mx-auto px-6 py-8">
      {/* Header */}
      <div className="mb-8">
        <div className="flex items-center gap-4 mb-4">
          <div className="w-12 h-12 bg-gradient-to-br from-emerald-500 to-teal-500 rounded-xl flex items-center justify-center">
            <span className="text-white text-xl font-bold">📋</span>
          </div>
          <div>
            <h1 className={`text-3xl font-bold ${isDark ? 'text-slate-100' : 'text-slate-800'}`}>Community Issues</h1>
            <p className={`mt-1 ${isDark ? 'text-slate-300' : 'text-slate-600'}`}>View and vote on issues reported by your community</p>
          </div>
        </div>
        
        {/* Filters */}
        <div className={`backdrop-blur-sm rounded-xl border p-4 ${
          isDark 
            ? 'bg-slate-800/80 border-slate-700/20' 
            : 'bg-white/80 border-white/20'
        }`}>
          <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
            <div>
              <label className={`block text-sm font-semibold mb-2 ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>Status</label>
              <select 
                className={`w-full px-3 py-2 rounded-lg border focus:outline-none focus:ring-2 focus:ring-indigo-500 ${
                  isDark 
                    ? 'border-slate-600 bg-slate-700/80 text-slate-100' 
                    : 'border-slate-300 bg-white/80 text-slate-900'
                }`}
                value={filter.status}
                onChange={(e) => setFilter(prev => ({ ...prev, status: e.target.value }))}
              >
                <option value="">All Status</option>
                <option value="open">Open</option>
                <option value="verified">Verified</option>
                <option value="resolved">Resolved</option>
              </select>
            </div>
            
            <div>
              <label className={`block text-sm font-semibold mb-2 ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>Category</label>
              <select 
                className={`w-full px-3 py-2 rounded-lg border focus:outline-none focus:ring-2 focus:ring-indigo-500 ${
                  isDark 
                    ? 'border-slate-600 bg-slate-700/80 text-slate-100' 
                    : 'border-slate-300 bg-white/80 text-slate-900'
                }`}
                value={filter.category}
                onChange={(e) => setFilter(prev => ({ ...prev, category: e.target.value }))}
              >
                <option value="">All Categories</option>
                <option value="pothole">🕳️ Pothole</option>
                <option value="streetlight_outage">💡 Street Light</option>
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
                className={`w-full px-3 py-2 rounded-lg border focus:outline-none focus:ring-2 focus:ring-indigo-500 ${
                  isDark 
                    ? 'border-slate-600 bg-slate-700/80 text-slate-100' 
                    : 'border-slate-300 bg-white/80 text-slate-900'
                }`}
                value={filter.severity}
                onChange={(e) => setFilter(prev => ({ ...prev, severity: e.target.value }))}
              >
                <option value="">All Severity</option>
                <option value="Critical">🔴 Critical</option>
                <option value="Medium">🟡 Medium</option>
                <option value="Low">🟢 Low</option>
              </select>
            </div>
            
            <div>
              <label className={`block text-sm font-semibold mb-2 ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>Sort By</label>
              <select 
                className={`w-full px-3 py-2 rounded-lg border focus:outline-none focus:ring-2 focus:ring-indigo-500 ${
                  isDark 
                    ? 'border-slate-600 bg-slate-700/80 text-slate-100' 
                    : 'border-slate-300 bg-white/80 text-slate-900'
                }`}
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value)}
              >
                <option value="votes">🔥 Most Voted</option>
                <option value="recent">⏰ Most Recent</option>
                <option value="severity">⚠️ By Severity</option>
              </select>
            </div>
            
            <div className="flex items-end">
              <button 
                className="w-full px-4 py-2 rounded-lg bg-gradient-to-r from-slate-600 to-slate-700 hover:from-slate-700 hover:to-slate-800 text-white font-semibold transition-all duration-200 flex items-center justify-center gap-2"
                onClick={fetchIssues}
              >
                🔄 Refresh
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Issues Grid */}
      <div className="grid lg:grid-cols-3 gap-8">
        {/* Issues List */}
        <div className="lg:col-span-2">
          <div className={`backdrop-blur-sm rounded-2xl shadow-xl border p-6 ${
            isDark 
              ? 'bg-slate-800/80 border-slate-700/20' 
              : 'bg-white/80 border-white/20'
          }`}>
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-xl font-bold text-slate-800">Issues ({filteredIssues.length})</h2>
              <div className="text-sm text-slate-500">
                {loading ? 'Loading...' : `${filteredIssues.length} issues found`}
              </div>
            </div>
            
            {loading ? (
              <div className="text-center py-12">
                <div className="w-8 h-8 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
                <div className="text-slate-500">Loading issues...</div>
              </div>
            ) : filteredIssues.length === 0 ? (
              <div className="text-center py-12">
                <div className="w-16 h-16 bg-slate-100 rounded-full flex items-center justify-center mx-auto mb-4">
                  <span className="text-2xl">📝</span>
                </div>
                <div className="text-slate-500 text-lg font-medium">No issues found</div>
                <div className="text-slate-400 text-sm mt-1">Try adjusting your filters or check back later</div>
              </div>
            ) : (
              <div className="space-y-4">
                {filteredIssues.map(i => {
                  const verifiedByUser = (i.verifiers || []).includes(userId)
                  const votedByUser = (i.voters || []).includes(userId)
                  return (
                    <div key={i.id} className="group rounded-xl border border-slate-200 bg-white/60 backdrop-blur-sm p-5 hover:shadow-lg hover:border-slate-300 transition-all duration-300">
                      <div className="flex items-start justify-between mb-4">
                        <div className="flex-1">
                          <div className="font-bold text-slate-800 text-lg mb-1 group-hover:text-indigo-600 transition-colors duration-200">{i.title}</div>
                          <div className="text-sm text-slate-500 font-mono mb-2">{i.latitude}, {i.longitude}</div>
                          <div className="text-sm text-slate-700 leading-relaxed">{i.description || 'No description provided'}</div>
                        </div>
                        <div className="flex flex-wrap items-center gap-2 text-xs max-w-[60%] justify-end">
                          <span className="px-3 py-1.5 rounded-full border border-slate-300 bg-slate-50 text-slate-700 font-medium">{i.status}</span>
                          <span className={`px-3 py-1.5 rounded-full border font-medium ${
                            i.severity === 'Critical' 
                              ? 'border-red-300 bg-red-50 text-red-700' 
                              : i.severity === 'Medium' 
                                ? 'border-amber-300 bg-amber-50 text-amber-700' 
                                : 'border-emerald-300 bg-emerald-50 text-emerald-700'
                          }`}>
                            {i.severity === 'Critical' ? '🔴' : i.severity === 'Medium' ? '🟡' : '🟢'} {i.severity}
                          </span>
                          <span className="px-3 py-1.5 rounded-full border border-slate-300 bg-slate-50 text-slate-700 font-medium">{i.category}</span>
                        </div>
                      </div>
                      
                      {i.photoUrl && (
                        <div className="mb-4 rounded-lg overflow-hidden">
                          <img className="w-full object-cover max-h-48 group-hover:scale-105 transition-transform duration-300" src={i.photoUrl} alt="Issue photo" />
                        </div>
                      )}
                      
                      <div className="flex items-center gap-4 text-xs text-slate-500 mb-4">
                        <div className="flex items-center gap-1">
                          <span className="w-2 h-2 rounded-full bg-blue-500"></span>
                          <span>{i.reportsCount} reports</span>
                        </div>
                        <div className="flex items-center gap-1">
                          <span className="w-2 h-2 rounded-full bg-emerald-500"></span>
                          <span>{i.confirmations} confirmations</span>
                        </div>
                        <div className="flex items-center gap-1">
                          <span className="w-2 h-2 rounded-full bg-orange-500"></span>
                          <span>{i.votes || 0} votes</span>
                        </div>
                        <div className="flex items-center gap-1">
                          <span className="w-2 h-2 rounded-full bg-purple-500"></span>
                          <span>Created {new Date(i.createdAt).toLocaleDateString()}</span>
                        </div>
                      </div>
                      
                      <div className="flex gap-2 mb-3">
                        <button 
                          className={`flex-1 px-3 py-2 rounded-xl transition-all duration-200 font-semibold flex items-center justify-center gap-2 ${
                            votedByUser 
                              ? 'bg-gradient-to-r from-orange-500 to-red-500 text-white' 
                              : 'bg-gradient-to-r from-orange-400 to-orange-500 hover:from-orange-500 hover:to-orange-600 text-white'
                          }`}
                          onClick={() => voteOnIssue(i.id, true)}
                        >
                          {votedByUser ? '🔥 Voted' : '🔥 Vote Up'}
                        </button>
                        <button 
                          className="flex-1 px-3 py-2 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-600 hover:to-teal-600 text-white disabled:opacity-50 disabled:cursor-not-allowed transition-all duration-200 font-semibold flex items-center justify-center gap-2" 
                          disabled={verifiedByUser} 
                          onClick={() => verify(i.id, true)}
                        >
                          {verifiedByUser ? '✅ Verified' : '👍 Still exists'}
                        </button>
                        <button 
                          className="flex-1 px-3 py-2 rounded-xl bg-slate-200 hover:bg-slate-300 text-slate-700 transition-all duration-200 font-semibold flex items-center justify-center gap-2" 
                          onClick={() => resolveIssue(i.id)}
                        >
                          ❌ No longer exists
                        </button>
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </div>
        </div>

        {/* Heatmap Sidebar */}
        <div className="lg:col-span-1">
          <div className={`backdrop-blur-sm rounded-2xl shadow-xl border p-6 sticky top-6 ${
            isDark 
              ? 'bg-slate-800/80 border-slate-700/20' 
              : 'bg-white/80 border-white/20'
          }`}>
            <div className="flex items-center gap-3 mb-6">
              <div className="w-8 h-8 bg-gradient-to-br from-orange-500 to-red-500 rounded-lg flex items-center justify-center">
                <span className="text-white text-sm font-bold">🗺️</span>
              </div>
              <h2 className={`text-xl font-bold ${isDark ? 'text-slate-100' : 'text-slate-800'}`}>Issue Heatmap</h2>
            </div>
            
            {buckets.length === 0 ? (
              <div className="text-center py-8">
                <div className={`w-16 h-16 rounded-full flex items-center justify-center mx-auto mb-4 ${
                  isDark ? 'bg-slate-700' : 'bg-slate-100'
                }`}>
                  <span className="text-2xl">🗺️</span>
                </div>
                <div className={`text-lg font-medium ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>No active hotspots</div>
                <div className={`text-sm mt-1 ${isDark ? 'text-slate-500' : 'text-slate-400'}`}>Issues will appear here as they're reported</div>
              </div>
            ) : (
              <div>
                {/* Single Combined Heatmap Box */}
                <div className={`rounded-xl border p-6 ${
                  isDark 
                    ? 'bg-gradient-to-br from-slate-700 to-slate-800 border-slate-600' 
                    : 'bg-gradient-to-br from-slate-50 to-slate-100 border-slate-200'
                }`}>
                  <div className="text-center mb-6">
                    <h3 className={`text-lg font-bold mb-2 ${isDark ? 'text-slate-100' : 'text-slate-800'}`}>Issue Distribution</h3>
                    <p className={`text-sm ${isDark ? 'text-slate-300' : 'text-slate-600'}`}>Total issues across all locations</p>
                  </div>
                  
                  {/* Combined Severity Counts */}
                  <div className="grid grid-cols-3 gap-4 mb-6">
                    <div className="text-center">
                      <div className="w-8 h-8 rounded-full bg-red-500 mx-auto mb-2 flex items-center justify-center">
                        <span className="text-white font-bold text-sm">{buckets.reduce((sum, b) => sum + (b.criticalCount || 0), 0)}</span>
                      </div>
                      <div className="text-xs text-slate-600 font-medium">Critical</div>
                    </div>
                    <div className="text-center">
                      <div className="w-8 h-8 rounded-full bg-amber-500 mx-auto mb-2 flex items-center justify-center">
                        <span className="text-white font-bold text-sm">{buckets.reduce((sum, b) => sum + (b.mediumCount || 0), 0)}</span>
                      </div>
                      <div className="text-xs text-slate-600 font-medium">Medium</div>
                    </div>
                    <div className="text-center">
                      <div className="w-8 h-8 rounded-full bg-emerald-500 mx-auto mb-2 flex items-center justify-center">
                        <span className="text-white font-bold text-sm">{buckets.reduce((sum, b) => sum + (b.lowCount || 0), 0)}</span>
                      </div>
                      <div className="text-xs text-slate-600 font-medium">Low</div>
                    </div>
                  </div>
                  
                  {/* Total Count */}
                  <div className="text-center">
                    <div className={`text-2xl font-bold ${isDark ? 'text-slate-100' : 'text-slate-800'}`}>
                      {buckets.reduce((sum, b) => sum + b.count, 0)} Total Issues
                    </div>
                    <div className={`text-sm mt-1 ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                      Across {buckets.length} location{buckets.length !== 1 ? 's' : ''}
                    </div>
                  </div>
                </div>
                
                {/* Location Breakdown */}
                <div className="mt-6">
                  <h4 className={`text-sm font-semibold mb-3 ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>By Location</h4>
                  <div className="space-y-2">
                    {buckets.map(b => {
                      const color = b.topSeverity === 'Critical' ? 'from-red-500 to-red-600' : b.topSeverity === 'Medium' ? 'from-amber-400 to-amber-500' : 'from-emerald-400 to-emerald-500'
                      const widthPct = maxBucketCount ? Math.max(8, (b.count / maxBucketCount) * 100) : 8
                      return (
                        <div key={b.key} className={`rounded-lg border backdrop-blur-sm p-3 hover:shadow-md transition-all duration-200 ${
                          isDark 
                            ? 'border-slate-600 bg-slate-700/60' 
                            : 'border-slate-200 bg-white/60'
                        }`}>
                          <div className="flex items-center justify-between text-xs mb-2">
                            <div className={`font-mono ${isDark ? 'text-slate-300' : 'text-slate-600'}`}>{b.key}</div>
                            <div className={`font-bold ${isDark ? 'text-slate-100' : 'text-slate-800'}`}>{b.count} total</div>
                          </div>
                          
                          <div className="flex items-center gap-3 text-xs">
                            <div className="flex items-center gap-1">
                              <div className="w-2 h-2 rounded-full bg-red-500"></div>
                              <span className="text-red-600 font-medium">{b.criticalCount || 0}</span>
                            </div>
                            <div className="flex items-center gap-1">
                              <div className="w-2 h-2 rounded-full bg-amber-500"></div>
                              <span className="text-amber-600 font-medium">{b.mediumCount || 0}</span>
                            </div>
                            <div className="flex items-center gap-1">
                              <div className="w-2 h-2 rounded-full bg-emerald-500"></div>
                              <span className="text-emerald-600 font-medium">{b.lowCount || 0}</span>
                            </div>
                          </div>
                          
                          <div className="h-2 bg-slate-200 rounded-full overflow-hidden mt-2">
                            <div className={`h-2 bg-gradient-to-r ${color} rounded-full transition-all duration-500`} style={{ width: `${widthPct}%` }}></div>
                          </div>
                        </div>
                      )
                    })}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}

export default IssuesPage
