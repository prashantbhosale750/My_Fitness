import { useEffect, useState } from 'react'
import { AuthProvider, useAuth } from './context/AuthContext'
import Layout from './components/Layout'
import { LoadingSpinner } from './components/UIStates'
import AuthPage from './pages/AuthPage'
import OnboardingPage from './pages/OnboardingPage'
import DashboardPage from './pages/DashboardPage'
import StepsPage from './pages/StepsPage'
import MeasurementsPage from './pages/MeasurementsPage'
import DietPage from './pages/DietPage'
import WorkoutsPage from './pages/WorkoutsPage'
import AnalyticsPage from './pages/AnalyticsPage'
import AICoachPage from './pages/AICoachPage'
import SettingsPage from './pages/SettingsPage'
import AboutPage from './pages/AboutPage'

function AppShell() {
  const { user, loading } = useAuth()
  const [activeTab, setActiveTab] = useState('dashboard')
  const [slowWake, setSlowWake] = useState(false)

  useEffect(() => {
    if (!loading) {
      setSlowWake(false)
      return
    }
    const timer = setTimeout(() => setSlowWake(true), 3000)
    return () => clearTimeout(timer)
  }, [loading])

  if (loading) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-2 px-4 text-center">
        <LoadingSpinner
          label={slowWake ? 'Waking up fitness server, almost ready...' : 'Loading LetMeFit...'}
        />
      </div>
    )
  }

  if (!user) {
    return <AuthPage />
  }

  if (user.onboarding_completed === false) {
    return <OnboardingPage />
  }

  return (
    <Layout activeTab={activeTab} onSelectTab={setActiveTab}>
      {activeTab === 'dashboard' && <DashboardPage onNavigate={setActiveTab} />}
      {activeTab === 'steps' && <StepsPage />}
      {activeTab === 'measurements' && <MeasurementsPage />}
      {activeTab === 'diet' && <DietPage />}
      {activeTab === 'workouts' && <WorkoutsPage />}
      {activeTab === 'analytics' && <AnalyticsPage />}
      {activeTab === 'ai' && <AICoachPage />}
      {activeTab === 'settings' && <SettingsPage onNavigate={setActiveTab} />}
      {activeTab === 'about' && <AboutPage onNavigate={setActiveTab} />}
    </Layout>
  )
}

export default function App() {
  return (
    <AuthProvider>
      <AppShell />
    </AuthProvider>
  )
}
