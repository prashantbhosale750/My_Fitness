import { useCallback, useEffect, useState } from 'react'
import { Activity, Award, Edit2, Footprints, Plus, Trash2 } from 'lucide-react'
import {
  Bar,
  BarChart,
  CartesianGrid,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { useAuth } from '../context/AuthContext'
import { apiRequest, formatShortDate, todayISO } from '../lib/api'
import { EmptyState, ErrorBanner, LoadingSpinner, ProgressRing } from '../components/UIStates'

export default function StepsPage() {
  const { updateSettings } = useAuth()
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  const [entryDate, setEntryDate] = useState(todayISO())
  const [stepsCount, setStepsCount] = useState('')
  const [notes, setNotes] = useState('')
  const [editingId, setEditingId] = useState(null)

  // Inline daily step goal editor
  const [editingGoal, setEditingGoal] = useState(false)
  const [goalInput, setGoalInput] = useState('10000')
  const [savingGoal, setSavingGoal] = useState(false)
  const [chartView, setChartView] = useState('days')

  const loadSteps = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const res = await apiRequest('/api/steps', { params: { limit: 60 } })
      setData(res)
      setGoalInput(String(res.goal || 10000))
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadSteps()
  }, [loadSteps])

  // Auto-match existing entry for selected date so changing today's/any date's steps works seamlessly
  const existingForDate = (data?.records || []).find((r) => r.date === entryDate) || null
  const activeEditId = editingId || existingForDate?.id || null

  const handleDateChange = (newDate) => {
    setEntryDate(newDate)
    setEditingId(null)
    const match = (data?.records || []).find((r) => r.date === newDate)
    if (match) {
      setStepsCount(String(match.steps))
      setNotes(match.notes || '')
    } else {
      setStepsCount('')
      setNotes('')
    }
  }

  useEffect(() => {
    if (existingForDate && stepsCount === '' && !editingId) {
      setStepsCount(String(existingForDate.steps))
      setNotes(existingForDate.notes || '')
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data?.records])

  const resetForm = () => {
    setEditingId(null)
    setEntryDate(todayISO())
    setStepsCount('')
    setNotes('')
  }

  const handleSaveGoal = async (e) => {
    e.preventDefault()
    setError('')
    setSavingGoal(true)
    try {
      await updateSettings({ daily_step_goal: Number(goalInput) })
      setEditingGoal(false)
      await loadSteps()
    } catch (err) {
      setError(err.message)
    } finally {
      setSavingGoal(false)
    }
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')
    setSaving(true)
    try {
      const payload = {
        date: entryDate,
        steps: Number(stepsCount),
        notes: notes.trim() || null,
      }
      if (activeEditId) {
        await apiRequest(`/api/steps/${activeEditId}`, { method: 'PUT', body: payload })
      } else {
        await apiRequest('/api/steps', { method: 'POST', body: payload })
      }
      setEditingId(null)
      await loadSteps()
    } catch (err) {
      setError(err.message)
    } finally {
      setSaving(false)
    }
  }

  const startEdit = (record) => {
    setEditingId(record.id)
    setEntryDate(record.date)
    setStepsCount(String(record.steps))
    setNotes(record.notes || '')
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const handleDelete = async (id) => {
    setError('')
    try {
      await apiRequest(`/api/steps/${id}`, { method: 'DELETE' })
      if (editingId === id) resetForm()
      await loadSteps()
    } catch (err) {
      setError(err.message)
    }
  }

  if (loading && !data) return <LoadingSpinner label="Loading steps..." />

  const goal = data?.goal || 10000
  const todaySteps = data?.today_steps || 0
  const todayPct = Math.min(100, Math.round((todaySteps / goal) * 100))

  const dailyChartData = [...(data?.records || [])].reverse().slice(-30)
  const weeklyChartData = data?.weekly_series || []
  const monthlyChartData = data?.monthly_series || []

  const chartConfig = {
    days: {
      title: 'Daily Steps vs Goal',
      subtitle: 'Last 30 logged days',
      data: dailyChartData,
      xKey: 'date',
      xFormatter: formatShortDate,
      goalValue: goal,
      goalLabel: `Goal ${goal.toLocaleString()}`,
    },
    weeks: {
      title: 'Weekly Steps vs Goal',
      subtitle: 'Total steps per week (Mon–Sun)',
      data: weeklyChartData,
      xKey: 'week_start',
      xFormatter: formatShortDate,
      goalValue: goal * 7,
      goalLabel: `Wk Goal ${(goal * 7).toLocaleString()}`,
    },
    months: {
      title: 'Monthly Steps vs Goal',
      subtitle: 'Last 5+ months · total steps per calendar month',
      data: monthlyChartData,
      xKey: 'label',
      xFormatter: (val) => val,
      goalValue: goal * 30,
      goalLabel: `30d Goal ${(goal * 30).toLocaleString()}`,
    },
  }[chartView]

  const weekDiff = (data?.this_week?.total || 0) - (data?.previous_week?.total || 0)
  const monthDiff = (data?.this_month?.total || 0) - (data?.previous_month?.total || 0)

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-extrabold tracking-tight sm:text-2xl">Daily Steps</h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Track or update daily steps against your {goal.toLocaleString()} step goal.
          </p>
        </div>

        {editingGoal ? (
          <form onSubmit={handleSaveGoal} className="flex items-center gap-2">
            <input
              type="number"
              min={500}
              max={100000}
              required
              value={goalInput}
              onChange={(e) => setGoalInput(e.target.value)}
              className="input-field !w-28 !py-1.5 text-xs"
            />
            <button type="submit" disabled={savingGoal} className="btn-volt !px-3 !py-1.5 text-xs">
              {savingGoal ? '...' : 'Save Goal'}
            </button>
            <button
              type="button"
              onClick={() => setEditingGoal(false)}
              className="btn-secondary !px-2.5 !py-1.5 text-xs"
            >
              Cancel
            </button>
          </form>
        ) : (
          <button
            type="button"
            onClick={() => setEditingGoal(true)}
            className="btn-secondary self-start text-xs sm:self-auto"
          >
            <Edit2 className="h-3.5 w-3.5" />
            Change Step Goal ({goal.toLocaleString()})
          </button>
        )}
      </div>

      <ErrorBanner message={error} onDismiss={() => setError('')} />

      {/* Top Row: Ring Summary + Stats + Form */}
      <div className="grid gap-4 lg:grid-cols-12">
        <div className="card flex items-center justify-between gap-4 lg:col-span-4">
          <div className="space-y-1">
            <span className="inline-flex items-center gap-1 rounded-full bg-[#B4F02E]/15 px-2.5 py-0.5 text-[11px] font-bold text-[#B4F02E]">
              <Footprints className="h-3 w-3" /> Today
            </span>
            <p className="text-2xl font-extrabold">{todaySteps.toLocaleString()}</p>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              of {goal.toLocaleString()} steps
            </p>
          </div>
          <ProgressRing
            percent={todayPct}
            size={104}
            strokeWidth={10}
            color="volt"
            centerTop={`${todayPct}%`}
            centerBottom="Goal"
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-3 lg:col-span-8">
          <div className="card">
            <p className="text-xs text-slate-500 dark:text-slate-400">This Week</p>
            <p className="mt-1 text-2xl font-extrabold">
              {(data?.this_week?.total || 0).toLocaleString()}
            </p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Avg {(data?.this_week?.average || 0).toLocaleString()}/day
            </p>
            <p
              className={`mt-1 text-xs font-semibold ${
                weekDiff >= 0 ? 'text-[#B4F02E]' : 'text-rose-400'
              }`}
            >
              {weekDiff >= 0 ? '+' : ''}
              {weekDiff.toLocaleString()} vs last wk
            </p>
          </div>

          <div className="card">
            <p className="text-xs text-slate-500 dark:text-slate-400">This Month</p>
            <p className="mt-1 text-2xl font-extrabold">
              {(data?.this_month?.total || 0).toLocaleString()}
            </p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Avg {(data?.this_month?.average || 0).toLocaleString()}/day
            </p>
            <p
              className={`mt-1 text-xs font-semibold ${
                monthDiff >= 0 ? 'text-[#B4F02E]' : 'text-rose-400'
              }`}
            >
              {monthDiff >= 0 ? '+' : ''}
              {monthDiff.toLocaleString()} vs last mo
            </p>
          </div>

          <div className="card">
            <div className="flex items-center justify-between">
              <p className="text-xs text-slate-500 dark:text-slate-400">Highest Step Day</p>
              <Award className="h-4 w-4 text-amber-400" />
            </div>
            <p className="mt-1 text-2xl font-extrabold">
              {data?.highest_day ? data.highest_day.steps.toLocaleString() : '—'}
            </p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              {data?.highest_day ? formatShortDate(data.highest_day.date) : 'No records yet'}
            </p>
          </div>
        </div>
      </div>

      {/* Entry Form */}
      <form onSubmit={handleSubmit} className="card space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-bold">
              {activeEditId ? `Update Steps for ${entryDate}` : 'Log Daily Steps'}
            </h2>
            {existingForDate && (
              <p className="text-[11px] text-slate-400">
                Existing entry found ({existingForDate.steps.toLocaleString()} steps). Saving will
                update it.
              </p>
            )}
          </div>
          {editingId && (
            <button
              type="button"
              onClick={resetForm}
              className="text-xs font-medium text-slate-400 hover:text-white"
            >
              Cancel Edit
            </button>
          )}
        </div>

        <div className="grid gap-3 sm:grid-cols-3">
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-500 dark:text-slate-300">
              Date
            </label>
            <input
              type="date"
              required
              value={entryDate}
              onChange={(e) => handleDateChange(e.target.value)}
              className="input-field"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-500 dark:text-slate-300">
              Total Steps
            </label>
            <input
              type="number"
              required
              min={0}
              max={200000}
              value={stepsCount}
              onChange={(e) => setStepsCount(e.target.value)}
              placeholder="e.g. 10500"
              className="input-field"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-500 dark:text-slate-300">
              Notes (optional)
            </label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Evening walk, cardio..."
              className="input-field"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] text-slate-400">Quick add:</span>
            {[500, 1000, 2000].map((inc) => (
              <button
                key={inc}
                type="button"
                onClick={() => setStepsCount(String(Number(stepsCount || 0) + inc))}
                className="rounded-xl border border-white/10 bg-white/5 px-2.5 py-1 text-xs font-semibold hover:border-[#B4F02E]/50 hover:text-[#B4F02E]"
              >
                +{inc}
              </button>
            ))}
          </div>

          <button type="submit" disabled={saving} className="btn-volt">
            <Plus className="h-4 w-4" />
            {saving ? 'Saving...' : activeEditId ? 'Update Steps' : 'Save Steps'}
          </button>
        </div>
      </form>

      {/* Chart */}
      <div className="card">
        <div className="mb-3 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-sm font-bold">{chartConfig.title}</h2>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              {chartConfig.subtitle}
            </p>
          </div>
          <div className="inline-flex self-start rounded-xl border border-slate-200 bg-slate-100 p-1 sm:self-auto dark:border-white/[0.08] dark:bg-[#0D0E14]">
            {[
              ['days', 'Days'],
              ['weeks', 'Weeks'],
              ['months', 'Months'],
            ].map(([mode, label]) => (
              <button
                key={mode}
                type="button"
                onClick={() => setChartView(mode)}
                className={`rounded-lg px-3 py-1 text-xs font-bold transition ${
                  chartView === mode
                    ? 'bg-violet-600 text-white shadow'
                    : 'text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {chartConfig.data.length > 0 ? (
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartConfig.data}>
                <CartesianGrid strokeDasharray="3 3" strokeOpacity={0.12} />
                <XAxis
                  dataKey={chartConfig.xKey}
                  tickFormatter={chartConfig.xFormatter}
                  fontSize={11}
                  stroke="#94a3b8"
                />
                <YAxis
                  fontSize={11}
                  stroke="#94a3b8"
                  tickFormatter={(v) => (v >= 10000 ? `${Math.round(v / 1000)}k` : v)}
                />
                <Tooltip
                  cursor={false}
                  content={({ active, payload }) => {
                    if (!active || !payload?.length) return null
                    const item = payload[0].payload
                    const heading =
                      chartView === 'days'
                        ? formatShortDate(item.date)
                        : chartView === 'weeks'
                          ? `${formatShortDate(item.week_start)} – ${formatShortDate(item.week_end)}`
                          : item.label
                    return (
                      <div className="rounded-xl border border-white/10 bg-[#14151E] px-3 py-2 text-xs text-white shadow-lg">
                        <p className="font-bold text-slate-200">{heading}</p>
                        <p className="mt-1 font-semibold text-violet-300">
                          {Number(item.steps || 0).toLocaleString()} steps
                        </p>
                        {chartView !== 'days' && (
                          <>
                            <p className="text-[11px] text-[#B4F02E]">
                              Avg {Number(item.avg_steps || 0).toLocaleString()} / day
                            </p>
                            <p className="text-[11px] text-slate-400">
                              {item.days_logged}
                              {chartView === 'weeks' ? ' / 7' : ` / ${item.days_in_month}`} days logged
                            </p>
                          </>
                        )}
                      </div>
                    )
                  }}
                />
                <ReferenceLine
                  y={chartConfig.goalValue}
                  stroke="#B4F02E"
                  strokeDasharray="4 4"
                  label={{
                    value: chartConfig.goalLabel,
                    position: 'insideTopRight',
                    fontSize: 11,
                    fill: '#B4F02E',
                  }}
                />
                <Bar dataKey="steps" name="Steps" fill="#8B5CF6" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        ) : (
          <EmptyState
            icon={Activity}
            title="No step records yet"
            description="Log your first day above to track daily, weekly, and monthly step progress."
          />
        )}
      </div>

      {/* History List */}
      <div className="card">
        <h2 className="mb-3 text-sm font-bold">Step History</h2>
        {data?.records?.length > 0 ? (
          <div className="space-y-2.5">
            {data.records.map((rec) => {
              const hit = rec.steps >= goal
              return (
                <div
                  key={rec.id}
                  className="card-inner flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-bold">
                        {rec.steps.toLocaleString()} steps
                      </span>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                          hit
                            ? 'bg-[#B4F02E]/15 text-[#B4F02E]'
                            : 'bg-violet-500/15 text-violet-400'
                        }`}
                      >
                        {hit ? 'Goal Hit' : `${Math.round((rec.steps / goal) * 100)}%`}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {rec.date}
                      {rec.notes ? ` · ${rec.notes}` : ''}
                    </p>
                  </div>

                  <div className="flex shrink-0 items-center gap-1">
                    <button
                      type="button"
                      onClick={() => startEdit(rec)}
                      className="rounded-xl p-2 text-slate-400 hover:bg-white/5 hover:text-white"
                      title="Edit"
                    >
                      <Edit2 className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(rec.id)}
                      className="rounded-xl p-2 text-rose-400 hover:bg-rose-500/10"
                      title="Delete"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              )
            })}
          </div>
        ) : (
          <p className="text-xs text-slate-500 dark:text-slate-400">No entries recorded.</p>
        )}
      </div>
    </div>
  )
}
