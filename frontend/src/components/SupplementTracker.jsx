import { useCallback, useEffect, useState } from 'react'
import { CheckCircle2, Edit2, Package, Pill, Plus, Trash2 } from 'lucide-react'
import { apiRequest, todayISO } from '../lib/api'
import { EmptyState, ErrorBanner, LoadingSpinner } from './UIStates'

const CATEGORY_PRESETS = [
  'Protein',
  'Creatine',
  'Vitamin / Mineral',
  'Medicine / Health',
  'Pre-Workout',
  'Custom',
]

const SUBTYPE_SUGGESTIONS = {
  Protein: ['Whey', 'Soy', 'Yeast', 'Casein', 'Plant Blend'],
  Creatine: ['Monohydrate', 'HCL', 'Micronized'],
  'Vitamin / Mineral': ['Magnesium', 'Vitamin D3', 'Multivitamin', 'Omega-3 / Fish Oil', 'Zinc'],
  'Medicine / Health': ['Magnesium', 'Ashwagandha', 'Probiotic', 'Electrolytes', 'Joint Support'],
  'Pre-Workout': ['Citrulline', 'Caffeine', 'Pre-Workout Blend'],
  Custom: [],
}

const EMPTY_FORM = {
  category: 'Protein',
  customCategory: '',
  sub_type: 'Whey',
  name: '',
  brand: '',
  pack_size: '',
  started_at: todayISO(),
  finished_at: '',
  notes: '',
}

