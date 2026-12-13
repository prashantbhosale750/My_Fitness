import { useEffect, useState } from 'react'
import {
  Activity,
  BarChart3,
  Download,
  Dumbbell,
  Home,
  Info,
  LogOut,
  Moon,
  Ruler,
  Settings,
  Sparkles,
  Sun,
  Utensils,
} from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { BrandName } from './UIStates'

export const NAV_ITEMS = [
  { id: 'dashboard', label: 'Home', fullLabel: 'Dashboard', icon: Home },
  { id: 'workouts', label: 'Workouts', icon: Dumbbell },
  { id: 'diet', label: 'Nutrition', fullLabel: 'Diet & Nutrition', icon: Utensils },
  { id: 'steps', label: 'Steps', icon: Activity },
  { id: 'measurements', label: 'Body', fullLabel: 'Measurements', icon: Ruler },
  { id: 'analytics', label: 'Progress', fullLabel: 'Progress & Analytics', icon: BarChart3 },
  { id: 'ai', label: 'AI Coach', fullLabel: 'AI Intelligence', icon: Sparkles },
  { id: 'settings', label: 'Profile', fullLabel: 'Settings & Profile', icon: Settings },
]

export default function Layout({ activeTab, onSelectTab, children }) {
  const { user, logout, updateSettings } = useAuth()
  const [installPrompt, setInstallPrompt] = useState(null)

  useEffect(() => {
    const onBeforeInstall = (e) => {
      e.preventDefault()
      setInstallPrompt(e)
    }
    const onInstalled = () => setInstallPrompt(null)
    window.addEventListener('beforeinstallprompt', onBeforeInstall)
    window.addEventListener('appinstalled', onInstalled)
    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstall)
      window.removeEventListener('appinstalled', onInstalled)
    }
  }, [])

  const triggerInstall = async () => {
    if (!installPrompt) return
    installPrompt.prompt()
    await installPrompt.userChoice.catch(() => {})
    setInstallPrompt(null)
  }

  const currentTheme = user?.theme || 'dark'
  const isDark = currentTheme !== 'light'
  const THEME_CYCLE = ['dark', 'instagram', 'ocean', 'light']
  const toggleTheme = async () => {
    const idx = THEME_CYCLE.indexOf(currentTheme)
    const next = THEME_CYCLE[(idx + 1) % THEME_CYCLE.length]
    try {
      await updateSettings({ theme: next })
    } catch {
      document.documentElement.classList.remove('theme-instagram', 'theme-ocean')
      document.documentElement.classList.toggle('dark', next !== 'light')
      if (next === 'instagram') document.documentElement.classList.add('theme-instagram')
      if (next === 'ocean') document.documentElement.classList.add('theme-ocean')
    }
  }

  return (
    <div className="app-canvas min-h-[100dvh] w-full overflow-x-clip pb-24 text-slate-900 dark:text-white md:flex md:h-[100dvh] md:overflow-hidden md:pb-0">
      {/* Desktop Sidebar */}
      <aside className="app-sidebar hidden md:flex md:w-64 md:shrink-0 md:flex-col md:overflow-y-auto md:border-r md:border-slate-200 md:p-5 dark:md:border-white/[0.06]">
        <div className="mb-8 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <img
              src="/images/letmefit-mark.png"
              alt="LetMeFit logo"
              className="h-10 w-10 shrink-0 rounded-2xl bg-white object-contain p-0.5 shadow-lg"
            />
            <div>
              <p className="text-base">
                <BrandName />
              </p>
              <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                Smart Fitness Tracker
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={toggleTheme}
            title={`Switch theme (current: ${currentTheme})`}
            className="rounded-xl p-2 text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-white/5"
          >
            {isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>
        </div>

        <nav className="flex-1 space-y-1.5">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon
            const active = activeTab === item.id
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectTab(item.id)}
                className={`flex w-full items-center gap-3 rounded-2xl px-3.5 py-2.5 text-sm font-medium transition ${
                  active
                    ? 'nav-active-pill shadow-md'
                    : 'text-slate-600 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-white/[0.04] dark:hover:text-white'
                }`}
              >
                <Icon className="h-4 w-4" />
                {item.fullLabel || item.label}
              </button>
            )
          })}
          <button
            type="button"
            onClick={() => onSelectTab('about')}
            className={`flex w-full items-center gap-3 rounded-2xl px-3.5 py-2.5 text-sm font-medium transition ${
              activeTab === 'about'
                ? 'nav-active-pill shadow-md'
                : 'text-slate-600 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-white/[0.04] dark:hover:text-white'
            }`}
          >
            <Info className="h-4 w-4" />
            <span>
              About <BrandName />
            </span>
          </button>
        </nav>

        <div className="mt-6 rounded-2xl border border-slate-200 bg-slate-50 p-3 dark:border-white/[0.07] dark:bg-[#14151E]">
          <div className="mb-2.5 flex items-center gap-2.5">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-violet-600/20 text-xs font-bold text-violet-400">
              {(user?.full_name || 'U').slice(0, 2).toUpperCase()}
            </div>
            <div className="min-w-0">
              <p className="truncate text-xs font-semibold">{user?.full_name}</p>
              <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                {user?.email}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={logout}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-rose-500/10 py-1.5 text-xs font-medium text-rose-500 transition hover:bg-rose-500/20"
          >
            <LogOut className="h-3.5 w-3.5" />
            Sign Out
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="min-w-0 flex-1 md:h-full md:overflow-y-auto md:overscroll-contain">
        {/* Mobile Top Bar */}
        <header className="app-sidebar sticky top-0 z-20 flex items-center justify-between border-b border-slate-200/80 px-4 py-3 backdrop-blur dark:border-white/[0.06] md:hidden">
          <div className="flex items-center gap-2.5">
            <img
              src="/images/letmefit-mark.png"
              alt="LetMeFit logo"
              className="h-9 w-9 shrink-0 rounded-xl bg-white object-contain p-0.5 shadow"
            />
            <span className="text-sm">
              <BrandName />
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            {installPrompt && (
              <button
                type="button"
                onClick={triggerInstall}
                className="theme-brand-badge inline-flex items-center gap-1 rounded-xl px-2.5 py-1.5 text-[11px] font-bold shadow"
                aria-label="Install LetMeFit App"
              >
                <Download className="h-3.5 w-3.5" />
                Install
              </button>
            )}
            <button
              type="button"
              onClick={() => onSelectTab('about')}
              className={`rounded-xl p-2 ${
                activeTab === 'about'
                  ? 'nav-active-pill'
                  : 'text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-white/5'
              }`}
              aria-label="About LetMeFit"
              title="About LetMeFit"
            >
              <Info className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={toggleTheme}
              className="rounded-xl p-2 text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-white/5"
              aria-label="Toggle theme"
            >
              {isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
            <button
              type="button"
              onClick={logout}
              className="rounded-xl p-2 text-rose-500 hover:bg-rose-500/10"
              aria-label="Sign out"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </header>

        <main className="mx-auto w-full max-w-6xl overflow-x-clip p-4 sm:p-6">{children}</main>
      </div>

      {/* Mobile Bottom Navigation */}
      <nav className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-8 border-t border-slate-200 bg-white/95 px-1 py-2 backdrop-blur-xl dark:border-white/[0.08] dark:bg-[#0E1016]/95 md:hidden">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon
          const active = activeTab === item.id
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectTab(item.id)}
              className={`flex flex-col items-center justify-center gap-1 rounded-xl py-1 text-[10px] font-medium transition ${
                active
                  ? 'text-violet-600 dark:text-[#B4F02E]'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              <Icon className="h-4 w-4" />
              <span className="truncate">{item.label}</span>
            </button>
          )
        })}
      </nav>
    </div>
  )
}
