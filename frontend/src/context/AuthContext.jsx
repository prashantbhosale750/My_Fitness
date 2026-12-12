import { createContext, useCallback, useContext, useEffect, useState } from 'react'
import { apiRequest, getToken, setToken } from '../lib/api'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(true)

  const applyTheme = useCallback((theme) => {
    const root = document.documentElement
    const normalized = theme || 'dark'
    root.classList.remove('theme-instagram', 'theme-ocean')
    if (normalized === 'light') {
      root.classList.remove('dark')
    } else {
      root.classList.add('dark')
      if (normalized === 'instagram') {
        root.classList.add('theme-instagram')
      } else if (normalized === 'ocean') {
        root.classList.add('theme-ocean')
      }
    }
  }, [])

  useEffect(() => {
    const token = getToken()
    if (!token) {
      applyTheme(localStorage.getItem('letmefit_theme') || localStorage.getItem('ironlog_theme') || 'dark')
      // Silently wake Render backend on initial screen while user signs in
      apiRequest('/api/health').catch(() => {})
      setLoading(false)
      return
    }
    apiRequest('/api/auth/me')
      .then((u) => {
        setUser(u)
        applyTheme(u.theme)
      })
      .catch(() => {
        setToken(null)
        setUser(null)
        applyTheme('dark')
      })
      .finally(() => setLoading(false))
  }, [applyTheme])

  const login = async (email, password) => {
    const res = await apiRequest('/api/auth/login', {
      method: 'POST',
      body: { email, password },
    })
    setToken(res.access_token)
    setUser(res.user)
    applyTheme(res.user.theme)
    return res.user
  }

  const register = async (email, full_name, password) => {
    const res = await apiRequest('/api/auth/register', {
      method: 'POST',
      body: { email, full_name, password },
    })
    setToken(res.access_token)
    setUser(res.user)
    applyTheme(res.user.theme)
    return res.user
  }

  const updateSettings = async (updates) => {
    const updated = await apiRequest('/api/auth/settings', {
      method: 'PUT',
      body: updates,
    })
    setUser(updated)
    applyTheme(updated.theme)
    localStorage.setItem('letmefit_theme', updated.theme)
    return updated
  }

  const completeOnboarding = async (payload) => {
    const updated = await apiRequest('/api/auth/onboarding', {
      method: 'POST',
      body: payload,
    })
    setUser(updated)
    return updated
  }

  const resetPasswordWithCode = async (email, reset_code, new_password) => {
    const res = await apiRequest('/api/auth/reset-password', {
      method: 'POST',
      body: { email, reset_code, new_password },
    })
    setToken(res.access_token)
    setUser(res.user)
    applyTheme(res.user.theme)
    return res.user
  }

  const logout = () => {
    setToken(null)
    setUser(null)
  }

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        login,
        register,
        logout,
        updateSettings,
        completeOnboarding,
        resetPasswordWithCode,
        applyTheme,
      }}
    >
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider')
  return ctx
}
