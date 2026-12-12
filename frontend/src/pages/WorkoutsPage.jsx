import { useCallback, useEffect, useState } from 'react'
import { ChevronLeft, ChevronRight, Dumbbell, Edit2, History, MoreVertical, Play, Plus, Search, Trash2, X } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { apiRequest, formatShortDate, todayISO } from '../lib/api'
import { EmptyState, ErrorBanner, LoadingSpinner } from '../components/UIStates'
import {
  ExerciseGuideModal,
  ExerciseThumbnail,
  getExerciseGuide,
} from '../components/ExerciseVisual'

const MUSCLE_GROUPS = [
  'All',
  'Home / No-Gym',
  'Chest',
  'Back',
  'Shoulders',
  'Biceps',
  'Triceps',
  'Legs',
  'Abs/Core',
  'Forearms',
  'Cardio',
]

export default function WorkoutsPage() {
  const { user } = useAuth()
  const [sessions, setSessions] = useState([])
  const [exercises, setExercises] = useState([])
  const [weeklySets, setWeeklySets] = useState(null)
  const [searchQuery, setSearchQuery] = useState('')
  const [muscleFilter, setMuscleFilter] = useState(
    user?.training_mode === 'home' ? 'Home / No-Gym' : 'All'
  )
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  // Session Builder State
  const [editingSessionId, setEditingSessionId] = useState(null)
  const [sessionDate, setSessionDate] = useState(todayISO())
  const [sessionTitle, setSessionTitle] = useState('')
  const [sessionNotes, setSessionNotes] = useState('')
  const [draftExercises, setDraftExercises] = useState([])

  // Custom Exercise Inline Form
  const [showCustomForm, setShowCustomForm] = useState(false)
  const [customName, setCustomName] = useState('')
  const [customAliases, setCustomAliases] = useState('')
  const [customMuscle, setCustomMuscle] = useState('Chest')

  // Previous Performance & Form Guide Modals + History Date Search + Weekly Sets Week Picker
  const [historyData, setHistoryData] = useState(null)
  const [previewExercise, setPreviewExercise] = useState(null)
  const [historyDate, setHistoryDate] = useState(todayISO())
  const [setsWeekDate, setSetsWeekDate] = useState(todayISO())

  const shiftDateISO = (iso, deltaDays) => {
    const [y, m, d] = iso.split('-').map(Number)
    const dt = new Date(y, m - 1, d + deltaDays)
    return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`
  }

  const loadWeeklySets = useCallback(async () => {
    try {
      const wkSets = await apiRequest('/api/workouts/weekly-sets', {
        params: { target_date: setsWeekDate || todayISO() },
      })
      setWeeklySets(wkSets)
    } catch {
      // ignore transient error; main loader handles page-level errors
    }
  }, [setsWeekDate])

  const loadAll = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const apiMuscle =
        muscleFilter !== 'All' && muscleFilter !== 'Home / No-Gym' ? muscleFilter : undefined
      const [wkList, exList] = await Promise.all([
        apiRequest('/api/workouts', {
          params: historyDate
            ? { start_date: historyDate, end_date: historyDate, limit: 30 }
            : { limit: 30 },
        }),
        apiRequest('/api/exercises', {
          params: {
            q: searchQuery || undefined,
            muscle_group: apiMuscle,
          },
        }),
      ])
      setSessions(wkList)
      setExercises(
        muscleFilter === 'Home / No-Gym'
          ? exList.filter((ex) => getExerciseGuide(ex).isHome)
          : exList
      )
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }, [searchQuery, muscleFilter, historyDate])

  useEffect(() => {
    loadAll()
  }, [loadAll])

  useEffect(() => {
    loadWeeklySets()
  }, [loadWeeklySets])

  const addExerciseToSession = (ex) => {
    const isHome = getExerciseGuide(ex).isHome
    setDraftExercises((prev) => [
      ...prev,
      {
        exercise_id: ex.id,
        exercise_name: ex.name,
        muscle_group: ex.muscle_group,
        notes: '',
        sets: isHome
          ? [
              { set_number: 1, weight_kg: 0, reps: 15 },
              { set_number: 2, weight_kg: 0, reps: 15 },
            ]
          : [
              { set_number: 1, weight_kg: 20, reps: 12 },
              { set_number: 2, weight_kg: 25, reps: 10 },
            ],
      },
    ])
  }

  const removeDraftExercise = (idx) => {
    setDraftExercises((prev) => prev.filter((_, i) => i !== idx))
  }

  const addSetToDraftExercise = (exIdx) => {
    setDraftExercises((prev) =>
      prev.map((item, i) => {
        if (i !== exIdx) return item
        const last = item.sets[item.sets.length - 1] || { weight_kg: 20, reps: 10 }
        return {
          ...item,
          sets: [
            ...item.sets,
            {
              set_number: item.sets.length + 1,
              weight_kg: last.weight_kg,
              reps: last.reps,
            },
          ],
        }
      })
    )
  }

  const removeSetFromDraftExercise = (exIdx, setIdx) => {
    setDraftExercises((prev) =>
      prev.map((item, i) => {
        if (i !== exIdx || item.sets.length <= 1) return item
        const nextSets = item.sets
          .filter((_, sIdx) => sIdx !== setIdx)
          .map((s, idx) => ({ ...s, set_number: idx + 1 }))
        return { ...item, sets: nextSets }
      })
    )
  }

  const updateSetField = (exIdx, setIdx, field, value) => {
    setDraftExercises((prev) =>
      prev.map((item, i) => {
        if (i !== exIdx) return item
        return {
          ...item,
          sets: item.sets.map((s, sIdx) => (sIdx === setIdx ? { ...s, [field]: value } : s)),
        }
      })
    )
  }

  const resetBuilder = () => {
    setEditingSessionId(null)
    setSessionDate(todayISO())
    setSessionTitle('')
    setSessionNotes('')
    setDraftExercises([])
  }

  const handleSaveSession = async (e) => {
    e.preventDefault()
    if (draftExercises.length === 0) {
      setError('Add at least one exercise from the Exercise Library before saving.')
      return
    }
    setError('')
    setSaving(true)
    try {
      const payload = {
        date: sessionDate,
        title: sessionTitle.trim() || null,
        notes: sessionNotes.trim() || null,
        exercises: draftExercises.map((ex, idx) => ({
          exercise_id: ex.exercise_id,
          order_index: idx,
          notes: ex.notes?.trim() || null,
          sets: ex.sets.map((s, sIdx) => ({
            set_number: sIdx + 1,
            reps: Number(s.reps),
            weight_kg: Number(s.weight_kg),
          })),
        })),
      }
      if (editingSessionId) {
        await apiRequest(`/api/workouts/${editingSessionId}`, { method: 'PUT', body: payload })
      } else {
        await apiRequest('/api/workouts', { method: 'POST', body: payload })
      }
      setHistoryDate(sessionDate)
      setSetsWeekDate(sessionDate)
      resetBuilder()
      await Promise.all([loadAll(), loadWeeklySets()])
    } catch (err) {
      setError(err.message)
    } finally {
      setSaving(false)
    }
  }

  const startEditSession = (s) => {
    setEditingSessionId(s.id)
    setSessionDate(s.date)
    setSessionTitle(s.title || '')
    setSessionNotes(s.notes || '')
    setDraftExercises(
      s.exercises.map((ex) => ({
        exercise_id: ex.exercise_id,
        exercise_name: ex.exercise_name,
        muscle_group: ex.muscle_group,
        notes: ex.notes || '',
        sets: ex.sets.map((st) => ({
          set_number: st.set_number,
          weight_kg: st.weight_kg,
          reps: st.reps,
        })),
      }))
    )
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const handleDeleteSession = async (id) => {
    setError('')
    try {
      await apiRequest(`/api/workouts/${id}`, { method: 'DELETE' })
      if (editingSessionId === id) resetBuilder()
      await Promise.all([loadAll(), loadWeeklySets()])
    } catch (err) {
      setError(err.message)
    }
  }

  const handleCreateCustomExercise = async (e) => {
    e.preventDefault()
    setError('')
    try {
      const created = await apiRequest('/api/exercises', {
        method: 'POST',
        body: {
          name: customName.trim(),
          aliases: customAliases.trim() || null,
          muscle_group: customMuscle,
        },
      })
      setCustomName('')
      setCustomAliases('')
      setShowCustomForm(false)
      await loadAll()
      addExerciseToSession(created)
    } catch (err) {
      setError(err.message)
    }
  }

  const handleDeleteCustomExercise = async (exerciseId) => {
    setError('')
    try {
      await apiRequest(`/api/exercises/${exerciseId}`, { method: 'DELETE' })
      await loadAll()
    } catch (err) {
      setError(err.message)
    }
  }

  const openCustomWithQuery = (prefillName = '') => {
    setCustomName(prefillName)
    if (muscleFilter !== 'All') setCustomMuscle(muscleFilter)
    setShowCustomForm(true)
  }

  const viewHistory = async (exerciseId) => {
    try {
      const res = await apiRequest(`/api/exercises/${exerciseId}/history`)
      setHistoryData(res)
    } catch (err) {
      setError(err.message)
    }
  }

  if (loading && sessions.length === 0 && exercises.length === 0) {
    return <LoadingSpinner label="Loading workouts..." />
  }

  return (
    <div className="space-y-6">
      {/* Compact Top Workout Banner */}
      <div className="relative overflow-hidden rounded-3xl border border-white/[0.08] bg-[#14151E] shadow-xl">
        <img
          src="/images/workout-banner.jpg"
          alt="Workout banner"
          className="h-32 w-full object-cover opacity-55 sm:h-36"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#090A0F] via-[#090A0F]/65 to-transparent" />
        <div className="relative -mt-20 p-5 sm:p-6">
          <h1 className="text-2xl font-extrabold tracking-tight text-white">
            {editingSessionId
              ? sessionTitle || 'Editing Session'
              : sessionTitle || 'Workout Logger'}
          </h1>
          <p className="mt-1 text-xs text-slate-300">
            {draftExercises.length > 0
              ? draftExercises.map((d) => d.exercise_name).join(', ')
              : 'Pick exercises from the library below to log sets, reps, and weights.'}
          </p>
        </div>
      </div>

      <ErrorBanner message={error} onDismiss={() => setError('')} />

      {/* Weekly Muscle Sets Summary Strip (Browse any week) */}
      <div className="card !py-3">
        <div className="mb-2.5 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-2">
            <p className="text-xs font-bold">
              Week&apos;s Sets by Muscle
              {weeklySets && (
                <span className="ml-1.5 font-normal text-slate-400">
                  ({formatShortDate(weeklySets.week_start)} – {formatShortDate(weeklySets.week_end)})
                </span>
              )}
            </p>
            <span className="rounded-full bg-[#B4F02E]/15 px-2.5 py-0.5 text-[11px] font-bold text-[#B4F02E]">
              {weeklySets?.total_sets || 0} total sets
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setSetsWeekDate(shiftDateISO(setsWeekDate, -7))}
              title="Previous Week"
              className="btn-secondary !px-2 !py-1 text-xs"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
            </button>
            <input
              type="date"
              value={setsWeekDate}
              onChange={(e) => setSetsWeekDate(e.target.value || todayISO())}
              title="Pick any date to view that week's sets"
              className="input-field !w-auto !py-1 text-xs"
            />
            <button
              type="button"
              onClick={() => setSetsWeekDate(shiftDateISO(setsWeekDate, 7))}
              title="Next Week"
              className="btn-secondary !px-2 !py-1 text-xs"
            >
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
            {setsWeekDate !== todayISO() && (
              <button
                type="button"
                onClick={() => setSetsWeekDate(todayISO())}
                className="rounded-xl bg-violet-600/20 px-2.5 py-1 text-[11px] font-bold text-violet-300 hover:bg-violet-600/30"
              >
                This Week
              </button>
            )}
          </div>
        </div>

        {weeklySets?.muscles?.length > 0 ? (
          <div className="flex flex-wrap gap-1.5">
            {weeklySets.muscles.map((m) => {
              const active = muscleFilter === m.muscle_group
              const hasSets = m.sets > 0
              return (
                <button
                  key={m.muscle_group}
                  type="button"
                  onClick={() => setMuscleFilter(active ? 'All' : m.muscle_group)}
                  title={`${m.muscle_group}: ${m.sets} sets · ${m.reps} reps · ${m.volume} kg`}
                  className={`rounded-xl border px-2.5 py-1 text-[11px] font-semibold transition ${
                    active
                      ? 'border-violet-500 bg-violet-600 text-white'
                      : hasSets
                        ? 'border-slate-200 bg-slate-50 text-slate-700 hover:border-violet-500/40 dark:border-white/[0.08] dark:bg-[#0D0E14] dark:text-slate-200'
                        : 'border-slate-200/70 bg-slate-50/50 text-slate-400 hover:border-violet-500/30 hover:text-slate-200 dark:border-white/[0.05] dark:bg-[#0D0E14]/50 dark:text-slate-500'
                  }`}
                >
                  {m.muscle_group}:{' '}
                  <strong
                    className={
                      active ? 'text-white' : hasSets ? 'text-[#B4F02E]' : 'text-slate-400 dark:text-slate-500'
                    }
                  >
                    {m.sets} sets
                  </strong>
                </button>
              )
            })}
          </div>
        ) : (
          <p className="text-[11px] text-slate-400">
            No workout sets logged during this week. Use the arrows or date picker to view another week.
          </p>
        )}
      </div>

      {/* Builder + Exercise Library */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Exercise Library Picker (matching bottom-left Exercise Library screen) */}
        <div className="card space-y-3 lg:col-span-5">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold">Exercise Library ({exercises.length})</h2>
            <button
              type="button"
              onClick={() => (showCustomForm ? setShowCustomForm(false) : openCustomWithQuery(''))}
              className="rounded-xl bg-[#B4F02E]/15 px-2.5 py-1 text-xs font-bold text-[#B4F02E] transition hover:bg-[#B4F02E] hover:text-[#090A0F]"
            >
              {showCustomForm ? 'Close' : '+ Custom Exercise'}
            </button>
          </div>

          {showCustomForm && (
            <form
              onSubmit={handleCreateCustomExercise}
              className="space-y-2.5 rounded-2xl border border-violet-500/30 bg-violet-500/10 p-3"
            >
              <input
                type="text"
                required
                value={customName}
                onChange={(e) => setCustomName(e.target.value)}
                placeholder="Exercise name (e.g. Cable Crossover)"
                className="input-field"
              />
              <input
                type="text"
                value={customAliases}
                onChange={(e) => setCustomAliases(e.target.value)}
                placeholder="Aliases (optional)"
                className="input-field"
              />
              <div className="flex gap-2">
                <select
                  value={customMuscle}
                  onChange={(e) => setCustomMuscle(e.target.value)}
                  className="input-field"
                >
                  {MUSCLE_GROUPS.filter((g) => g !== 'All' && g !== 'Home / No-Gym').map((g) => (
                    <option key={g} value={g}>
                      {g}
                    </option>
                  ))}
                </select>
                <button type="submit" className="btn-volt shrink-0">
                  Add
                </button>
              </div>
            </form>
          )}

          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search exercises (e.g. Bench, Squat)..."
              className="input-field pl-9"
            />
          </div>

          {/* Horizontal filter pills with Volt Lime active pill */}
          <div className="flex flex-wrap gap-1.5">
            {MUSCLE_GROUPS.map((mg) => (
              <button
                key={mg}
                type="button"
                onClick={() => setMuscleFilter(mg)}
                className={`rounded-xl px-2.5 py-1 text-[11px] font-bold transition ${
                  muscleFilter === mg
                    ? 'bg-[#B4F02E] text-[#090A0F]'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-[#1B1D29] dark:text-slate-300 dark:hover:bg-[#242738]'
                }`}
              >
                {mg}
              </button>
            ))}
          </div>

          <div className="max-h-96 space-y-2 overflow-y-auto pr-1">
            {exercises.length === 0 ? (
              <div className="card-inner space-y-2.5 py-6 text-center">
                <p className="text-xs text-slate-400">
                  No exercises matched {searchQuery ? `"${searchQuery}"` : 'this filter'}.
                </p>
                <button
                  type="button"
                  onClick={() => openCustomWithQuery(searchQuery.trim())}
                  className="btn-volt !px-3.5 !py-2 text-xs"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Create {searchQuery.trim() ? `"${searchQuery.trim()}"` : 'Custom Exercise'}
                </button>
              </div>
            ) : (
              exercises.map((ex) => (
                <div
                  key={ex.id}
                  className="card-inner flex items-center justify-between gap-2.5 transition hover:border-violet-500/40"
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <ExerciseThumbnail
                      exercise={ex}
                      size="md"
                      onClick={() => setPreviewExercise(ex)}
                    />
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setPreviewExercise(ex)}
                          className="truncate text-left text-xs font-bold hover:text-[#B4F02E]"
                        >
                          {ex.name}
                        </button>
                        {getExerciseGuide(ex).isHome && (
                          <span className="shrink-0 rounded-md bg-[#B4F02E]/15 px-1.5 py-0.5 text-[9px] font-bold uppercase text-[#B4F02E]">
                            Home
                          </span>
                        )}
                        {ex.is_custom && (
                          <span className="shrink-0 rounded-md bg-violet-500/20 px-1.5 py-0.5 text-[9px] font-bold uppercase text-violet-300">
                            Custom
                          </span>
                        )}
                      </div>
                      <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                        {ex.muscle_group}
                        {ex.aliases ? ` · ${ex.aliases}` : ''}
                      </p>
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-1">
                    {ex.is_custom && (
                      <button
                        type="button"
                        onClick={() => handleDeleteCustomExercise(ex.id)}
                        title="Delete unused custom exercise"
                        className="rounded-xl p-1.5 text-rose-400 hover:bg-rose-500/10"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => viewHistory(ex.id)}
                      title="Previous performance"
                      className="rounded-xl p-1.5 text-slate-400 hover:bg-white/5 hover:text-white"
                    >
                      <History className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => addExerciseToSession(ex)}
                      className="rounded-xl bg-violet-600/20 px-2.5 py-1 text-xs font-bold text-violet-300 transition hover:bg-violet-600 hover:text-white"
                    >
                      + Add
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Active Workout Session Builder */}
        <form onSubmit={handleSaveSession} className="card space-y-4 lg:col-span-7">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold">
              {editingSessionId ? 'Edit Workout Session' : 'Session Exercises'}
            </h2>
            {editingSessionId && (
              <button
                type="button"
                onClick={resetBuilder}
                className="text-xs font-medium text-slate-400 hover:text-white"
              >
                Cancel Edit
              </button>
            )}
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-500 dark:text-slate-300">
                Date
              </label>
              <input
                type="date"
                required
                value={sessionDate}
                onChange={(e) => setSessionDate(e.target.value)}
                className="input-field"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-500 dark:text-slate-300">
                Session Title (optional)
              </label>
              <input
                type="text"
                value={sessionTitle}
                onChange={(e) => setSessionTitle(e.target.value)}
                placeholder="Push Day, Upper Body, Legs..."
                className="input-field"
              />
            </div>
          </div>

          {draftExercises.length === 0 ? (
            <EmptyState
              icon={Dumbbell}
              title="No exercises added to this session yet"
              description="Tap '+ Add' on any exercise in the library to log sets, weights, and reps."
            />
          ) : (
            <div className="space-y-3">
              {draftExercises.map((item, exIdx) => (
                <div key={`${item.exercise_id}-${exIdx}`} className="card-inner space-y-2.5">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2.5">
                      <ExerciseThumbnail
                        exercise={{ name: item.exercise_name, muscle_group: item.muscle_group }}
                        size="sm"
                        onClick={() =>
                          setPreviewExercise({
                            id: item.exercise_id,
                            name: item.exercise_name,
                            muscle_group: item.muscle_group,
                          })
                        }
                      />
                      <div>
                        <p className="text-sm font-bold">{item.exercise_name}</p>
                        <p className="text-[11px] text-slate-400">{item.muscle_group}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => viewHistory(item.exercise_id)}
                        className="rounded-lg px-2 py-1 text-[11px] font-semibold text-violet-400 hover:bg-violet-500/10"
                      >
                        History
                      </button>
                      <button
                        type="button"
                        onClick={() => removeDraftExercise(exIdx)}
                        className="rounded-lg p-1 text-rose-400 hover:bg-rose-500/10"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </div>
                  </div>

                  <div className="space-y-2">
                    {item.sets.map((s, setIdx) => (
                      <div key={setIdx} className="grid grid-cols-12 items-center gap-2">
                        <span className="col-span-2 text-xs font-semibold text-slate-400">
                          Set {setIdx + 1}
                        </span>
                        <div className="col-span-4">
                          <input
                            type="number"
                            step="0.5"
                            min="0"
                            required
                            value={s.weight_kg}
                            onChange={(e) =>
                              updateSetField(exIdx, setIdx, 'weight_kg', e.target.value)
                            }
                            aria-label="Weight kg"
                            placeholder="kg"
                            className="input-field !py-1.5 text-xs"
                          />
                        </div>
                        <span className="col-span-1 text-center text-xs text-slate-400">kg ×</span>
                        <div className="col-span-4">
                          <input
                            type="number"
                            min="1"
                            required
                            value={s.reps}
                            onChange={(e) => updateSetField(exIdx, setIdx, 'reps', e.target.value)}
                            aria-label="Reps"
                            placeholder="reps"
                            className="input-field !py-1.5 text-xs"
                          />
                        </div>
                        <button
                          type="button"
                          onClick={() => removeSetFromDraftExercise(exIdx, setIdx)}
                          className="col-span-1 text-center text-xs text-slate-400 hover:text-rose-400"
                          title="Remove set"
                        >
                          ×
                        </button>
                      </div>
                    ))}
                  </div>

                  <button
                    type="button"
                    onClick={() => addSetToDraftExercise(exIdx)}
                    className="text-xs font-bold text-[#B4F02E] hover:underline"
                  >
                    + Add Set
                  </button>
                </div>
              ))}
            </div>
          )}

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-500 dark:text-slate-300">
              Session Notes (optional)
            </label>
            <input
              type="text"
              value={sessionNotes}
              onChange={(e) => setSessionNotes(e.target.value)}
              placeholder="Felt strong, hit new PR..."
              className="input-field"
            />
          </div>

          <button type="submit" disabled={saving} className="btn-volt w-full py-3">
            <Play className="h-4 w-4 fill-current" />
            {saving
              ? 'Saving...'
              : editingSessionId
                ? 'Update Workout Session'
                : 'Save Workout Session'}
          </button>
        </form>
      </div>

      {/* Exercise Form & Demo Guide Modal */}
      <ExerciseGuideModal
        exercise={previewExercise}
        onClose={() => setPreviewExercise(null)}
        onAdd={addExerciseToSession}
      />

      {/* Exercise Previous Performance Modal */}
      {historyData && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
          <div className="card max-h-[80vh] w-full max-w-lg space-y-4 overflow-y-auto">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-base font-extrabold">{historyData.exercise.name}</h3>
                <p className="text-xs text-slate-400">
                  PR Weight: <strong className="text-[#B4F02E]">{historyData.personal_best_weight} kg</strong>{' '}
                  · Best Est 1RM: <strong>{historyData.personal_best_est_1rm} kg</strong>
                </p>
              </div>
              <button
                type="button"
                onClick={() => setHistoryData(null)}
                className="rounded-xl p-1.5 text-slate-400 hover:bg-white/5 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            {historyData.history.length > 0 ? (
              <div className="space-y-2.5">
                {historyData.history.map((h) => (
                  <div key={h.session_id} className="card-inner">
                    <div className="flex justify-between text-xs font-bold">
                      <span>{h.date}</span>
                      <span className="text-[#B4F02E]">
                        Max {h.max_weight} kg · Vol {h.total_volume} kg
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-slate-400">
                      {h.sets
                        .map((s) => `S${s.set_number}: ${s.weight_kg}kg×${s.reps}`)
                        .join(' · ')}
                    </p>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-slate-400">
                No previous sessions logged for this exercise yet.
              </p>
            )}
          </div>
        </div>
      )}

      {/* Logged Workout Sessions History (Search by Date) */}
      <div className="card space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-sm font-bold">Workout History</h2>
            <p className="text-[11px] text-slate-400">
              Search a specific date to inspect, edit, or delete that day&apos;s workouts.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setHistoryDate((d) => shiftDateISO(d || todayISO(), -1))}
              className="btn-secondary !p-2"
              aria-label="Previous day"
              title="Previous day"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <input
              type="date"
              value={historyDate}
              onChange={(e) => setHistoryDate(e.target.value)}
              className="input-field !w-auto !py-1.5 text-xs font-semibold"
              aria-label="Search workout date"
            />
            <button
              type="button"
              onClick={() => setHistoryDate((d) => shiftDateISO(d || todayISO(), 1))}
              className="btn-secondary !p-2"
              aria-label="Next day"
              title="Next day"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
            {historyDate !== todayISO() && (
              <button
                type="button"
                onClick={() => setHistoryDate(todayISO())}
                className="btn-secondary !px-3 !py-1.5 text-xs"
              >
                Today
              </button>
            )}
          </div>
        </div>

        {sessions.length > 0 ? (
          <div className="space-y-3">
            {sessions.map((s) => (
              <div key={s.id} className="card-inner space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-3">
                    <img
                      src="/images/exercise-thumb.jpg"
                      alt=""
                      className="hidden h-11 w-11 shrink-0 rounded-xl object-cover sm:block"
                    />
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-extrabold">
                          {s.title || `Workout on ${formatShortDate(s.date)}`}
                        </span>
                        <span className="rounded-lg bg-white/5 px-2 py-0.5 text-[11px] font-medium text-slate-400">
                          {s.date}
                        </span>
                        <span className="rounded-lg bg-[#B4F02E]/15 px-2 py-0.5 text-[11px] font-bold text-[#B4F02E]">
                          {s.total_volume.toLocaleString()} kg vol · {s.total_sets} sets
                        </span>
                      </div>
                      {s.notes && <p className="mt-1 text-xs text-slate-400">{s.notes}</p>}
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-1">
                    <button
                      type="button"
                      onClick={() => startEditSession(s)}
                      className="rounded-xl p-1.5 text-slate-400 hover:bg-white/5 hover:text-white"
                      title="Edit session"
                    >
                      <Edit2 className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteSession(s.id)}
                      className="rounded-xl p-1.5 text-rose-400 hover:bg-rose-500/10"
                      title="Delete session"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                <div className="grid gap-2 sm:grid-cols-2">
                  {s.exercises.map((ex) => (
                    <div
                      key={ex.id}
                      className="rounded-xl border border-white/[0.05] bg-[#14151E] p-2.5 text-xs"
                    >
                      <div className="flex items-center justify-between font-bold">
                        <span>{ex.exercise_name}</span>
                        <span className="flex items-center gap-1 text-[11px] text-violet-400">
                          {ex.muscle_group}
                          <MoreVertical className="h-3 w-3 text-slate-500" />
                        </span>
                      </div>
                      <p className="mt-1 text-[11px] text-slate-400">
                        {ex.sets.map((st) => `${st.weight_kg}kg × ${st.reps}`).join(' · ')}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        ) : (
          <EmptyState
            icon={Dumbbell}
            title={`No workouts logged on ${historyDate}`}
            description="Select another date above to view past sessions, or log a new workout above."
          />
        )}
      </div>
    </div>
  )
}
