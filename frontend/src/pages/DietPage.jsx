import { useCallback, useEffect, useState } from 'react'
import { ChevronLeft, ChevronRight, Edit2, Flame, Package, Plus, Search, Sparkles, Trash2, Utensils } from 'lucide-react'
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { apiRequest, formatShortDate, todayISO } from '../lib/api'
import { EmptyState, ErrorBanner, LoadingSpinner, ProgressRing } from '../components/UIStates'
import SupplementTracker from '../components/SupplementTracker'

const MEALS = ['Breakfast', 'Lunch', 'Snacks', 'Dinner']
const UNITS = ['g', 'ml', 'pieces', 'serving']

const EMPTY_FORM = {
  meal_type: 'Breakfast',
  food_name: '',
  quantity: '100',
  unit: 'g',
  calories: '',
  protein_g: '',
  carbs_g: '0',
  fat_g: '0',
  fiber_g: '0',
  food_item_id: null,
  save_as_food_item: false,
  notes: '',
}

function shiftDateISO(iso, deltaDays) {
  const [y, m, d] = iso.split('-').map(Number)
  const dt = new Date(y, m - 1, d + deltaDays)
  const yy = dt.getFullYear()
  const mm = String(dt.getMonth() + 1).padStart(2, '0')
  const dd = String(dt.getDate()).padStart(2, '0')
  return `${yy}-${mm}-${dd}`
}

