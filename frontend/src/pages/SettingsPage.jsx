import { useState } from 'react'
import { CheckCircle2, Info, KeyRound, Save } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { apiRequest } from '../lib/api'
import { BrandName, ErrorBanner } from '../components/UIStates'

export default function SettingsPage({ onNavigate }) {
  const { user, updateSettings, applyTheme } = useAuth()
  const [fullName, setFullName] = useState(user?.full_name || '')
  const [stepGoal, setStepGoal] = useState(String(user?.daily_step_goal || 10000))
  const [calorieGoal, setCalorieGoal] = useState(String(user?.daily_calorie_goal || 2200))
  const [proteinGoal, setProteinGoal] = useState(String(user?.daily_protein_goal || 150))
  const [intervalDays, setIntervalDays] = useState(
    String(user?.measurement_interval_days || 15)
  )
  const [targetWeight, setTargetWeight] = useState(
    user?.target_weight_kg != null ? String(user.target_weight_kg) : ''
  )
  const [heightCm, setHeightCm] = useState(
    user?.height_cm != null ? String(user.height_cm) : ''
  )
  const [gender, setGender] = useState(user?.gender || 'male')
  const [age, setAge] = useState(user?.age != null ? String(user.age) : '')
  const [trainingMode, setTrainingMode] = useState(user?.training_mode || 'both')
  const [weeklyWorkoutGoal, setWeeklyWorkoutGoal] = useState(
    String(user?.weekly_workout_goal || 4)
  )
  const [fitnessGoal, setFitnessGoal] = useState(user?.fitness_goal || 'recomposition')
  const [activityLevel, setActivityLevel] = useState(user?.activity_level || 'moderate')
  const [dietaryPreference, setDietaryPreference] = useState(
    user?.dietary_preference || 'omnivore'
  )
  const [aiEnabled, setAiEnabled] = useState(user?.ai_enabled ?? true)
  const [theme, setTheme] = useState(user?.theme || 'dark')
  const [saving, setSaving] = useState(false)
  const [savedMsg, setSavedMsg] = useState('')
  const [error, setError] = useState('')

  // Change Password form
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [changingPass, setChangingPass] = useState(false)
  const [passMsg, setPassMsg] = useState('')

  const handleChangePassword = async (e) => {
    e.preventDefault()
    setError('')
    setPassMsg('')
    setChangingPass(true)
    try {
      const res = await apiRequest('/api/auth/change-password', {
        method: 'POST',
        body: { current_password: currentPassword, new_password: newPassword },
      })
      setCurrentPassword('')
      setNewPassword('')
      setPassMsg(res.message || 'Password updated.')
    } catch (err) {
      setError(err.message)
    } finally {
      setChangingPass(false)
    }
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')
    setSavedMsg('')
    setSaving(true)
    try {
      await updateSettings({
        full_name: fullName.trim(),
        daily_step_goal: Number(stepGoal),
        daily_calorie_goal: Number(calorieGoal),
        daily_protein_goal: Number(proteinGoal),
        measurement_interval_days: Number(intervalDays),
        height_cm: heightCm ? Number(heightCm) : null,
        gender,
        age: age ? Number(age) : null,
        target_weight_kg: targetWeight ? Number(targetWeight) : null,
        training_mode: trainingMode,
        weekly_workout_goal: Number(weeklyWorkoutGoal),
        fitness_goal: fitnessGoal,
        activity_level: activityLevel,
        dietary_preference: dietaryPreference.trim() || 'omnivore',
        ai_enabled: aiEnabled,
        theme,
      })
      setSavedMsg('Preferences saved.')
    } catch (err) {
      setError(err.message)
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      {/* Profile Hero Header matching bottom-right Profile screen */}
      <div className="card flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-4">
          <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-3xl bg-gradient-to-br from-violet-600 to-purple-700 text-xl font-black text-white shadow-lg shadow-violet-600/30">
            {(user?.full_name || 'U').slice(0, 2).toUpperCase()}
          </div>
          <div>
            <h1 className="text-xl font-extrabold tracking-tight">{user?.full_name}</h1>
            <p className="text-xs text-slate-400">{user?.email}</p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              <span className="rounded-lg bg-violet-500/15 px-2 py-0.5 text-[10px] font-bold text-violet-300">
                {Number(stepGoal).toLocaleString()} steps/day
              </span>
              <span className="rounded-lg bg-[#B4F02E]/15 px-2 py-0.5 text-[10px] font-bold text-[#B4F02E]">
                {proteinGoal}g protein
              </span>
              <span className="rounded-lg bg-amber-500/15 px-2 py-0.5 text-[10px] font-bold text-amber-300">
                {intervalDays}d measurements
              </span>
            </div>
          </div>
        </div>
        {onNavigate && (
          <button
            type="button"
            onClick={() => onNavigate('about')}
            className="btn-secondary shrink-0 text-xs"
          >
            <Info className="h-3.5 w-3.5" />
            <span>
              About <BrandName />
            </span>
          </button>
        )}
      </div>

      <ErrorBanner message={error} onDismiss={() => setError('')} />

      {savedMsg && (
        <div className="flex items-center gap-2 rounded-2xl border border-[#B4F02E]/30 bg-[#B4F02E]/10 px-4 py-2.5 text-sm font-medium text-[#B4F02E]">
          <CheckCircle2 className="h-4 w-4" />
          {savedMsg}
        </div>
      )}

      <form onSubmit={handleSubmit} className="card space-y-4">
        <h2 className="text-sm font-bold">Personal Goals &amp; Preferences</h2>

        <div>
          <label className="mb-1 block text-xs font-medium text-slate-500 dark:text-slate-300">
            Full Name
          </label>
          <input
            type="text"
            required
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            className="input-field"
          />
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-500 dark:text-slate-300">
              Daily Step Goal
            </label>
            <input
              type="number"
              min={500}
              max={100000}
              required
              value={stepGoal}
              onChange={(e) => setStepGoal(e.target.value)}
              className="input-field"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-500 dark:text-slate-300">
              Measurement Interval (Days)
            </label>
            <input
              type="number"
              min={1}
              max={90}
              required
              value={intervalDays}
              onChange={(e) => setIntervalDays(e.target.value)}
              className="input-field"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-500 dark:text-slate-300">
              Daily Calorie Goal (kcal)
            </label>
            <input
              type="number"
              min={500}
              max={10000}
              required
              value={calorieGoal}
              onChange={(e) => setCalorieGoal(e.target.value)}
              className="input-field"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-500 dark:text-slate-300">
              Daily Protein Goal (g)
            </label>
            <input
              type="number"
              min={10}
              max={600}
              required
              value={proteinGoal}
              onChange={(e) => setProteinGoal(e.target.value)}
              className="input-field"
            />
          </div>
        </div>

        <div>
          <label className="mb-2 block text-xs font-medium text-slate-500 dark:text-slate-300">
            Color Theme
          </label>
          <div className="grid gap-2.5 sm:grid-cols-2">
            {[
              {
                id: 'dark',
                name: 'Obsidian Volt',
                desc: 'Dark obsidian + electric purple & volt lime',
                swatch: 'linear-gradient(135deg, #7C3AED 0%, #B4F02E 100%)',
              },
              {
                id: 'instagram',
                name: 'Instagram Sunset',
                desc: 'Plum dark + purple, magenta & warm gold',
                swatch: 'linear-gradient(135deg, #833AB4 0%, #E1306C 52%, #FCAF45 100%)',
              },
              {
                id: 'ocean',
                name: 'Ocean Aurora',
                desc: 'Midnight navy + electric cyan & emerald',
                swatch: 'linear-gradient(135deg, #0284C7 0%, #06B6D4 50%, #10B981 100%)',
              },
              {
                id: 'light',
                name: 'Clean Light',
                desc: 'Bright minimal daylight interface',
                swatch: 'linear-gradient(135deg, #E2E8F0 0%, #6366F1 100%)',
              },
            ].map((opt) => {
              const selected = theme === opt.id
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => {
                    setTheme(opt.id)
                    applyTheme(opt.id)
                  }}
                  className={`flex items-center gap-3 rounded-2xl border p-3 text-left transition ${
                    selected
                      ? 'border-violet-500 bg-violet-500/10 ring-2 ring-violet-500/30'
                      : 'border-slate-200 hover:border-slate-300 dark:border-white/10 dark:hover:border-white/25'
                  }`}
                >
                  <span
                    className="h-9 w-9 shrink-0 rounded-xl shadow-md"
                    style={{ background: opt.swatch }}
                  />
                  <div className="min-w-0">
                    <p className="text-xs font-bold">{opt.name}</p>
                    <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                      {opt.desc}
                    </p>
                  </div>
                </button>
              )
            })}
          </div>
        </div>

        <div className="border-t border-slate-200 pt-4 dark:border-white/[0.08]">
          <h3 className="mb-3 text-xs font-bold uppercase tracking-wider text-violet-400">
            AI Coach &amp; Nutrition Preferences (Optional)
          </h3>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-500 dark:text-slate-300">
                Height (cm, optional)
              </label>
              <input
                type="number"
                step="0.5"
                min="100"
                max="250"
                value={heightCm}
                onChange={(e) => setHeightCm(e.target.value)}
                placeholder="e.g. 175"
                className="input-field"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-500 dark:text-slate-300">
                Target Weight (kg, optional)
              </label>
              <input
                type="number"
                step="0.1"
                min="25"
                max="350"
                value={targetWeight}
                onChange={(e) => setTargetWeight(e.target.value)}
                placeholder="e.g. 74.0"
                className="input-field"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-500 dark:text-slate-300">
                Gender (for Body Fat)
              </label>
              <select
                value={gender}
                onChange={(e) => setGender(e.target.value)}
                className="input-field"
              >
                <option value="male">Male</option>
                <option value="female">Female</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-500 dark:text-slate-300">
                Age (Years, optional)
              </label>
              <input
                type="number"
                min="10"
                max="120"
                value={age}
                onChange={(e) => setAge(e.target.value)}
                placeholder="e.g. 28"
                className="input-field"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-500 dark:text-slate-300">
                Training Mode
              </label>
              <select
                value={trainingMode}
                onChange={(e) => setTrainingMode(e.target.value)}
                className="input-field"
              >
                <option value="both">Gym &amp; Home</option>
                <option value="gym">Gym Only</option>
                <option value="home">Home / No-Gym</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-500 dark:text-slate-300">
                Weekly Workout Target (Days)
              </label>
              <input
                type="number"
                min={1}
                max={7}
                required
                value={weeklyWorkoutGoal}
                onChange={(e) => setWeeklyWorkoutGoal(e.target.value)}
                className="input-field"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-500 dark:text-slate-300">
                Fitness Goal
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
              <label className="mb-1 block text-xs font-medium text-slate-500 dark:text-slate-300">
                Activity Level
              </label>
              <select
                value={activityLevel}
                onChange={(e) => setActivityLevel(e.target.value)}
                className="input-field"
              >
                <option value="sedentary">Sedentary</option>
                <option value="light">Light</option>
                <option value="moderate">Moderate</option>
                <option value="active">Active</option>
                <option value="very_active">Very Active</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-500 dark:text-slate-300">
                Dietary Preference
              </label>
              <select
                value={dietaryPreference}
                onChange={(e) => setDietaryPreference(e.target.value)}
                className="input-field"
              >
                <option value="omnivore">Omnivore</option>
                <option value="vegetarian">Vegetarian</option>
                <option value="eggetarian">Eggetarian</option>
                <option value="vegan">Vegan</option>
                <option value="pescatarian">Pescatarian</option>
                <option value="high_protein">High Protein</option>
              </select>
            </div>
          </div>

          <label className="mt-3 flex items-center gap-2 text-xs text-slate-500 dark:text-slate-300">
            <input
              type="checkbox"
              checked={aiEnabled}
              onChange={(e) => setAiEnabled(e.target.checked)}
              className="rounded border-slate-600 bg-transparent text-[#B4F02E] focus:ring-[#B4F02E]"
            />
            Enable optional AI Intelligence Insights &amp; Scheduled Reports
          </label>
        </div>

        <button type="submit" disabled={saving} className="btn-volt">
          <Save className="h-4 w-4" />
          {saving ? 'Saving...' : 'Save Settings'}
        </button>
      </form>

      {/* Change Password Card */}
      <form onSubmit={handleChangePassword} className="card space-y-4">
        <div className="flex items-center gap-2">
          <KeyRound className="h-4 w-4 text-violet-400" />
          <h2 className="text-sm font-bold">Change Password</h2>
        </div>

        {passMsg && (
          <div className="flex items-center gap-2 rounded-2xl border border-[#B4F02E]/30 bg-[#B4F02E]/10 px-4 py-2 text-xs font-medium text-[#B4F02E]">
            <CheckCircle2 className="h-4 w-4" />
            {passMsg}
          </div>
        )}

        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-500 dark:text-slate-300">
              Current Password
            </label>
            <input
              type="password"
              required
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              className="input-field"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-500 dark:text-slate-300">
              New Password (min 6 chars)
            </label>
            <input
              type="password"
              required
              minLength={6}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              className="input-field"
            />
          </div>
        </div>

        <button type="submit" disabled={changingPass} className="btn-secondary text-xs">
          <KeyRound className="h-3.5 w-3.5" />
          {changingPass ? 'Updating...' : 'Update Password'}
        </button>
      </form>
    </div>
  )
}
