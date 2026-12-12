import { useState } from 'react'
import { ArrowLeft, Dumbbell, Flame, HelpCircle, KeyRound, LineChart, ShieldCheck } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { apiRequest } from '../lib/api'
import { BrandName, ErrorBanner } from '../components/UIStates'

export default function AuthPage() {
  const { login, register, resetPasswordWithCode } = useAuth()
  const [mode, setMode] = useState('login') // login | register | forgot
  const [email, setEmail] = useState('')
  const [fullName, setFullName] = useState('')
  const [password, setPassword] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')
  const [errorStatus, setErrorStatus] = useState(null)

  // Forgot password & username help state
  const [resetStep, setResetStep] = useState('request') // request | confirm
  const [resetCode, setResetCode] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [resetNotice, setResetNotice] = useState('')
  const [devResetCode, setDevResetCode] = useState('')
  const [showUsernameHelp, setShowUsernameHelp] = useState(false)

  const switchMode = (nextMode) => {
    setMode(nextMode)
    setError('')
    setErrorStatus(null)
    setResetNotice('')
    setDevResetCode('')
    if (nextMode === 'forgot') {
      setResetStep('request')
    }
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')
    setErrorStatus(null)
    setSubmitting(true)
    try {
      if (mode === 'login') {
        await login(email, password)
      } else {
        await register(email, fullName, password)
      }
    } catch (err) {
      setErrorStatus(err.status || null)
      if (err.message === 'Failed to fetch') {
        setError('Unable to reach server. Please ensure the backend is running.')
      } else {
        setError(err.message)
      }
    } finally {
      setSubmitting(false)
    }
  }

  const handleRequestReset = async (e) => {
    e.preventDefault()
    setError('')
    setErrorStatus(null)
    setResetNotice('')
    setDevResetCode('')
    setSubmitting(true)
    try {
      const res = await apiRequest('/api/auth/forgot-password', {
        method: 'POST',
        body: { email },
      })
      setResetNotice(res.message)
      if (res.dev_reset_code) {
        setDevResetCode(res.dev_reset_code)
      }
      setResetStep('confirm')
    } catch (err) {
      setErrorStatus(err.status || null)
      setError(err.message)
    } finally {
      setSubmitting(false)
    }
  }

  const handleConfirmReset = async (e) => {
    e.preventDefault()
    setError('')
    setSubmitting(true)
    try {
      await resetPasswordWithCode(email, resetCode, newPassword)
    } catch (err) {
      setError(err.message)
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-[#090A0F] px-4 py-10 text-white">
      {/* Subtle purple + lime ambient glow */}
      <div className="pointer-events-none absolute -left-24 -top-24 h-80 w-80 rounded-full bg-violet-600/20 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-24 -right-24 h-80 w-80 rounded-full bg-[#B4F02E]/10 blur-3xl" />

      <div className="relative grid w-full max-w-4xl gap-8 lg:grid-cols-2 lg:items-center">
        {/* Left Feature Showcase */}
        <div className="hidden space-y-5 lg:block">
          <div className="inline-flex items-center gap-2.5 rounded-2xl border border-white/10 bg-[#14151E] px-3.5 py-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#B4F02E] text-[#090A0F]">
              <Dumbbell className="h-4 w-4 stroke-[2.5]" />
            </div>
            <span className="text-sm">
              <BrandName />
            </span>
          </div>

          <h1 className="text-4xl font-black uppercase leading-none tracking-tight">
            GYM &amp; <span className="text-[#B4F02E]">FITNESS</span>
            <br />
            RECORD KEEPER
          </h1>
          <p className="text-sm text-slate-400">
            Smart Fitness. Stronger You. Log workouts, daily steps, 15-day body measurements, and
            nutrition in one place.
          </p>

          <div className="space-y-2.5 pt-2">
            {[
              {
                icon: Dumbbell,
                color: 'bg-violet-600/20 text-violet-400',
                title: 'Workout Tracker',
                desc: 'Multi-set weights, reps, custom exercises & PR history',
              },
              {
                icon: Flame,
                color: 'bg-[#B4F02E]/15 text-[#B4F02E]',
                title: 'Diet & Step Logging',
                desc: 'Meal-wise macros, calories, and daily step targets',
              },
              {
                icon: LineChart,
                color: 'bg-amber-500/15 text-amber-400',
                title: '15-Day Measurements & Analytics',
                desc: 'Chest, waist, biceps (normal/pumped) & interactive charts',
              },
            ].map((item) => {
              const Icon = item.icon
              return (
                <div
                  key={item.title}
                  className="flex items-center gap-3 rounded-2xl border border-white/[0.07] bg-[#14151E]/90 p-3"
                >
                  <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${item.color}`}>
                    <Icon className="h-5 w-5" />
                  </div>
                  <div>
                    <p className="text-xs font-bold text-white">{item.title}</p>
                    <p className="text-[11px] text-slate-400">{item.desc}</p>
                  </div>
                </div>
              )
            })}
          </div>
        </div>

        {/* Auth Card */}
        <div className="w-full space-y-5">
          <div className="text-center lg:hidden">
            <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-[#B4F02E] text-[#090A0F] shadow-lg shadow-[#B4F02E]/20">
              <Dumbbell className="h-6 w-6 stroke-[2.5]" />
            </div>
            <h1 className="text-2xl">
              <BrandName />
            </h1>
            <p className="mt-1 text-xs text-slate-400">Smart Fitness. Stronger You.</p>
          </div>

          <div className="rounded-3xl border border-white/[0.08] bg-[#14151E] p-6 shadow-2xl">
            {mode !== 'forgot' ? (
              <div className="mb-5 grid grid-cols-2 rounded-2xl bg-[#090A0F] p-1">
                <button
                  type="button"
                  onClick={() => switchMode('login')}
                  className={`rounded-xl py-2 text-sm font-semibold transition ${
                    mode === 'login'
                      ? 'bg-violet-600 text-white shadow'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  Sign In
                </button>
                <button
                  type="button"
                  onClick={() => switchMode('register')}
                  className={`rounded-xl py-2 text-sm font-semibold transition ${
                    mode === 'register'
                      ? 'bg-violet-600 text-white shadow'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  Create Account
                </button>
              </div>
            ) : (
              <div className="mb-4 flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => switchMode('login')}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-400 hover:text-white"
                >
                  <ArrowLeft className="h-3.5 w-3.5" /> Back to Sign In
                </button>
                <span className="inline-flex items-center gap-1 text-xs font-bold text-violet-400">
                  <KeyRound className="h-3.5 w-3.5" /> Reset Password
                </span>
              </div>
            )}

            <ErrorBanner message={error} onDismiss={() => setError('')} />

            {/* Helpful 1-click switch when user tries to sign in without an account */}
            {error && errorStatus === 404 && mode !== 'register' && (
              <button
                type="button"
                onClick={() => switchMode('register')}
                className="mt-2.5 w-full rounded-xl border border-[#B4F02E]/40 bg-[#B4F02E]/10 px-3 py-2 text-xs font-bold text-[#B4F02E] transition hover:bg-[#B4F02E]/20"
              >
                New here? Create an account with {email || 'this email'} →
              </button>
            )}

            {mode !== 'forgot' ? (
              <>
                <form onSubmit={handleSubmit} className="mt-4 space-y-4">
                  {mode === 'register' && (
                    <div>
                      <label className="mb-1 block text-xs font-medium text-slate-300">
                        Full Name
                      </label>
                      <input
                        type="text"
                        required
                        value={fullName}
                        onChange={(e) => setFullName(e.target.value)}
                        placeholder="Alex Mercer"
                        className="input-field"
                      />
                    </div>
                  )}

                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-300">
                      Email (Username)
                    </label>
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@example.com"
                      className="input-field"
                    />
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-300">
                      Password
                    </label>
                    <input
                      type="password"
                      required
                      minLength={6}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="At least 6 characters"
                      className="input-field"
                    />
                  </div>

                  <button type="submit" disabled={submitting} className="btn-volt w-full py-3">
                    {submitting
                      ? 'Please wait...'
                      : mode === 'login'
                        ? 'Sign In'
                        : 'Create Account'}
                  </button>
                </form>

                {mode === 'login' && (
                  <div className="mt-4 space-y-3">
                    <div className="flex items-center justify-between text-xs">
                      <button
                        type="button"
                        onClick={() => switchMode('forgot')}
                        className="font-semibold text-violet-400 hover:underline"
                      >
                        Forgot Password?
                      </button>
                      <button
                        type="button"
                        onClick={() => setShowUsernameHelp((v) => !v)}
                        className="inline-flex items-center gap-1 text-slate-400 hover:text-white"
                      >
                        <HelpCircle className="h-3.5 w-3.5" /> Forgot Email?
                      </button>
                    </div>

                    {showUsernameHelp && (
                      <div className="rounded-2xl border border-white/10 bg-[#090A0F] p-3 text-[11px] leading-relaxed text-slate-300">
                        Your LetMeFit login username is the <strong>email address</strong> you
                        used during Sign Up. If you forgot which email you registered with, check
                        your browser&apos;s saved passwords or ask the app owner to look up your
                        account by name.
                      </div>
                    )}
                  </div>
                )}
              </>
            ) : (
              <div className="mt-4 space-y-4">
                {resetNotice && (
                  <div className="rounded-2xl border border-[#B4F02E]/30 bg-[#B4F02E]/10 p-3 text-xs text-[#B4F02E]">
                    <p>{resetNotice}</p>
                    {devResetCode && (
                      <p className="mt-1.5 font-mono text-sm font-extrabold tracking-widest text-white">
                        Code: {devResetCode}
                      </p>
                    )}
                  </div>
                )}

                {resetStep === 'request' ? (
                  <form onSubmit={handleRequestReset} className="space-y-4">
                    <div>
                      <label className="mb-1 block text-xs font-medium text-slate-300">
                        Registered Email
                      </label>
                      <input
                        type="email"
                        required
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="you@example.com"
                        className="input-field"
                      />
                    </div>
                    <button type="submit" disabled={submitting} className="btn-volt w-full py-3">
                      {submitting ? 'Sending...' : 'Get Password Reset Code'}
                    </button>
                  </form>
                ) : (
                  <form onSubmit={handleConfirmReset} className="space-y-4">
                    <div>
                      <label className="mb-1 block text-xs font-medium text-slate-300">
                        6-Character Reset Code
                      </label>
                      <input
                        type="text"
                        required
                        value={resetCode}
                        onChange={(e) => setResetCode(e.target.value)}
                        placeholder="e.g. A1B2C3"
                        className="input-field uppercase tracking-widest"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-medium text-slate-300">
                        New Password
                      </label>
                      <input
                        type="password"
                        required
                        minLength={6}
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                        placeholder="At least 6 characters"
                        className="input-field"
                      />
                    </div>
                    <button type="submit" disabled={submitting} className="btn-volt w-full py-3">
                      {submitting ? 'Resetting...' : 'Reset Password & Sign In'}
                    </button>
                  </form>
                )}
              </div>
            )}

            <p className="mt-4 flex items-center justify-center gap-1.5 text-[11px] text-slate-400">
              <ShieldCheck className="h-3.5 w-3.5 text-[#B4F02E]" />
              Your fitness data is private and isolated per account.
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}