export default function DietPage() {
  const [section, setSection] = useState('meals') // meals | supplements
  const [targetDate, setTargetDate] = useState(todayISO())
  const [data, setData] = useState(null)
  const [foods, setFoods] = useState([])
  const [foodSearch, setFoodSearch] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const [editingId, setEditingId] = useState(null)
  const [form, setForm] = useState(EMPTY_FORM)
  const [pickedFoodBase, setPickedFoodBase] = useState(null)
  const [estimating, setEstimating] = useState(false)
  const [estimateNotice, setEstimateNotice] = useState('')
  const [showSuggestions, setShowSuggestions] = useState(false)
  const [showForm, setShowForm] = useState(true)

  const loadDiet = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const [summary, savedFoods] = await Promise.all([
        apiRequest('/api/diet', { params: { target_date: targetDate } }),
        apiRequest('/api/diet/foods', { params: foodSearch ? { q: foodSearch } : undefined }),
      ])
      setData(summary)
      setFoods(savedFoods)
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }, [targetDate, foodSearch])

  useEffect(() => {
    loadDiet()
  }, [loadDiet])

  const resetForm = () => {
    setEditingId(null)
    setPickedFoodBase(null)
    setEstimateNotice('')
    setShowSuggestions(false)
    setForm((prev) => ({ ...EMPTY_FORM, meal_type: prev.meal_type }))
  }

  const pickFoodItem = (item) => {
    setShowForm(true)
    setPickedFoodBase(item)
    setShowSuggestions(false)
    setEstimateNotice(`Auto-filled from '${item.name}'. Adjust quantity or edit any value.`)
    setForm((prev) => ({
      ...prev,
      food_item_id: item.id,
      food_name: item.name,
      quantity: String(item.default_quantity),
      unit: item.default_unit,
      calories: String(item.calories),
      protein_g: String(item.protein_g),
      carbs_g: String(item.carbs_g),
      fat_g: String(item.fat_g),
      fiber_g: String(item.fiber_g),
      save_as_food_item: false,
    }))
  }

  const handleAutoFillMacros = async () => {
    if (!form.food_name.trim()) {
      setError('Enter a food name first to auto-fill nutrition.')
      return
    }
    setError('')
    setEstimateNotice('')
    setEstimating(true)
    try {
      const res = await apiRequest('/api/diet/estimate', {
        method: 'POST',
        body: {
          food_name: form.food_name.trim(),
          quantity: Number(form.quantity || 100),
          unit: form.unit,
        },
      })
      setPickedFoodBase(null)
      setForm((prev) => ({
        ...prev,
        food_item_id: res.food_item_id,
        calories: String(res.calories),
        protein_g: String(res.protein_g),
        carbs_g: String(res.carbs_g),
        fat_g: String(res.fat_g),
        fiber_g: String(res.fiber_g),
      }))
      if (res.note) setEstimateNotice(res.note)
    } catch (err) {
      setError(err.message)
    } finally {
      setEstimating(false)
    }
  }

  const handleQuantityChange = (newQtyStr) => {
    const newQty = Number(newQtyStr)
    if (pickedFoodBase && newQty > 0 && pickedFoodBase.default_quantity > 0) {
      const ratio = newQty / pickedFoodBase.default_quantity
      setForm((prev) => ({
        ...prev,
        quantity: newQtyStr,
        calories: String(Math.round(pickedFoodBase.calories * ratio * 10) / 10),
        protein_g: String(Math.round(pickedFoodBase.protein_g * ratio * 10) / 10),
        carbs_g: String(Math.round(pickedFoodBase.carbs_g * ratio * 10) / 10),
        fat_g: String(Math.round(pickedFoodBase.fat_g * ratio * 10) / 10),
        fiber_g: String(Math.round(pickedFoodBase.fiber_g * ratio * 10) / 10),
      }))
    } else {
      setForm((prev) => ({ ...prev, quantity: newQtyStr }))
    }
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')
    setSaving(true)
    try {
      const payload = {
        date: targetDate,
        meal_type: form.meal_type,
        food_name: form.food_name.trim(),
        quantity: Number(form.quantity),
        unit: form.unit,
        calories: Number(form.calories || 0),
        protein_g: Number(form.protein_g || 0),
        carbs_g: Number(form.carbs_g || 0),
        fat_g: Number(form.fat_g || 0),
        fiber_g: Number(form.fiber_g || 0),
        food_item_id: form.food_item_id,
        save_as_food_item: form.save_as_food_item,
        notes: form.notes.trim() || null,
      }
      if (editingId) {
        await apiRequest(`/api/diet/${editingId}`, { method: 'PUT', body: payload })
      } else {
        await apiRequest('/api/diet', { method: 'POST', body: payload })
      }
      resetForm()
      await loadDiet()
    } catch (err) {
      setError(err.message)
    } finally {
      setSaving(false)
    }
  }

  const startEdit = (log) => {
    setEditingId(log.id)
    setTargetDate(log.date)
    setShowForm(true)
    setForm({
      meal_type: log.meal_type,
      food_name: log.food_name,
      quantity: String(log.quantity),
      unit: log.unit,
      calories: String(log.calories),
      protein_g: String(log.protein_g),
      carbs_g: String(log.carbs_g),
      fat_g: String(log.fat_g),
      fiber_g: String(log.fiber_g),
      food_item_id: log.food_item_id,
      save_as_food_item: false,
      notes: log.notes || '',
    })
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const handleDelete = async (id) => {
    setError('')
    try {
      await apiRequest(`/api/diet/${id}`, { method: 'DELETE' })
      if (editingId === id) resetForm()
      await loadDiet()
    } catch (err) {
      setError(err.message)
    }
  }

  if (loading && !data) return <LoadingSpinner label="Loading nutrition..." />

  const totals = data?.daily_totals || {}
  const goals = data?.goals || { calories: 2200, protein_g: 150 }
  const calPct = Math.min(100, Math.round(((totals.calories || 0) / Math.max(1, goals.calories)) * 100))

  return (
    <div className="space-y-6">
      {/* Header with < Date > switcher matching Nutrition screen */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-extrabold tracking-tight sm:text-2xl">Nutrition</h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Daily calories, macros, meal logs &amp; protein/supplement pack tracking.
          </p>
        </div>

        {section === 'meals' && (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setTargetDate((d) => shiftDateISO(d, -1))}
              className="btn-secondary !p-2"
              aria-label="Previous day"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <input
              type="date"
              value={targetDate}
              onChange={(e) => setTargetDate(e.target.value)}
              className="input-field !w-auto !py-2 text-xs font-semibold"
            />
            <button
              type="button"
              onClick={() => setTargetDate((d) => shiftDateISO(d, 1))}
              className="btn-secondary !p-2"
              aria-label="Next day"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        )}
      </div>

      {/* Sub-tabs: Daily Meals & Macros | Supplements & Packs */}
      <div className="inline-flex rounded-2xl border border-slate-200 bg-white p-1 dark:border-white/[0.08] dark:bg-[#14151E]">
        <button
          type="button"
          onClick={() => setSection('meals')}
          className={`inline-flex items-center gap-2 rounded-xl px-4 py-1.5 text-xs font-bold transition ${
            section === 'meals'
              ? 'nav-active-pill shadow'
              : 'text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
          }`}
        >
          <Utensils className="h-3.5 w-3.5" />
          Daily Meals &amp; Macros
        </button>
        <button
          type="button"
          onClick={() => setSection('supplements')}
          className={`inline-flex items-center gap-2 rounded-xl px-4 py-1.5 text-xs font-bold transition ${
            section === 'supplements'
              ? 'nav-active-pill shadow'
              : 'text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
          }`}
        >
          <Package className="h-3.5 w-3.5" />
          Supplements &amp; Packs
        </button>
      </div>

      {section === 'supplements' ? (
        <SupplementTracker />
      ) : (
        <>

      <ErrorBanner message={error} onDismiss={() => setError('')} />

      {/* Calorie Ring + Stacked Macro Indicators (matching Nutrition screen) */}
      <div className="card grid gap-6 sm:grid-cols-12 sm:items-center">
        <div className="flex items-center justify-center sm:col-span-5">
          <ProgressRing
            percent={calPct}
            size={164}
            strokeWidth={14}
            color="multi"
            centerTop={`${Math.round(totals.calories || 0).toLocaleString()}`}
            centerBottom={`/ ${goals.calories} kcal`}
          />
        </div>

        <div className="grid gap-3 sm:col-span-7 sm:grid-cols-2">
          {[
            {
              label: 'Protein',
              value: `${totals.protein_g || 0}g / ${goals.protein_g}g`,
              dot: 'bg-violet-400',
              pill: 'bg-violet-500/15',
            },
            {
              label: 'Carbs',
              value: `${totals.carbs_g || 0}g`,
              dot: 'bg-amber-400',
              pill: 'bg-amber-500/15',
            },
            {
              label: 'Fat',
              value: `${totals.fat_g || 0}g`,
              dot: 'bg-pink-400',
              pill: 'bg-pink-500/15',
            },
            {
              label: 'Fiber',
              value: `${totals.fiber_g || 0}g`,
              dot: 'bg-[#B4F02E]',
              pill: 'bg-[#B4F02E]/15',
            },
          ].map((m) => (
            <div key={m.label} className="card-inner flex items-center gap-3">
              <div className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${m.pill}`}>
                <span className={`h-2.5 w-2.5 rounded-full ${m.dot}`} />
              </div>
              <div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">{m.label}</p>
                <p className="text-sm font-extrabold">{m.value}</p>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Add / Edit Food Form + Quick-Pick Library */}
      {showForm && (
        <div className="grid gap-6 lg:grid-cols-3">
          <form onSubmit={handleSubmit} className="card space-y-4 lg:col-span-2">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold">
                {editingId ? 'Edit Food Entry' : `Log Food for ${targetDate}`}
              </h2>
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
                  Meal Type
                </label>
                <select
                  value={form.meal_type}
                  onChange={(e) => setForm({ ...form, meal_type: e.target.value })}
                  className="input-field"
                >
                  {MEALS.map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </select>
              </div>
              <div className="relative sm:col-span-2">
                <label className="mb-1 block text-xs font-medium text-slate-500 dark:text-slate-300">
                  Food Name
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    required
                    value={form.food_name}
                    onFocus={() => setShowSuggestions(true)}
                    onBlur={() => setTimeout(() => setShowSuggestions(false), 180)}
                    onChange={(e) => {
                      setPickedFoodBase(null)
                      setEstimateNotice('')
                      setShowSuggestions(true)
                      setForm({ ...form, food_name: e.target.value, food_item_id: null })
                    }}
                    placeholder="e.g. Chicken Breast, Poha, Chapati, Oats..."
                    className="input-field"
                  />
                  <button
                    type="button"
                    disabled={estimating || !form.food_name.trim()}
                    onClick={handleAutoFillMacros}
                    title="Auto-fill calories & macros from your library or AI"
                    className="btn-secondary shrink-0 !px-3 text-xs font-bold text-[#B4F02E]"
                  >
                    <Sparkles className="h-3.5 w-3.5" />
                    {estimating ? 'Filling...' : 'Auto-Fill'}
                  </button>
                </div>

                {showSuggestions &&
                  form.food_name.trim().length > 0 &&
                  foods.filter((f) =>
                    f.name.toLowerCase().includes(form.food_name.trim().toLowerCase())
                  ).length > 0 && (
                    <div className="absolute left-0 right-0 z-20 mt-1 max-h-48 overflow-y-auto rounded-2xl border border-white/10 bg-[#14151E] p-1.5 shadow-2xl">
                      {foods
                        .filter((f) =>
                          f.name.toLowerCase().includes(form.food_name.trim().toLowerCase())
                        )
                        .slice(0, 6)
                        .map((item) => (
                          <button
                            key={item.id}
                            type="button"
                            onMouseDown={() => pickFoodItem(item)}
                            className="flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-xs transition hover:bg-white/10"
                          >
                            <span className="font-semibold text-white">{item.name}</span>
                            <span className="text-[11px] text-slate-400">
                              {item.default_quantity} {item.default_unit} · {item.calories} kcal ·{' '}
                              {item.protein_g}g P
                            </span>
                          </button>
                        ))}
                    </div>
                  )}
              </div>
            </div>

            {estimateNotice && (
              <p className="rounded-xl border border-violet-500/30 bg-violet-500/10 px-3 py-2 text-[11px] text-violet-200">
                {estimateNotice}
              </p>
            )}

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-500 dark:text-slate-300">
                  Quantity
                </label>
                <input
                  type="number"
                  step="0.1"
                  min="0.1"
                  required
                  value={form.quantity}
                  onChange={(e) => handleQuantityChange(e.target.value)}
                  className="input-field"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-500 dark:text-slate-300">
                  Unit
                </label>
                <select
                  value={form.unit}
                  onChange={(e) => setForm({ ...form, unit: e.target.value })}
                  className="input-field"
                >
                  {UNITS.map((u) => (
                    <option key={u} value={u}>
                      {u}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-500 dark:text-slate-300">
                  Calories (kcal)
                </label>
                <input
                  type="number"
                  step="0.1"
                  min="0"
                  required
                  value={form.calories}
                  onChange={(e) => setForm({ ...form, calories: e.target.value })}
                  placeholder="350"
                  className="input-field"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-500 dark:text-slate-300">
                  Protein (g)
                </label>
                <input
                  type="number"
                  step="0.1"
                  min="0"
                  required
                  value={form.protein_g}
                  onChange={(e) => setForm({ ...form, protein_g: e.target.value })}
                  placeholder="30"
                  className="input-field"
                />
              </div>
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-500 dark:text-slate-300">
                  Carbs (g)
                </label>
                <input
                  type="number"
                  step="0.1"
                  min="0"
                  value={form.carbs_g}
                  onChange={(e) => setForm({ ...form, carbs_g: e.target.value })}
                  className="input-field"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-500 dark:text-slate-300">
                  Fat (g)
                </label>
                <input
                  type="number"
                  step="0.1"
                  min="0"
                  value={form.fat_g}
                  onChange={(e) => setForm({ ...form, fat_g: e.target.value })}
                  className="input-field"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-500 dark:text-slate-300">
                  Fiber (g)
                </label>
                <input
                  type="number"
                  step="0.1"
                  min="0"
                  value={form.fiber_g}
                  onChange={(e) => setForm({ ...form, fiber_g: e.target.value })}
                  className="input-field"
                />
              </div>
            </div>

            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <label className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-300">
                <input
                  type="checkbox"
                  checked={form.save_as_food_item}
                  onChange={(e) => setForm({ ...form, save_as_food_item: e.target.checked })}
                  className="rounded border-slate-600 bg-transparent text-[#B4F02E] focus:ring-[#B4F02E]"
                />
                Save to quick-pick food library
              </label>

              <button type="submit" disabled={saving} className="btn-volt">
                <Plus className="h-4 w-4" />
                {saving ? 'Saving...' : editingId ? 'Update Entry' : 'Add Food'}
              </button>
            </div>
          </form>

          {/* Quick Pick Food Library */}
          <div className="card space-y-3">
            <h2 className="text-sm font-bold">Quick-Pick Foods</h2>
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-slate-400" />
              <input
                type="text"
                value={foodSearch}
                onChange={(e) => setFoodSearch(e.target.value)}
                placeholder="Search saved foods..."
                className="input-field pl-9"
              />
            </div>
            <div className="max-h-60 space-y-2 overflow-y-auto pr-1">
              {foods.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => pickFoodItem(item)}
                  className="card-inner flex w-full items-center gap-3 text-left transition hover:border-[#B4F02E]/40"
                >
                  <img
                    src="/images/meal-bowl.jpg"
                    alt=""
                    className="h-10 w-10 shrink-0 rounded-xl object-cover"
                  />
                  <div className="min-w-0">
                    <p className="truncate text-xs font-bold">{item.name}</p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      {item.default_quantity} {item.default_unit} · {item.calories} kcal ·{' '}
                      {item.protein_g}g P
                    </p>
                  </div>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Meals Section Header + Meal-wise Cards (matching Nutrition Meals list) */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-bold">Meals</h2>
          <button
            type="button"
            onClick={() => {
              setShowForm(true)
              window.scrollTo({ top: 200, behavior: 'smooth' })
            }}
            className="flex h-8 w-8 items-center justify-center rounded-full bg-[#B4F02E] text-[#090A0F] shadow-md transition hover:bg-[#C4F549]"
            title="Add meal"
          >
            <Plus className="h-4 w-4 stroke-[2.5]" />
          </button>
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          {MEALS.map((meal) => {
            const group = data?.by_meal?.[meal] || { totals: {}, logs: [] }
            return (
              <div key={meal} className="card space-y-3">
                <div className="flex items-center justify-between border-b border-slate-100 pb-3 dark:border-white/[0.06]">
                  <div className="flex items-center gap-3">
                    <img
                      src="/images/meal-bowl.jpg"
                      alt={meal}
                      className="h-11 w-11 rounded-2xl object-cover"
                    />
                    <div>
                      <h3 className="text-sm font-bold">{meal}</h3>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        {group.logs?.length || 0} item(s) · {group.totals?.protein_g || 0}g Protein
                      </p>
                    </div>
                  </div>
                  <div className="text-right">
                    <span className="text-sm font-extrabold text-slate-900 dark:text-white">
                      {group.totals?.calories || 0}
                    </span>
                    <span className="ml-1 text-xs text-slate-400">kcal</span>
                  </div>
                </div>

                {group.logs?.length > 0 ? (
                  <div className="space-y-2">
                    {group.logs.map((log) => (
                      <div
                        key={log.id}
                        className="card-inner flex items-center justify-between gap-2"
                      >
                        <div className="min-w-0">
                          <p className="truncate text-xs font-bold">{log.food_name}</p>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400">
                            {log.quantity} {log.unit} · {log.calories} kcal · {log.protein_g}g P ·{' '}
                            {log.carbs_g}g C · {log.fat_g}g F
                          </p>
                        </div>
                        <div className="flex shrink-0 items-center gap-1">
                          <button
                            type="button"
                            onClick={() => startEdit(log)}
                            className="rounded-lg p-1.5 text-slate-400 hover:bg-white/5 hover:text-white"
                          >
                            <Edit2 className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDelete(log.id)}
                            className="rounded-lg p-1.5 text-rose-400 hover:bg-rose-500/10"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="flex items-center gap-2 py-1 text-xs text-slate-500 dark:text-slate-400">
                    <Utensils className="h-3.5 w-3.5" /> No items logged for {meal}.
                  </p>
                )}
              </div>
            )
          })}
        </div>
      </div>

      {/* Averages & Trend Chart */}
      <div className="card space-y-4">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <h2 className="text-sm font-bold">Calorie &amp; Protein Trends (Last 30 Days)</h2>
          <div className="flex gap-4 text-xs text-slate-500 dark:text-slate-400">
            <span>
              7d Avg: <strong className="text-white">{data?.weekly_averages?.calories || 0} kcal</strong> /{' '}
              <strong className="text-[#B4F02E]">{data?.weekly_averages?.protein_g || 0}g P</strong>
            </span>
            <span>
              30d Avg: <strong className="text-white">{data?.monthly_averages?.calories || 0} kcal</strong> /{' '}
              <strong className="text-violet-400">{data?.monthly_averages?.protein_g || 0}g P</strong>
            </span>
          </div>
        </div>

        {data?.daily_trends?.length > 0 ? (
          <div className="h-60">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={data.daily_trends}>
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
            title="No nutrition history yet"
            description="Log meals across dates to see calorie and protein intake averages."
          />
        )}
      </div>
        </>
      )}
    </div>
  )
}
