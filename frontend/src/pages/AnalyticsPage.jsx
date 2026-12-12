import { useCallback, useEffect, useState } from 'react'
import { Activity, BarChart3, ChevronLeft, ChevronRight, Dumbbell, Flame, Ruler, Scale } from 'lucide-react'
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { apiRequest, formatShortDate, todayISO } from '../lib/api'
import { EmptyState, ErrorBanner, LoadingSpinner, ProgressRing } from '../components/UIStates'

function daysAgoISO(days) {
  const d = new Date()
  d.setDate(d.getDate() - days)
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

const TOOLTIP_STYLE = {
  backgroundColor: '#14151E',
  border: '1px solid rgba(255,255,255,0.1)',
  borderRadius: '12px',
  color: '#fff',
}

export default function AnalyticsPage() {
  const [subTab, setSubTab] = useState('overview') // overview | workouts | body
  const [startDate, setStartDate] = useState(daysAgoISO(89))
  const [endDate, setEndDate] = useState(todayISO())
  const [exerciseId, setExerciseId] = useState('')
  const [muscleSetsMode, setMuscleSetsMode] = useState('by_week') // by_week | by_muscle
  const [selectedWeek, setSelectedWeek] = useState('')
  const [selectedMuscle, setSelectedMuscle] = useState('')
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const loadAnalytics = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const res = await apiRequest('/api/analytics/overview', {
        params: {
          start_date: startDate,
          end_date: endDate,
          exercise_id: exerciseId || undefined,
        },
      })
      setData(res)
      if (!exerciseId && res.selected_exercise?.id) {
        setExerciseId(String(res.selected_exercise.id))
      }
      if (res.weekly_muscle_sets?.length > 0) {
        setSelectedWeek((prev) =>
          prev && res.weekly_muscle_sets.some((w) => w.week === prev)
            ? prev
            : res.weekly_muscle_sets[res.weekly_muscle_sets.length - 1].week
        )
      }
      if (res.muscle_group_frequency?.length > 0) {
        setSelectedMuscle((prev) =>
          prev && res.muscle_group_frequency.some((m) => m.muscle_group === prev)
            ? prev
            : res.muscle_group_frequency[0].muscle_group
        )
      }
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }, [startDate, endDate, exerciseId])

  useEffect(() => {
    loadAnalytics()
  }, [loadAnalytics])

  if (loading && !data) return <LoadingSpinner label="Loading progress..." />

  const weightPoints = (data?.measurements_trend || []).filter((m) => m.weight_kg != null)
  const bodyFatPoints = (data?.measurements_trend || []).filter((m) => m.body_fat_pct != null)
  const totalSessions = (data?.workout_frequency_weekly || []).reduce(
    (sum, w) => sum + w.sessions,
    0
  )
  const totalVolume = (data?.workout_frequency_weekly || []).reduce((sum, w) => sum + w.volume, 0)
  const avgCalories =
    data?.nutrition_daily?.length > 0
      ? Math.round(
          data.nutrition_daily.reduce((s, d) => s + d.calories, 0) / data.nutrition_daily.length
        )
      : 0

  const weeklyMuscleData = data?.weekly_muscle_sets || []
  const activeWeekObj =
    weeklyMuscleData.find((w) => w.week === selectedWeek) ||
    weeklyMuscleData[weeklyMuscleData.length - 1] ||
    null
  const allLoggedMuscles = (data?.muscle_group_frequency || []).map((m) => m.muscle_group)
  const activeMuscleName = selectedMuscle || allLoggedMuscles[0] || ''
  const selectedMuscleWeeklySeries = activeMuscleName
    ? weeklyMuscleData.map((w) => {
        const match = (w.muscles || []).find((m) => m.muscle_group === activeMuscleName)
        return {
          week: w.week,
          week_end: w.week_end,
          sets: match?.sets || 0,
          reps: match?.reps || 0,
          volume: match?.volume || 0,
        }
      })
    : []

  return (
    <div className="space-y-6">
      {/* Header + Segmented Pill Tabs matching Progress screen */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-extrabold tracking-tight sm:text-2xl">Progress</h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Real analytics across workouts, steps, body measurements &amp; nutrition.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {[
            ['30D', 29],
            ['90D', 89],
            ['1Y', 364],
          ].map(([label, days]) => (
            <button
              key={label}
              type="button"
              onClick={() => {
                setStartDate(daysAgoISO(days))
                setEndDate(todayISO())
              }}
              className="btn-secondary !px-2.5 !py-1.5 text-xs"
            >
              {label}
            </button>
          ))}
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
      </div>

      {/* Segmented Pill Bar: Overview | Workouts | Body Stats */}
      <div className="inline-flex rounded-2xl border border-slate-200 bg-white p-1 dark:border-white/[0.08] dark:bg-[#14151E]">
        {[
          ['overview', 'Overview'],
          ['workouts', 'Workouts'],
          ['body', 'Body Stats & Diet'],
        ].map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setSubTab(id)}
            className={`rounded-xl px-4 py-1.5 text-xs font-bold transition ${
              subTab === id
                ? 'bg-violet-600 text-white shadow'
                : 'text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      <ErrorBanner message={error} onDismiss={() => setError('')} />

      {/* Top Summary Strip (matching Progress sparkline + goal progress cards) */}
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="card flex items-center justify-between">
          <div>
            <p className="text-xs text-slate-400">Workouts in Range</p>
            <p className="mt-1 text-2xl font-extrabold">{totalSessions}</p>
            <p className="text-xs text-violet-400">
              {Math.round(totalVolume).toLocaleString()} kg lifted
            </p>
          </div>
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-violet-500/15 text-violet-400">
            <Dumbbell className="h-5 w-5" />
          </div>
        </div>

        <div className="card flex items-center justify-between">
          <div>
            <p className="text-xs text-slate-400">Avg Daily Calories</p>
            <p className="mt-1 text-2xl font-extrabold">{avgCalories.toLocaleString()} kcal</p>
            <p className="text-xs text-[#B4F02E]">
              {data?.nutrition_daily?.length || 0} logged days
            </p>
          </div>
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#B4F02E]/15 text-[#B4F02E]">
            <Flame className="h-5 w-5" />
          </div>
        </div>

        <div className="card flex items-center justify-between">
          <div>
            <p className="text-xs text-slate-400">Measurement Check-Ins</p>
            <p className="mt-1 text-2xl font-extrabold">
              {data?.measurements_trend?.length || 0}
            </p>
            <p className="text-xs text-slate-400">
              {weightPoints.length > 0
                ? `Latest ${weightPoints[weightPoints.length - 1].weight_kg} kg`
                : 'No weight logged'}
            </p>
          </div>
          <ProgressRing
            percent={Math.min(100, (totalSessions / 12) * 100)}
            size={60}
            strokeWidth={6}
            color="volt"
            centerTop={`${totalSessions}`}
          />
        </div>
      </div>

      {/* Charts Grid */}
      <div className="grid gap-6 lg:grid-cols-2">
        {(subTab === 'overview' || subTab === 'workouts') && (
          <>
            <div className="card">
              <h2 className="mb-3 text-sm font-bold">Workout Frequency (Sessions / Week)</h2>
              {data?.workout_frequency_weekly?.length > 0 ? (
                <div className="h-60">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={data.workout_frequency_weekly}>
                      <CartesianGrid strokeDasharray="3 3" strokeOpacity={0.12} />
                      <XAxis dataKey="week" tickFormatter={formatShortDate} fontSize={11} stroke="#94a3b8" />
                      <YAxis allowDecimals={false} fontSize={11} stroke="#94a3b8" />
                      <Tooltip
                        cursor={false}
                        labelFormatter={(v) => `Week of ${formatShortDate(v)}`}
                        contentStyle={TOOLTIP_STYLE}
                      />
                      <Legend />
                      <Bar
                        dataKey="sessions"
                        name="Training Sessions"
                        fill="#8B5CF6"
                        radius={[8, 8, 0, 0]}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              ) : (
                <EmptyState
                  icon={BarChart3}
                  title="No workout sessions in range"
                  description="Log workouts to track weekly training consistency."
                />
              )}
            </div>

            <div className="card space-y-3">
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <h2 className="text-sm font-bold">Exercise Strength &amp; Volume</h2>
                  {data?.selected_exercise && (
                    <p className="text-[11px] text-slate-400">
                      PR Weight: <strong className="text-[#B4F02E]">{data.personal_best_weight} kg</strong>
                    </p>
                  )}
                </div>
                {data?.logged_exercises?.length > 0 && (
                  <select
                    value={exerciseId}
                    onChange={(e) => setExerciseId(e.target.value)}
                    className="input-field !w-auto !py-1.5 text-xs"
                  >
                    {data.logged_exercises.map((ex) => (
                      <option key={ex.id} value={ex.id}>
                        {ex.name} ({ex.muscle_group})
                      </option>
                    ))}
                  </select>
                )}
              </div>

              {data?.exercise_progression?.length > 0 ? (
                <div className="h-56">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={data.exercise_progression}>
                      <CartesianGrid strokeDasharray="3 3" strokeOpacity={0.12} />
                      <XAxis dataKey="date" tickFormatter={formatShortDate} fontSize={11} stroke="#94a3b8" />
                      <YAxis yAxisId="left" fontSize={11} unit=" kg" stroke="#94a3b8" />
                      <YAxis yAxisId="right" orientation="right" fontSize={11} stroke="#94a3b8" />
                      <Tooltip
                        cursor={{ stroke: 'rgba(139, 92, 246, 0.35)', strokeWidth: 1 }}
                        labelFormatter={formatShortDate}
                        contentStyle={TOOLTIP_STYLE}
                      />
                      <Legend />
                      <Line
                        yAxisId="left"
                        type="monotone"
                        dataKey="max_weight"
                        name="Max Weight (kg)"
                        stroke="#8B5CF6"
                        strokeWidth={2.5}
                      />
                      <Line
                        yAxisId="left"
                        type="monotone"
                        dataKey="estimated_1rm"
                        name="Est. 1RM (kg)"
                        stroke="#B4F02E"
                        strokeWidth={2.5}
                      />
                      <Line
                        yAxisId="right"
                        type="monotone"
                        dataKey="total_volume"
                        name="Volume (kg)"
                        stroke="#F59E0B"
                        strokeWidth={2}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              ) : (
                <EmptyState
                  icon={Dumbbell}
                  title="No exercise progression yet"
                  description="Log gym workouts to chart max weight, estimated 1RM, and volume."
                />
              )}
            </div>

            <div className="card">
              <h2 className="mb-3 text-sm font-bold">Muscle-Group Training Frequency</h2>
              {data?.muscle_group_frequency?.length > 0 ? (
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={data.muscle_group_frequency} layout="vertical">
                      <CartesianGrid strokeDasharray="3 3" strokeOpacity={0.12} />
                      <XAxis type="number" allowDecimals={false} fontSize={11} stroke="#94a3b8" />
                      <YAxis
                        dataKey="muscle_group"
                        type="category"
                        width={90}
                        interval={0}
                        fontSize={11}
                        stroke="#94a3b8"
                      />
                      <Tooltip cursor={false} contentStyle={TOOLTIP_STYLE} />
                      <Legend />
                      <Bar
                        dataKey="sessions"
                        name="Sessions Trained"
                        fill="#B4F02E"
                        radius={[0, 6, 6, 0]}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              ) : (
                <EmptyState
                  icon={Dumbbell}
                  title="No muscle-group distribution yet"
                  description="Record workouts to see how often each muscle group is trained."
                />
              )}
            </div>

            <div className="card space-y-3">
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <h2 className="text-sm font-bold">Weekly Sets per Muscle Group</h2>
                  <p className="text-[11px] text-slate-400">
                    {muscleSetsMode === 'by_week' && activeWeekObj
                      ? `${formatShortDate(activeWeekObj.week)} – ${formatShortDate(activeWeekObj.week_end)} · ${activeWeekObj.total_sets} total sets`
                      : activeMuscleName
                        ? `${activeMuscleName} weekly sets · target 10–20 sets/wk`
                        : 'Track total sets per muscle per week'}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <div className="inline-flex rounded-xl border border-slate-200 bg-slate-100 p-0.5 dark:border-white/[0.08] dark:bg-[#0D0E14]">
                    {[
                      ['by_week', 'By Week'],
                      ['by_muscle', 'By Muscle'],
                    ].map(([mode, label]) => (
                      <button
                        key={mode}
                        type="button"
                        onClick={() => setMuscleSetsMode(mode)}
                        className={`rounded-lg px-2.5 py-1 text-[11px] font-bold transition ${
                          muscleSetsMode === mode
                            ? 'bg-violet-600 text-white'
                            : 'text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>

                  {muscleSetsMode === 'by_week' && weeklyMuscleData.length > 0 && (() => {
                    const idx = weeklyMuscleData.findIndex((w) => w.week === activeWeekObj?.week)
                    return (
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          disabled={idx <= 0}
                          onClick={() => idx > 0 && setSelectedWeek(weeklyMuscleData[idx - 1].week)}
                          title="Previous Week"
                          className="btn-secondary !px-1.5 !py-1 text-xs disabled:opacity-40"
                        >
                          <ChevronLeft className="h-3.5 w-3.5" />
                        </button>
                        <select
                          value={activeWeekObj?.week || ''}
                          onChange={(e) => setSelectedWeek(e.target.value)}
                          className="input-field !w-auto !py-1 text-xs"
                        >
                          {[...weeklyMuscleData].reverse().map((w) => (
                            <option key={w.week} value={w.week}>
                              {formatShortDate(w.week)} – {formatShortDate(w.week_end)}
                            </option>
                          ))}
                        </select>
                        <button
                          type="button"
                          disabled={idx < 0 || idx >= weeklyMuscleData.length - 1}
                          onClick={() =>
                            idx < weeklyMuscleData.length - 1 &&
                            setSelectedWeek(weeklyMuscleData[idx + 1].week)
                          }
                          title="Next Week"
                          className="btn-secondary !px-1.5 !py-1 text-xs disabled:opacity-40"
                        >
                          <ChevronRight className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    )
                  })()}

                  {muscleSetsMode === 'by_muscle' && allLoggedMuscles.length > 0 && (
                    <select
                      value={activeMuscleName}
                      onChange={(e) => setSelectedMuscle(e.target.value)}
                      className="input-field !w-auto !py-1 text-xs"
                    >
                      {allLoggedMuscles.map((mg) => (
                        <option key={mg} value={mg}>
                          {mg}
                        </option>
                      ))}
                    </select>
                  )}
                </div>
              </div>

              {weeklyMuscleData.length > 0 ? (
                muscleSetsMode === 'by_week' ? (
                  <div className="h-64">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={activeWeekObj?.muscles || []} layout="vertical">
                        <CartesianGrid strokeDasharray="3 3" strokeOpacity={0.12} />
                        <XAxis type="number" allowDecimals={false} fontSize={11} stroke="#94a3b8" />
                        <YAxis
                          dataKey="muscle_group"
                          type="category"
                          width={90}
                          interval={0}
                          fontSize={11}
                          stroke="#94a3b8"
                        />
                        <Tooltip
                          cursor={false}
                          content={({ active, payload }) => {
                            if (!active || !payload?.length) return null
                            const item = payload[0].payload
                            return (
                              <div className="rounded-xl border border-white/10 bg-[#14151E] px-3 py-2 text-xs text-white shadow-lg">
                                <p className="font-bold text-slate-200">{item.muscle_group}</p>
                                <p className="mt-1 font-semibold text-violet-300">{item.sets} sets</p>
                                <p className="text-[11px] text-[#B4F02E]">{item.reps} total reps</p>
                                <p className="text-[11px] text-slate-400">
                                  {Number(item.volume || 0).toLocaleString()} kg volume
                                </p>
                              </div>
                            )
                          }}
                        />
                        <Bar dataKey="sets" name="Sets Done" fill="#8B5CF6" radius={[0, 6, 6, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                ) : (
                  <div className="h-60">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={selectedMuscleWeeklySeries}>
                        <CartesianGrid strokeDasharray="3 3" strokeOpacity={0.12} />
                        <XAxis dataKey="week" tickFormatter={formatShortDate} fontSize={11} stroke="#94a3b8" />
                        <YAxis allowDecimals={false} fontSize={11} stroke="#94a3b8" />
                        <Tooltip
                          cursor={false}
                          content={({ active, payload }) => {
                            if (!active || !payload?.length) return null
                            const item = payload[0].payload
                            return (
                              <div className="rounded-xl border border-white/10 bg-[#14151E] px-3 py-2 text-xs text-white shadow-lg">
                                <p className="font-bold text-slate-200">
                                  {formatShortDate(item.week)} – {formatShortDate(item.week_end)}
                                </p>
                                <p className="mt-1 font-semibold text-[#B4F02E]">
                                  {item.sets} sets ({activeMuscleName})
                                </p>
                                <p className="text-[11px] text-violet-300">{item.reps} reps</p>
                                <p className="text-[11px] text-slate-400">
                                  {Number(item.volume || 0).toLocaleString()} kg volume
                                </p>
                              </div>
                            )
                          }}
                        />
                        <ReferenceLine
                          y={10}
                          stroke="#B4F02E"
                          strokeDasharray="4 4"
                          label={{
                            value: '10 sets',
                            position: 'insideTopRight',
                            fontSize: 10,
                            fill: '#B4F02E',
                          }}
                        />
                        <Bar
                          dataKey="sets"
                          name={`${activeMuscleName} Sets`}
                          fill="#B4F02E"
                          radius={[6, 6, 0, 0]}
                        />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                )
              ) : (
                <EmptyState
                  icon={Dumbbell}
                  title="No weekly muscle sets yet"
                  description="Log sets in Workouts to track weekly volume per muscle group."
                />
              )}
            </div>
          </>
        )}

        {(subTab === 'overview' || subTab === 'body') && (
          <>
            <div className="card">
              <h2 className="mb-3 text-sm font-bold">Steps: Daily Trend</h2>
              {data?.steps_daily?.length > 0 ? (
                <div className="h-60">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={data.steps_daily}>
                      <CartesianGrid strokeDasharray="3 3" strokeOpacity={0.12} />
                      <XAxis dataKey="date" tickFormatter={formatShortDate} fontSize={11} stroke="#94a3b8" />
                      <YAxis fontSize={11} stroke="#94a3b8" />
                      <Tooltip cursor={false} labelFormatter={formatShortDate} contentStyle={TOOLTIP_STYLE} />
                      <Legend />
                      <Bar dataKey="steps" name="Daily Steps" fill="#8B5CF6" radius={[6, 6, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              ) : (
                <EmptyState
                  icon={Activity}
                  title="No step data in this date range"
                  description="Log daily steps to view daily, weekly, and monthly trends."
                />
              )}
            </div>

            <div className="card">
              <h2 className="mb-3 text-sm font-bold">Body Measurements Trend (cm)</h2>
              {data?.measurements_trend?.length > 0 ? (
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={data.measurements_trend}>
                      <CartesianGrid strokeDasharray="3 3" strokeOpacity={0.12} />
                      <XAxis dataKey="date" tickFormatter={formatShortDate} fontSize={11} stroke="#94a3b8" />
                      <YAxis domain={['auto', 'auto']} fontSize={11} unit=" cm" stroke="#94a3b8" />
                      <Tooltip
                        cursor={{ stroke: 'rgba(139, 92, 246, 0.35)', strokeWidth: 1 }}
                        labelFormatter={formatShortDate}
                        contentStyle={TOOLTIP_STYLE}
                      />
                      <Legend />
                      <Line type="monotone" dataKey="chest_cm" name="Chest" stroke="#8B5CF6" strokeWidth={2} connectNulls />
                      <Line type="monotone" dataKey="waist_cm" name="Waist" stroke="#F59E0B" strokeWidth={2} connectNulls />
                      <Line type="monotone" dataKey="biceps_normal_cm" name="Biceps (N)" stroke="#38BDF8" strokeWidth={2} connectNulls />
                      <Line type="monotone" dataKey="biceps_pumped_cm" name="Biceps (P)" stroke="#B4F02E" strokeWidth={2} connectNulls />
                      <Line type="monotone" dataKey="thigh_cm" name="Thigh" stroke="#EC4899" strokeWidth={2} connectNulls />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              ) : (
                <EmptyState
                  icon={Ruler}
                  title="No measurement records in range"
                  description="Add body measurements every 15 days to track long-term growth."
                />
              )}
            </div>

            <div className="card">
              <h2 className="mb-3 text-sm font-bold">Body Weight Progression (kg)</h2>
              {weightPoints.length > 0 ? (
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={weightPoints}>
                      <CartesianGrid strokeDasharray="3 3" strokeOpacity={0.12} />
                      <XAxis dataKey="date" tickFormatter={formatShortDate} fontSize={11} stroke="#94a3b8" />
                      <YAxis domain={['auto', 'auto']} fontSize={11} unit=" kg" stroke="#94a3b8" />
                      <Tooltip
                        cursor={{ stroke: 'rgba(139, 92, 246, 0.35)', strokeWidth: 1 }}
                        labelFormatter={formatShortDate}
                        contentStyle={TOOLTIP_STYLE}
                      />
                      <Legend />
                      <Line
                        type="monotone"
                        dataKey="weight_kg"
                        name="Body Weight (kg)"
                        stroke="#B4F02E"
                        strokeWidth={2.5}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              ) : (
                <EmptyState
                  icon={Scale}
                  title="No body weight entries in range"
                  description="Enter your optional body weight in Measurements to chart weight changes."
                />
              )}
            </div>

            <div className="card">
              <h2 className="mb-3 text-sm font-bold">Body Fat % Progression</h2>
              {bodyFatPoints.length > 0 ? (
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={bodyFatPoints}>
                      <CartesianGrid strokeDasharray="3 3" strokeOpacity={0.12} />
                      <XAxis dataKey="date" tickFormatter={formatShortDate} fontSize={11} stroke="#94a3b8" />
                      <YAxis domain={['auto', 'auto']} fontSize={11} unit="%" stroke="#94a3b8" />
                      <Tooltip
                        cursor={{ stroke: 'rgba(139, 92, 246, 0.35)', strokeWidth: 1 }}
                        labelFormatter={formatShortDate}
                        contentStyle={TOOLTIP_STYLE}
                      />
                      <Legend />
                      <Line
                        type="monotone"
                        dataKey="body_fat_pct"
                        name="Body Fat (%)"
                        stroke="#38BDF8"
                        strokeWidth={2.5}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              ) : (
                <EmptyState
                  icon={Ruler}
                  title="No body fat readings in range"
                  description="Use the Body Fat Meter on the Body tab to track body fat % over time."
                />
              )}
            </div>

            <div className="card">
              <h2 className="mb-3 text-sm font-bold">Nutrition: Daily Calories &amp; Protein</h2>
              {data?.nutrition_daily?.length > 0 ? (
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={data.nutrition_daily}>
                      <CartesianGrid strokeDasharray="3 3" strokeOpacity={0.12} />
                      <XAxis dataKey="date" tickFormatter={formatShortDate} fontSize={11} stroke="#94a3b8" />
                      <YAxis fontSize={11} stroke="#94a3b8" />
                      <Tooltip
                        cursor={{ stroke: 'rgba(139, 92, 246, 0.35)', strokeWidth: 1 }}
                        labelFormatter={formatShortDate}
                        contentStyle={TOOLTIP_STYLE}
                      />
                      <Legend />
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
                  title="No nutrition logs in range"
                  description="Log meals in Nutrition to inspect calorie and protein intake."
                />
              )}
            </div>
          </>
        )}
      </div>
    </div>
  )
}
