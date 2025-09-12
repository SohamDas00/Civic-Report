import { BrowserRouter as Router, Routes, Route, Link, useLocation } from 'react-router-dom'
import { useCivicApp } from './hooks/useCivicApp'
import { ThemeProvider, useTheme } from './contexts/ThemeContext'
import ReportPage from './components/ReportPage'
import IssuesPage from './components/IssuesPage'
import './App.css'

function AppContent() {
  const { apiBase, userId, setUserId, stats, setStats, toast, setToast } = useCivicApp()
  const { isDark, toggleTheme } = useTheme()
  const location = useLocation()

  const isReportPage = location.pathname === '/'
  const isIssuesPage = location.pathname === '/issues'   // ✅ use plural only

  return (
    <div className={`min-h-screen transition-colors duration-300 ${
      isDark 
        ? 'bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900 text-slate-100' 
        : 'bg-gradient-to-br from-slate-50 via-blue-50 to-indigo-50 text-slate-900'
    }`}>
      {toast && (
        <div className="fixed top-4 left-1/2 -translate-x-1/2 z-50 animate-in slide-in-from-top-2 duration-300">
          <div className={`px-6 py-3 rounded-xl shadow-lg backdrop-blur-sm border ${
            toast.type === 'error'
              ? 'bg-red-500/90 text-white border-red-400'
              : toast.type === 'info'
                ? 'bg-blue-500/90 text-white border-blue-400'
                : 'bg-emerald-500/90 text-white border-emerald-400'
          }`}>
            <div className="flex items-center gap-2">
              <div className="w-2 h-2 rounded-full bg-white/80"></div>
              {toast.message}
            </div>
          </div>
        </div>
      )}
      
      <header className={`sticky top-0 z-10 backdrop-blur-md border-b shadow-sm transition-colors duration-300 ${
        isDark 
          ? 'bg-slate-800/90 border-slate-700/50' 
          : 'bg-white/90 border-slate-200/50'
      }`}>
        <div className="max-w-7xl mx-auto px-6 py-4 flex items-center justify-between">
          <Link to="/" className="flex items-center gap-3 hover:opacity-80 transition-opacity">
            <div className="w-10 h-10 bg-gradient-to-br from-indigo-600 to-purple-600 rounded-xl flex items-center justify-center">
              <span className="text-white font-bold text-lg">C</span>
            </div>
            <h1 className="text-2xl font-bold bg-gradient-to-r from-indigo-600 to-purple-600 bg-clip-text text-transparent">
              Civic Report
            </h1>
          </Link>
          
          <nav className="flex items-center gap-6">
            <Link 
              to="/" 
              className={`px-4 py-2 rounded-xl font-semibold transition-all duration-200 ${
                isReportPage 
                  ? 'bg-gradient-to-r from-indigo-500 to-purple-500 text-white shadow-lg' 
                  : isDark 
                    ? 'text-slate-300 hover:text-slate-100 hover:bg-slate-700' 
                    : 'text-slate-600 hover:text-slate-800 hover:bg-slate-100'
              }`}
            >
              📝 Report Issue
            </Link>
            <Link 
              to="/issues" 
              className={`px-4 py-2 rounded-xl font-semibold transition-all duration-200 ${
                isIssuesPage 
                  ? 'bg-gradient-to-r from-emerald-500 to-teal-500 text-white shadow-lg' 
                  : isDark 
                    ? 'text-slate-300 hover:text-slate-100 hover:bg-slate-700' 
                    : 'text-slate-600 hover:text-slate-800 hover:bg-slate-100'
              }`}
            >
              📋 View Issues
            </Link>
          </nav>
          
          <div className="flex items-center gap-4">
            <button
              onClick={toggleTheme}
              className={`p-2 rounded-xl transition-all duration-200 ${
                isDark 
                  ? 'bg-slate-700 hover:bg-slate-600 text-yellow-400' 
                  : 'bg-slate-200 hover:bg-slate-300 text-slate-600'
              }`}
              title={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
            >
              {isDark ? '☀️' : '🌙'}
            </button>
            
            <div className="relative">
              <input 
                className={`px-4 py-2.5 rounded-xl border backdrop-blur-sm text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition-all duration-200 ${
                  isDark 
                    ? 'border-slate-600 bg-slate-700/80 text-slate-100 placeholder-slate-400' 
                    : 'border-slate-300 bg-white/80 text-slate-900 placeholder-slate-500'
                }`}
                placeholder="Enter User ID" 
                value={userId} 
                onChange={(e) => setUserId(e.target.value)} 
              />
            </div>
            {stats && (
              <div className="flex items-center gap-3">
                <div className="flex items-center gap-2 px-4 py-2 rounded-xl bg-gradient-to-r from-indigo-500 to-purple-500 text-white shadow-lg">
                  <div className="w-2 h-2 rounded-full bg-white/80"></div>
                  <span className="text-sm font-medium">{stats.points} pts</span>
                </div>
                <div className="flex items-center gap-2 px-4 py-2 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 text-white shadow-lg">
                  <div className="w-2 h-2 rounded-full bg-white/80"></div>
                  <span className="text-sm font-medium">{stats.badges?.length || 0} badges</span>
                </div>
              </div>
            )}
          </div>
        </div>
      </header>

      <main>
        <Routes>
          {/* ✅ Keep "/" as homepage */}
          <Route path="/" element={
            <ReportPage 
              apiBase={apiBase} 
              userId={userId} 
              stats={stats} 
              setStats={setStats} 
              setToast={setToast} 
            />
          } />
          {/* ✅ Use plural /issues */}
          <Route path="/issues" element={
            <IssuesPage 
              apiBase={apiBase} 
              userId={userId} 
              setToast={setToast} 
            />
          } />
        </Routes>
      </main>
    </div>
  )
}

function App() {
  return (
    <ThemeProvider>
      <Router>
        <AppContent />
      </Router>
    </ThemeProvider>
  )
}

export default App
