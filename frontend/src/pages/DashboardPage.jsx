import { useCallback, useEffect, useState } from 'react'
import {
  Activity,
  BarChart3,
  Calendar,
  Dumbbell,
  Flame,
  Footprints,
  Ruler,
  Scale,
  Sparkles,
  Target,
  Utensils,
} from 'lucide-react'
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { useAuth } from '../context/AuthContext'
import { apiRequest, formatShortDate, todayISO } from '../lib/api'
import { EmptyState, ErrorBanner, LoadingSpinner, ProgressRing } from '../components/UIStates'

const GOAL_LABELS = {
  fat_loss: 'Fat Loss',
  muscle_gain: 'Muscle Gain',
  recomposition: 'Body Recomposition',
  strength: 'Strength Gain',
  endurance: 'Endurance & Fitness',
}

export default function DashboardPage({ onNavigate }) {
  const { user } = useAuth()
  const [range, setRange] = useState('weekly')
  const [startDate, setStartDate] = useState('')
  const [endDate, setEndDate] = useState(todayISO())
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const loadDashboard = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const params = { range }
      if (range === 'custom') {
        if (startDate) params.start_date = startDate
        if (endDate) params.end_date = endDate
      }
      const res = await apiRequest('/api/analytics/dashboard', { params })
      setData(res)
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }, [range, startDate, endDate])

  useEffect(() => {
    loadDashboard()
  }, [loadDashboard])

  if (loading && !data) return <LoadingSpinner label="Loading dashboard..." />

  const firstName = (user?.full_name || 'Athlete').split(' ')[0]
  const stepGoal = data?.goals?.daily_step_goal || 10000
  const todaySteps = data?.steps?.today || 0
  const stepPct = Math.min(100, Math.round((todaySteps / stepGoal) * 100))

  const calGoal = data?.goals?.daily_calorie_goal || 2200
  const protGoal = data?.goals?.daily_protein_goal || 150
  const todayCal = data?.today_nutrition?.calories || 0
  const todayProt = data?.today_nutrition?.protein_g || 0

  const latestMeas = data?.measurements?.latest
  const todayWorkout = data?.today_workout
  const recentWorkout = data?.recent_workouts?.[0]

  // Real progress percentage: step goal days hit in selected range (or today's step %)
  const daysWithSteps = data?.overall_progress?.days_with_steps || 0
  const goalDaysHit = data?.overall_progress?.step_goal_days_hit || 0
  const progressPct =
    daysWithSteps > 0 ? Math.round((goalDaysHit / daysWithSteps) * 100) : stepPct

  return (
    <div className="space-y-6">
      {/* Greeting Header + Range Filter */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Hey, {firstName} 👋
          </p>
          <h1 className="mt-0.5 text-2xl font-extrabold tracking-tight sm:text-3xl">
            Ready to crush your{' '}
            <span className="bg-gradient-to-r from-violet-400 to-[#B4F02E] bg-clip-text text-transparent">
              goals?
            </span>
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-2xl border border-slate-200 bg-white p-1 dark:border-white/[0.08] dark:bg-[#14151E]">
            {['weekly', 'monthly', 'custom'].map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => setRange(mode)}
                className={`rounded-xl px-3 py-1.5 text-xs font-semibold capitalize transition ${
                  range === mode
                    ? 'bg-violet-600 text-white shadow-sm'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
                }`}
              >
                {mode}
              </button>
            ))}
          </div>
          {range === 'custom' && (
            <div className="flex items-center gap-1.5">
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="input-field !w-auto !py-1.5 text-xs"
              />
              <span className="text-xs text-slate-400">to</span>
              <input
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="input-field !w-auto !py-1.5 text-xs"
              />
            </div>
          )}
        </div>
      </div>

      <ErrorBanner message={error} onDismiss={() => setError('')} />

      {/* Hero Row: Progress Ring + Calories & Active Steps Mini-Cards (matching screen 1) */}
      <div className="grid gap-4 lg:grid-cols-12">
        {/* Progress Ring Card */}
        <div className="card flex items-center justify-between gap-4 lg:col-span-5">
          <div className="space-y-1.5">
            <span className="inline-flex items-center gap-1 rounded-full bg-violet-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-violet-500 dark:text-violet-300">
              <Sparkles className="h-3 w-3" /> {range === 'weekly' ? 'This Week' : 'Selected Range'}
            </span>
            <h2 className="text-base font-bold">Goal Consistency</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {daysWithSteps > 0
                ? `${goalDaysHit} of ${daysWithSteps} logged days hit step goal`
                : 'Log daily steps to track goal streak'}
            </p>
            <div className="pt-1 text-xs text-slate-500 dark:text-slate-400">
              Workouts:{' '}
              <strong className="text-slate-900 dark:text-white">
                {data?.overall_progress?.workouts_in_range || 0}
              </strong>{' '}
              · Volume:{' '}
              <strong className="text-[#B4F02E]">
                {(data?.overall_progress?.volume_in_range || 0).toLocaleString()} kg
              </strong>
            </div>
          </div>

          <ProgressRing
            percent={progressPct}
            size={112}
            strokeWidth={11}
            color="purple"
            centerTop={`${progressPct}%`}
            centerBottom={daysWithSteps > 0 ? `${goalDaysHit}/${daysWithSteps}d` : 'Today'}
          />
        </div>

        {/* Stacked Right Metric Tiles (Calories + Steps) */}
        <div className="grid gap-4 sm:grid-cols-2 lg:col-span-7">
          <div className="card flex flex-col justify-between">
            <div className="flex items-center gap-2.5">
              <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-amber-500/15 text-amber-400">
                <Flame className="h-5 w-5" />
              </div>
              <div>
                <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  Calories Today
                </p>
                <p className="text-xl font-extrabold">
                  {todayCal.toLocaleString()}{' '}
                  <span className="text-xs font-medium text-slate-400">/ {calGoal}</span>
                </p>
              </div>
            </div>
            <div className="mt-3 flex items-center justify-between text-xs">
              <span className="font-semibold text-emerald-500 dark:text-[#B4F02E]">
                Protein: {todayProt}g / {protGoal}g
              </span>
              <span className="text-slate-400">
                {data?.today_nutrition?.entries_count || 0} items
              </span>
            </div>
          </div>

          <div className="card flex flex-col justify-between">
            <div className="flex items-center gap-2.5">
              <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[#B4F02E]/15 text-[#B4F02E]">
                <Footprints className="h-5 w-5" />
              </div>
              <div>
                <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  Today&apos;s Steps
                </p>
                <p className="text-xl font-extrabold">
                  {todaySteps.toLocaleString()}{' '}
                  <span className="text-xs font-medium text-slate-400">
                    / {stepGoal.toLocaleString()}
                  </span>
                </p>
              </div>
            </div>
            <div className="mt-3 space-y-1.5">
              <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-white/[0.08]">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-violet-500 to-[#B4F02E] transition-all"
                  style={{ width: `${stepPct}%` }}
                />
              </div>
              <div className="flex justify-between text-[11px] text-slate-400">
                <span>Week: {(data?.steps?.weekly_total || 0).toLocaleString()}</span>
                <span>Month: {(data?.steps?.monthly_total || 0).toLocaleString()}</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Today's Workout Blended Hero Banner Card */}
      <div className="relative overflow-hidden rounded-3xl border border-violet-500/30 bg-[#14151E] p-5 text-white shadow-xl sm:p-6">
        <img
          src="/images/hero-athlete.jpg"
          alt="Today's workout banner"
          className="absolute inset-0 h-full w-full object-cover object-[center_20%] opacity-50"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-[#090A0F]/95 via-[#1B1734]/80 to-transparent" />
        <div className="absolute inset-0 bg-gradient-to-t from-[#090A0F]/85 via-transparent to-transparent" />
        <div className="relative z-10 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div className="max-w-lg space-y-2">
            <div className="flex items-center gap-2">
              <span className="rounded-full bg-[#B4F02E] px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#090A0F]">
                Today&apos;s Workout
              </span>
              {todayWorkout?.sessions_count > 0 && (
                <span className="text-xs text-violet-200">
                  {todayWorkout.sessions_count} session logged
                </span>
              )}
            </div>

            {todayWorkout?.sessions_count > 0 ? (
              <>
                <h2 className="text-2xl font-extrabold tracking-tight">
                  {todayWorkout.muscle_groups.join(', ') || 'Gym Session'}
                </h2>
                <p className="text-xs text-slate-300">
                  {todayWorkout.exercises_count} Exercises · {todayWorkout.total_sets} Sets ·{' '}
                  <strong className="text-[#B4F02E]">
                    {todayWorkout.total_volume.toLocaleString()} kg volume
                  </strong>
                </p>
              </>
            ) : (
              <>
                <h2 className="text-2xl font-extrabold tracking-tight">
                  {recentWorkout ? `Next Up after ${recentWorkout.title}` : 'Ready to Train?'}
                </h2>
                <p className="text-xs text-slate-300">
                  Log your sets, reps, and weights in seconds from the exercise library.
                </p>
              </>
            )}

            <div className="pt-2">
              <button
                type="button"
                onClick={() => onNavigate('workouts')}
                className="btn-primary !rounded-2xl !px-5"
              >
                <Dumbbell className="h-4 w-4 text-[#B4F02E]" />
                {todayWorkout?.sessions_count > 0 ? 'Add / View Workout' : 'Start Workout'}
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Logged-in User's Personal Goals Card */}
      <div className="card space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <div className="theme-brand-badge flex h-8 w-8 items-center justify-center rounded-xl">
              <Target className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-sm font-bold">My Goals</h2>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Your active targets for steps, nutrition, workouts &amp; check-ins
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('settings')}
            className="text-xs font-semibold text-violet-400 hover:underline"
          >
            Edit Goals
          </button>
        </div>

        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-6">
          <div className="card-inner">
            <p className="text-[10px] text-slate-500 dark:text-slate-400">Focus</p>
            <p className="mt-0.5 truncate text-xs font-extrabold text-[#B4F02E]">
              {GOAL_LABELS[user?.fitness_goal] || 'Body Recomposition'}
            </p>
          </div>
          <div className="card-inner">
            <p className="text-[10px] text-slate-500 dark:text-slate-400">Daily Steps Target</p>
            <p className="mt-0.5 text-xs font-extrabold">{stepGoal.toLocaleString()} steps</p>
          </div>
          <div className="card-inner">
            <p className="text-[10px] text-slate-500 dark:text-slate-400">Protein Target</p>
            <p className="mt-0.5 text-xs font-extrabold">{protGoal} g / day</p>
          </div>
          <div className="card-inner">
            <p className="text-[10px] text-slate-500 dark:text-slate-400">Calorie Target</p>
            <p className="mt-0.5 text-xs font-extrabold">{calGoal.toLocaleString()} kcal</p>
          </div>
          <div className="card-inner">
            <p className="text-[10px] text-slate-500 dark:text-slate-400">
              {user?.target_weight_kg != null ? 'Target Weight' : 'Weekly Workouts'}
            </p>
            <p className="mt-0.5 text-xs font-extrabold">
              {user?.target_weight_kg != null
                ? `${user.target_weight_kg} kg`
                : `${user?.weekly_workout_goal || 4} days / wk`}
            </p>
          </div>
          <div className="card-inner">
            <p className="text-[10px] text-slate-500 dark:text-slate-400">Body Check-In</p>
            <p className="mt-0.5 text-xs font-extrabold">
              Every {data?.goals?.measurement_interval_days || user?.measurement_interval_days || 15} days
            </p>
          </div>
        </div>
      </div>

      {/* Quick Access 4-tile grid (matching the 4 colored icon tiles in screen 1) */}
      <div>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-sm font-bold">Quick Access</h2>
          <button
            type="button"
            onClick={() => onNavigate('analytics')}
            className="text-xs font-semibold text-violet-400 hover:underline"
          >
            See all
          </button>
        </div>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {[
            {
              id: 'workouts',
              label: 'Exercises',
              sub: 'Log sets & PRs',
              icon: Dumbbell,
              badge: 'bg-violet-500/20 text-violet-400',
            },
            {
              id: 'diet',
              label: 'Nutrition',
              sub: 'Meals & macros',
              icon: Utensils,
              badge: 'bg-[#B4F02E]/15 text-[#B4F02E]',
            },
            {
              id: 'analytics',
              label: 'Progress',
              sub: 'Charts & trends',
              icon: BarChart3,
              badge: 'bg-amber-500/15 text-amber-400',
            },
            {
              id: 'measurements',
              label: 'Body Stats',
              sub: latestMeas ? `${data.measurements.days_since_last}d ago` : '15-day check-in',
              icon: Ruler,
              badge: 'bg-sky-500/15 text-sky-400',
            },
          ].map((tile) => {
            const Icon = tile.icon
            return (
              <button
                key={tile.id}
                type="button"
                onClick={() => onNavigate(tile.id)}
                className="card flex flex-col items-start gap-2.5 text-left transition hover:-translate-y-0.5 hover:border-violet-500/40"
              >
                <div
                  className={`flex h-10 w-10 items-center justify-center rounded-2xl ${tile.badge}`}
                >
                  <Icon className="h-5 w-5" />
                </div>
                <div>
                  <p className="text-sm font-bold">{tile.label}</p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">{tile.sub}</p>
                </div>
              </button>
            )
          })}
        </div>
      </div>

      {/* Charts & Summaries */}
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="card">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-sm font-bold">Steps in Selected Range</h2>
            <span className="text-xs text-slate-400">
              Avg {(data?.steps?.range_average || 0).toLocaleString()}/day
            </span>
          </div>
          {data?.steps?.series?.length > 0 ? (
            <div className="h-56">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data.steps.series}>
                  <CartesianGrid strokeDasharray="3 3" strokeOpacity={0.12} />
                  <XAxis dataKey="date" tickFormatter={formatShortDate} fontSize={11} stroke="#94a3b8" />
                  <YAxis fontSize={11} stroke="#94a3b8" />
                  <Tooltip
                    cursor={false}
                    labelFormatter={formatShortDate}
                    contentStyle={{
                      backgroundColor: '#14151E',
                      border: '1px solid rgba(255,255,255,0.1)',
                      borderRadius: '12px',
                      color: '#fff',
                    }}
                  />
                  <Bar dataKey="steps" name="Steps" fill="#8B5CF6" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <EmptyState
              icon={Activity}
              title="No steps logged in this range"
              description="Log your daily steps to visualize trends against your goal."
            />
          )}
        </div>

        <div className="card">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-sm font-bold">Calories &amp; Protein Trend</h2>
            <span className="text-xs text-slate-400">
              Avg {data?.overall_progress?.avg_protein_g || 0}g protein/day
            </span>
          </div>
          {data?.nutrition_series?.length > 0 ? (
            <div className="h-56">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={data.nutrition_series}>
                  <CartesianGrid strokeDasharray="3 3" strokeOpacity={0.12} />
                  <XAxis dataKey="date" tickFormatter={formatShortDate} fontSize={11} stroke="#94a3b8" />
                  <YAxis fontSize={11} stroke="#94a3b8" />
                  <Tooltip
                    cursor={{ stroke: 'rgba(139, 92, 246, 0.35)', strokeWidth: 1 }}
                    labelFormatter={formatShortDate}
                    contentStyle={{
                      backgroundColor: '#14151E',
                      border: '1px solid rgba(255,255,255,0.1)',
                      borderRadius: '12px',
                      color: '#fff',
                    }}
                  />
                  <Area
                    type="monotone"
                    dataKey="calories"
                    name="Calories (kcal)"
                    stroke="#8B5CF6"
                    fill="#8B5CF6"
                    fillOpacity={0.22}
                  />
                  <Area
                    type="monotone"
                    dataKey="protein_g"
                    name="Protein (g)"
                    stroke="#B4F02E"
                    fill="#B4F02E"
                    fillOpacity={0.2}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <EmptyState
              icon={Flame}
              title="No nutrition data in this range"
              description="Add meals in Nutrition to see your calorie and protein trends."
            />
          )}
        </div>

        {/* Latest Body Measurements & Weight */}
        <div className="card">
          <div className="mb-3 flex items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 text-sm font-bold">
              <Scale className="h-4 w-4 text-violet-400" /> Latest Measurements &amp; Weight
            </h2>
            <div className="flex items-center gap-2">
              {latestMeas?.body_fat_pct != null && (
                <span className="rounded-full bg-sky-500/15 px-2.5 py-0.5 text-[11px] font-bold text-sky-400">
                  {latestMeas.body_fat_pct}% Body Fat
                </span>
              )}
              <button
                type="button"
                onClick={() => onNavigate('measurements')}
                className="text-xs font-semibold text-violet-400 hover:underline"
              >
                History
              </button>
            </div>
          </div>
          {latestMeas ? (
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
              {[
                ['Weight', latestMeas.weight_kg, 'kg'],
                ['Chest', latestMeas.chest_cm, 'cm'],
                ['Waist', latestMeas.waist_cm, 'cm'],
                ['Biceps (N)', latestMeas.biceps_normal_cm, 'cm'],
                ['Biceps (P)', latestMeas.biceps_pumped_cm, 'cm'],
                ['Thigh', latestMeas.thigh_cm, 'cm'],
              ].map(([label, val, unit]) => (
                <div key={label} className="card-inner">
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">{label}</p>
                  <p className="mt-0.5 text-base font-bold">
                    {val != null ? `${val} ${unit}` : '—'}
                  </p>
                </div>
              ))}
            </div>
          ) : (
            <EmptyState
              icon={Ruler}
              title="No body measurements recorded"
              description="Record your baseline measurements every 15 days to track growth."
            />
          )}
        </div>

        {/* Recent Workouts */}
        <div className="card">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-sm font-bold">
              <Calendar className="h-4 w-4 text-[#B4F02E]" /> Recent Workouts
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('workouts')}
              className="text-xs font-semibold text-violet-400 hover:underline"
            >
              Log Session
            </button>
          </div>
          {data?.recent_workouts?.length > 0 ? (
            <div className="space-y-2.5">
              {data.recent_workouts.map((w) => (
                <div
                  key={w.id}
                  className="card-inner flex items-center justify-between gap-3"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <img
                      src="/images/exercise-thumb.jpg"
                      alt=""
                      className="h-10 w-10 shrink-0 rounded-xl object-cover"
                    />
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold">{w.title}</p>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        {formatShortDate(w.date)} · {w.exercises_count} exercises · {w.total_sets}{' '}
                        sets
                      </p>
                    </div>
                  </div>
                  <span className="shrink-0 rounded-xl bg-[#B4F02E]/15 px-2.5 py-1 text-xs font-bold text-[#B4F02E]">
                    {w.total_volume.toLocaleString()} kg
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <EmptyState
              icon={Dumbbell}
              title="No workouts logged yet"
              description="Record your first gym session to track volume and PRs."
            />
          )}
        </div>
      </div>
    </div>
  )
}