export default function SupplementTracker() {
  const [data, setData] = useState(null)
  const [filterCat, setFilterCat] = useState('All')
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [editingId, setEditingId] = useState(null)
  const [form, setForm] = useState(EMPTY_FORM)

  const loadSupplements = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const res = await apiRequest('/api/supplements', {
        params: filterCat !== 'All' ? { category: filterCat } : undefined,
      })
      setData(res)
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }, [filterCat])

  useEffect(() => {
    loadSupplements()
  }, [loadSupplements])

  const resetForm = () => {
    setEditingId(null)
    setForm({ ...EMPTY_FORM, started_at: todayISO() })
  }

  const handleCategoryChange = (cat) => {
    const firstSub = SUBTYPE_SUGGESTIONS[cat]?.[0] || ''
    setForm((prev) => ({
      ...prev,
      category: cat,
      sub_type: firstSub,
    }))
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')
    setSaving(true)
    const resolvedCategory =
      form.category === 'Custom'
        ? form.customCategory.trim() || 'Custom'
        : form.category
    try {
      const payload = {
        category: resolvedCategory,
        sub_type: form.sub_type.trim() || null,
        name: form.name.trim(),
        brand: form.brand.trim() || null,
        pack_size: form.pack_size.trim() || null,
        started_at: form.started_at,
        finished_at: form.finished_at || null,
        notes: form.notes.trim() || null,
      }
      if (editingId) {
        await apiRequest(`/api/supplements/${editingId}`, {
          method: 'PUT',
          body: { ...payload, clear_finished_at: !form.finished_at },
        })
      } else {
        await apiRequest('/api/supplements', { method: 'POST', body: payload })
      }
      resetForm()
      await loadSupplements()
    } catch (err) {
      setError(err.message)
    } finally {
      setSaving(false)
    }
  }

  const startEdit = (item) => {
    const isPreset = CATEGORY_PRESETS.includes(item.category) && item.category !== 'Custom'
    setEditingId(item.id)
    setForm({
      category: isPreset ? item.category : 'Custom',
      customCategory: isPreset ? '' : item.category,
      sub_type: item.sub_type || '',
      name: item.name,
      brand: item.brand || '',
      pack_size: item.pack_size || '',
      started_at: item.started_at,
      finished_at: item.finished_at || '',
      notes: item.notes || '',
    })
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const markPacketOver = async (id) => {
    setError('')
    try {
      await apiRequest(`/api/supplements/${id}/finish`, {
        method: 'POST',
        params: { finished_at: todayISO() },
      })
      await loadSupplements()
    } catch (err) {
      setError(err.message)
    }
  }

  const handleDelete = async (id) => {
    setError('')
    try {
      await apiRequest(`/api/supplements/${id}`, { method: 'DELETE' })
      if (editingId === id) resetForm()
      await loadSupplements()
    } catch (err) {
      setError(err.message)
    }
  }

  if (loading && !data) return <LoadingSpinner label="Loading supplements & packs..." />

  const lastByCat = data?.last_started_by_category || {}
  const lastProtein = lastByCat.Protein
  const lastCreatine = lastByCat.Creatine
  const lastMed = lastByCat['Medicine / Health'] || lastByCat['Vitamin / Mineral']
  const activeList = data?.active || []
  const historyList = data?.history || []

  const knownCategories = [
    'All',
    ...Array.from(
      new Set([
        'Protein',
        'Creatine',
        'Vitamin / Mineral',
        'Medicine / Health',
        ...Object.keys(lastByCat),
      ])
    ),
  ]

  const suggestions = SUBTYPE_SUGGESTIONS[form.category] || []

  return (
    <div className="space-y-6">
      <ErrorBanner message={error} onDismiss={() => setError('')} />

      {/* Last Started Spotlight Cards */}
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="card space-y-1.5">
          <div className="flex items-center justify-between">
            <span className="text-xs text-slate-400">Last Protein Started</span>
            {lastProtein?.sub_type && (
              <span className="rounded-full bg-violet-500/20 px-2.5 py-0.5 text-[10px] font-bold text-violet-300">
                {lastProtein.sub_type}
              </span>
            )}
          </div>
          {lastProtein ? (
            <>
              <p className="truncate text-base font-extrabold">{lastProtein.name}</p>
              <p className="text-xs text-slate-400">
                Started: <strong className="text-white">{lastProtein.started_at}</strong> ·{' '}
                <span className="text-[#B4F02E]">{lastProtein.days_used}d</span>
              </p>
              <p className="text-[11px] text-slate-400">
                {lastProtein.status === 'active'
                  ? `Active pack${lastProtein.pack_size ? ` (${lastProtein.pack_size})` : ''}`
                  : `Packet over: ${lastProtein.finished_at}`}
              </p>
            </>
          ) : (
            <p className="text-xs text-slate-500">No protein packet logged yet.</p>
          )}
        </div>

        <div className="card space-y-1.5">
          <div className="flex items-center justify-between">
            <span className="text-xs text-slate-400">Last Creatine Started</span>
            {lastCreatine?.sub_type && (
              <span className="rounded-full bg-[#B4F02E]/15 px-2.5 py-0.5 text-[10px] font-bold text-[#B4F02E]">
                {lastCreatine.sub_type}
              </span>
            )}
          </div>
          {lastCreatine ? (
            <>
              <p className="truncate text-base font-extrabold">{lastCreatine.name}</p>
              <p className="text-xs text-slate-400">
                Started: <strong className="text-white">{lastCreatine.started_at}</strong> ·{' '}
                <span className="text-[#B4F02E]">{lastCreatine.days_used}d</span>
              </p>
              <p className="text-[11px] text-slate-400">
                {lastCreatine.status === 'active'
                  ? 'Currently using'
                  : `Finished: ${lastCreatine.finished_at}`}
              </p>
            </>
          ) : (
            <p className="text-xs text-slate-500">No creatine pack logged yet.</p>
          )}
        </div>

        <div className="card space-y-1.5">
          <div className="flex items-center justify-between">
            <span className="text-xs text-slate-400">Health / Medicine (Mag, etc.)</span>
            <Pill className="h-4 w-4 text-amber-400" />
          </div>
          {lastMed ? (
            <>
              <p className="truncate text-base font-extrabold">
                {lastMed.sub_type ? `${lastMed.sub_type} · ` : ''}
                {lastMed.name}
              </p>
              <p className="text-xs text-slate-400">
                Started: <strong className="text-white">{lastMed.started_at}</strong> ·{' '}
                <span className="text-[#B4F02E]">{lastMed.days_used}d</span>
              </p>
              <p className="text-[11px] text-slate-400">
                {activeList.length} active pack(s) tracked
              </p>
            </>
          ) : (
            <p className="text-xs text-slate-500">Log Magnesium, D3, Omega-3, etc. below.</p>
          )}
        </div>
      </div>

      {/* Add / Edit Supplement Pack Form */}
      <form onSubmit={handleSubmit} className="card space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-bold">
            {editingId ? 'Edit Supplement / Pack Record' : 'Log New Protein Pack / Supplement'}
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
              Category
            </label>
            <select
              value={form.category}
              onChange={(e) => handleCategoryChange(e.target.value)}
              className="input-field"
            >
              {CATEGORY_PRESETS.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          {form.category === 'Custom' && (
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-500 dark:text-slate-300">
                Custom Category Name
              </label>
              <input
                type="text"
                required
                value={form.customCategory}
                onChange={(e) => setForm({ ...form, customCategory: e.target.value })}
                placeholder="e.g. Electrolytes, Joint Care"
                className="input-field"
              />
            </div>
          )}

          <div className={form.category === 'Custom' ? '' : 'sm:col-span-2'}>
            <label className="mb-1 block text-xs font-medium text-slate-500 dark:text-slate-300">
              Type / Variant (e.g. Whey, Soy, Yeast, Magnesium)
            </label>
            <input
              type="text"
              value={form.sub_type}
              onChange={(e) => setForm({ ...form, sub_type: e.target.value })}
              placeholder="Whey, Soy, Yeast, Monohydrate, Magnesium..."
              className="input-field"
            />
            {suggestions.length > 0 && (
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {suggestions.map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => setForm({ ...form, sub_type: s })}
                    className={`rounded-lg px-2 py-0.5 text-[10px] font-bold transition ${
                      form.sub_type === s
                        ? 'theme-brand-badge'
                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-white/[0.06] dark:text-slate-300'
                    }`}
                  >
                    {s}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-3">
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-500 dark:text-slate-300">
              Product / Supplement Name
            </label>
            <input
              type="text"
              required
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              placeholder="e.g. Raw Whey Isolate, Magnesium Glycinate"
              className="input-field"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-500 dark:text-slate-300">
              Brand (optional)
            </label>
            <input
              type="text"
              value={form.brand}
              onChange={(e) => setForm({ ...form, brand: e.target.value })}
              placeholder="e.g. ON, Nakpro, MuscleBlaze"
              className="input-field"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-500 dark:text-slate-300">
              Pack Size (optional)
            </label>
            <input
              type="text"
              value={form.pack_size}
              onChange={(e) => setForm({ ...form, pack_size: e.target.value })}
              placeholder="e.g. 2 kg, 1 kg, 250 g, 60 tabs"
              className="input-field"
            />
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-3">
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-500 dark:text-slate-300">
              Start Date
            </label>
            <input
              type="date"
              required
              value={form.started_at}
              onChange={(e) => setForm({ ...form, started_at: e.target.value })}
              className="input-field"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-500 dark:text-slate-300">
              Packet Over Date (leave blank if active)
            </label>
            <input
              type="date"
              value={form.finished_at}
              onChange={(e) => setForm({ ...form, finished_at: e.target.value })}
              className="input-field"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-500 dark:text-slate-300">
              Notes / Dosage (optional)
            </label>
            <input
              type="text"
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
              placeholder="e.g. 1 scoop/day, 1 tab before sleep"
              className="input-field"
            />
          </div>
        </div>

        <button type="submit" disabled={saving} className="btn-volt">
          <Plus className="h-4 w-4" />
          {saving ? 'Saving...' : editingId ? 'Update Record' : 'Save Pack / Supplement'}
        </button>
      </form>

      {/* Active Packs */}
      <div className="card space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="flex items-center gap-2 text-sm font-bold">
            <Package className="h-4 w-4 text-[#B4F02E]" />
            Currently Open / Active ({activeList.length})
          </h2>
        </div>

        {activeList.length > 0 ? (
          <div className="grid gap-3 md:grid-cols-2">
            {activeList.map((item) => (
              <div key={item.id} className="card-inner flex flex-col justify-between gap-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="rounded-md bg-violet-500/20 px-2 py-0.5 text-[10px] font-bold text-violet-300">
                        {item.category}
                      </span>
                      {item.sub_type && (
                        <span className="rounded-md bg-[#B4F02E]/15 px-2 py-0.5 text-[10px] font-bold text-[#B4F02E]">
                          {item.sub_type}
                        </span>
                      )}
                      {item.pack_size && (
                        <span className="text-[11px] text-slate-400">· {item.pack_size}</span>
                      )}
                    </div>
                    <p className="mt-1 truncate text-sm font-extrabold">{item.name}</p>
                    <p className="text-xs text-slate-400">
                      Started {item.started_at} · <strong>{item.days_used} days</strong> running
                      {item.brand ? ` · ${item.brand}` : ''}
                    </p>
                    {item.notes && <p className="mt-0.5 text-[11px] text-slate-400">{item.notes}</p>}
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.06] pt-2">
                  <button
                    type="button"
                    onClick={() => markPacketOver(item.id)}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#B4F02E]/15 px-3 py-1.5 text-xs font-bold text-[#B4F02E] transition hover:bg-[#B4F02E] hover:text-[#090A0F]"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Mark Packet Over
                  </button>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => startEdit(item)}
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-white/5 hover:text-white"
                      title="Edit"
                    >
                      <Edit2 className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(item.id)}
                      className="rounded-lg p-1.5 text-rose-400 hover:bg-rose-500/10"
                      title="Delete"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <EmptyState
            icon={Package}
            title="No active protein packs or supplements"
            description="Add your current Whey/Soy/Yeast protein, Creatine, or Magnesium pack above to track start and finish dates."
          />
        )}
      </div>

      {/* Complete Supplement & Pack History */}
      <div className="card space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-bold">Supplement &amp; Pack History</h2>
          <div className="flex flex-wrap gap-1.5">
            {knownCategories.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setFilterCat(cat)}
                className={`rounded-xl px-2.5 py-1 text-[11px] font-bold transition ${
                  filterCat === cat
                    ? 'nav-active-pill'
                    : 'bg-slate-100 text-slate-600 dark:bg-white/[0.06] dark:text-slate-300'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        {historyList.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 text-slate-500 dark:border-white/10 dark:text-slate-400">
                <tr>
                  <th className="py-2 pr-3">Product</th>
                  <th className="py-2 pr-3">Category / Type</th>
                  <th className="py-2 pr-3">Pack</th>
                  <th className="py-2 pr-3">Started</th>
                  <th className="py-2 pr-3">Over</th>
                  <th className="py-2 pr-3">Duration</th>
                  <th className="py-2 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-white/[0.06]">
                {historyList.map((r) => (
                  <tr key={r.id}>
                    <td className="py-2.5 pr-3 font-semibold">
                      {r.name}
                      {r.brand && (
                        <p className="text-[10px] font-normal text-slate-400">{r.brand}</p>
                      )}
                    </td>
                    <td className="py-2.5 pr-3">
                      <span>{r.category}</span>
                      {r.sub_type && (
                        <span className="ml-1.5 rounded bg-white/10 px-1.5 py-0.5 text-[10px] font-semibold">
                          {r.sub_type}
                        </span>
                      )}
                    </td>
                    <td className="py-2.5 pr-3">{r.pack_size || '—'}</td>
                    <td className="py-2.5 pr-3 whitespace-nowrap">{r.started_at}</td>
                    <td className="py-2.5 pr-3 whitespace-nowrap">
                      {r.finished_at ? (
                        r.finished_at
                      ) : (
                        <span className="rounded-full bg-[#B4F02E]/15 px-2 py-0.5 text-[10px] font-bold text-[#B4F02E]">
                          Active
                        </span>
                      )}
                    </td>
                    <td className="py-2.5 pr-3 font-semibold">{r.days_used}d</td>
                    <td className="py-2.5 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => startEdit(r)}
                        className="rounded-lg p-1.5 text-slate-400 hover:bg-white/5 hover:text-white"
                      >
                        <Edit2 className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(r.id)}
                        className="rounded-lg p-1.5 text-rose-400 hover:bg-rose-500/10"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="text-xs text-slate-500 dark:text-slate-400">
            No supplement history recorded for this filter.
          </p>
        )}
      </div>
    </div>
  )
}
