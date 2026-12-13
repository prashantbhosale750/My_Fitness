import { useState } from 'react'
import { ArrowRight, Dumbbell, Home, Sparkles, Target, Utensils } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { BrandName, ErrorBanner } from '../components/UIStates'

function previewTargets(weightStr, heightStr, goal, daysStr) {
  const w = Number(weightStr)
  if (!w || w < 20) return null
  const h = Number(heightStr)
  const days = Number(daysStr || 4)
  const mult = 1.35 + Math.min(days, 6) * 0.04
  const maint = h >= 80 ? (10 * w + 6.25 * h - 120) * mult : w * 30 * (mult / 1.45)
  const adj = { fat_loss: -400, muscle_gain: 300, recomposition: 0, strength: 150, endurance: 100 }[
    goal
  ] || 0
  const calories = Math.max(1300, Math.min(4500, Math.round((maint + adj) / 50) * 50))
  const protMult = ['fat_loss', 'muscle_gain', 'recomposition'].includes(goal) ? 2.0 : 1.7
  const protein = Math.max(60, Math.min(280, Math.round(w * protMult)))
  return { calories, protein }
}

export default function OnboardingPage() {
  const { user, completeOnboarding } = useAuth()
  const [currentWeight, setCurrentWeight] = useState('')
  const [heightCm, setHeightCm] = useState('')
  const [fitnessGoal, setFitnessGoal] = useState(user?.fitness_goal || 'recomposition')
  const [targetWeight, setTargetWeight] = useState('')
  const [trainingMode, setTrainingMode] = useState(user?.training_mode || 'both')
  const [weeklyDays, setWeeklyDays] = useState(String(user?.weekly_workout_goal || 4))
  const [dietPref, setDietPref] = useState(user?.dietary_preference || 'omnivore')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')

  const est = previewTargets(currentWeight, heightCm, fitnessGoal, weeklyDays)

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')
    setSubmitting(true)
    try {
      await completeOnboarding({
        current_weight_kg: currentWeight ? Number(currentWeight) : null,
        height_cm: heightCm ? Number(heightCm) : null,
        fitness_goal: fitnessGoal,
        target_weight_kg: targetWeight ? Number(targetWeight) : null,
        training_mode: trainingMode,
        weekly_workout_goal: Number(weeklyDays),
        dietary_preference: dietPref,
        skip: false,
      })
    } catch (err) {
      setError(err.message)
    } finally {
      setSubmitting(false)
    }
  }

  const handleSkip = async () => {
    setError('')
    setSubmitting(true)
    try {
      await completeOnboarding({ skip: true })
    } catch (err) {
      setError(err.message)
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="app-canvas flex min-h-screen items-center justify-center px-4 py-8 text-slate-900 dark:text-white">
      <div className="w-full max-w-2xl space-y-5">
        <div className="text-center">
          <img
            src="/images/letmefit-mark.png"
            alt="LetMeFit logo"
            className="mx-auto mb-3 h-14 w-14 rounded-2xl bg-white object-contain p-1 shadow-lg"
          />
          <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">
            Welcome to <BrandName />, {(user?.full_name || 'Athlete').split(' ')[0]}!
          </h1>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Tell us 5 quick details so we can personalize your workouts, calories, and progress
            score.
          </p>
        </div>

        <ErrorBanner message={error} onDismiss={() => setError('')} />

        <form onSubmit={handleSubmit} className="card space-y-5">
          {/* 1. Current Weight & Height */}
          <div className="space-y-2">
            <label className="text-xs font-bold uppercase tracking-wider text-violet-400">
              1. Body Baseline
            </label>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-500 dark:text-slate-300">
                  Current Weight (kg)
                </label>
                <input
                  type="number"
                  step="0.1"
                  min="25"
                  max="350"
                  required
                  value={currentWeight}
                  onChange={(e) => setCurrentWeight(e.target.value)}
                  placeholder="e.g. 75.0"
                  className="input-field"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-500 dark:text-slate-300">
                  Height (cm)
                </label>
                <input
                  type="number"
                  step="0.5"
                  min="100"
                  max="250"
                  required
                  value={heightCm}
                  onChange={(e) => setHeightCm(e.target.value)}
                  placeholder="e.g. 175"
                  className="input-field"
                />
              </div>
            </div>
          </div>

          {/* 2 & 3. Primary Goal & Target Weight */}
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-violet-400">
                <Target className="h-3.5 w-3.5" /> 2. Primary Goal
              </label>
              <select
                value={fitnessGoal}
                onChange={(e) => setFitnessGoal(e.target.value)}
                className="input-field"
              >
                <option value="fat_loss">Fat Loss</option>
                <option value="muscle_gain">Muscle Gain</option>
                <option value="recomposition">Body Recomposition</option>
                <option value="strength">Strength</option>
                <option value="endurance">Endurance</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold uppercase tracking-wider text-violet-400">
                3. Target Weight (kg)
              </label>
              <input
                type="number"
                step="0.1"
                min="25"
                max="350"
                value={targetWeight}
                onChange={(e) => setTargetWeight(e.target.value)}
                placeholder="e.g. 72.0 (optional)"
                className="input-field"
              />
            </div>
          </div>

          {/* 4. Training Mode & Weekly Workout Days */}
          <div className="space-y-2">
            <label className="text-xs font-bold uppercase tracking-wider text-violet-400">
              4. Training Setup &amp; Weekly Days
            </label>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="grid grid-cols-3 gap-2">
                {[
                  { id: 'gym', label: 'Gym', icon: Dumbbell },
                  { id: 'home', label: 'Home', icon: Home },
                  { id: 'both', label: 'Both', icon: Sparkles },
                ].map((m) => {
                  const Icon = m.icon
                  const active = trainingMode === m.id
                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setTrainingMode(m.id)}
                      className={`flex flex-col items-center justify-center gap-1 rounded-2xl border py-2.5 text-xs font-bold transition ${
                        active
                          ? 'nav-active-pill border-transparent shadow-md'
                          : 'border-slate-200 bg-slate-50 text-slate-600 dark:border-white/10 dark:bg-white/[0.04] dark:text-slate-300'
                      }`}
                    >
                      <Icon className="h-4 w-4" />
                      {m.label}
                    </button>
                  )
                })}
              </div>

              <div>
                <select
                  value={weeklyDays}
                  onChange={(e) => setWeeklyDays(e.target.value)}
                  className="input-field h-full"
                >
                  {[2, 3, 4, 5, 6, 7].map((d) => (
                    <option key={d} value={d}>
                      {d} workout days / week
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          {/* 5. Dietary Preference */}
          <div>
            <label className="mb-1 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-violet-400">
              <Utensils className="h-3.5 w-3.5" /> 5. Dietary Preference
            </label>
            <select
              value={dietPref}
              onChange={(e) => setDietPref(e.target.value)}
              className="input-field"
            >
              <option value="omnivore">Omnivore (All foods)</option>
              <option value="vegetarian">Vegetarian</option>
              <option value="eggetarian">Eggetarian (Veg + Eggs)</option>
              <option value="vegan">Vegan</option>
              <option value="pescatarian">Pescatarian</option>
              <option value="high_protein">High Protein</option>
            </select>
          </div>

          {/* Live Calculated Target Preview */}
          {est && (
            <div className="card-inner flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="text-slate-500 dark:text-slate-400">
                Estimated starting targets (editable anytime):
              </span>
              <span className="font-extrabold text-[#B4F02E]">
                {est.calories} kcal / day · {est.protein}g protein / day
              </span>
            </div>
          )}

          <div className="flex flex-col-reverse gap-2.5 sm:flex-row sm:justify-between">
            <button
              type="button"
              disabled={submitting}
              onClick={handleSkip}
              className="btn-secondary"
            >
              Skip for now
            </button>
            <button type="submit" disabled={submitting} className="btn-volt px-6 py-3">
              {submitting ? 'Saving...' : 'Save & Start Tracking'}
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
