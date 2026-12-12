import { useCallback, useEffect, useState } from 'react'
import { Edit2, Plus, Ruler, Trash2 } from 'lucide-react'
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { apiRequest, formatShortDate, todayISO } from '../lib/api'
import BodyFatMeter from '../components/BodyFatMeter'
import { EmptyState, ErrorBanner, LoadingSpinner, ProgressRing } from '../components/UIStates'

const EMPTY_FORM = {
  measured_at: todayISO(),
  chest_cm: '',
  waist_cm: '',
  neck_cm: '',
  hip_cm: '',
  biceps_normal_cm: '',
  biceps_pumped_cm: '',
  thigh_cm: '',
  calf_cm: '',
  weight_kg: '',
  notes: '',
}

export default function MeasurementsPage() {
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const [editingId, setEditingId] = useState(null)
  const [form, setForm] = useState(EMPTY_FORM)

  const loadMeasurements = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const res = await apiRequest('/api/measurements')
      setData(res)
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadMeasurements()
  }, [loadMeasurements])

  const resetForm = () => {
    setEditingId(null)
    setForm({ ...EMPTY_FORM, measured_at: todayISO() })
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')
    setSaving(true)
    try {
      const payload = {
        measured_at: form.measured_at,
        chest_cm: form.chest_cm ? Number(form.chest_cm) : null,
        waist_cm: form.waist_cm ? Number(form.waist_cm) : null,
        neck_cm: form.neck_cm ? Number(form.neck_cm) : null,
        hip_cm: form.hip_cm ? Number(form.hip_cm) : null,
        biceps_normal_cm: form.biceps_normal_cm ? Number(form.biceps_normal_cm) : null,
        biceps_pumped_cm: form.biceps_pumped_cm ? Number(form.biceps_pumped_cm) : null,
        thigh_cm: form.thigh_cm ? Number(form.thigh_cm) : null,
        calf_cm: form.calf_cm ? Number(form.calf_cm) : null,
        weight_kg: form.weight_kg ? Number(form.weight_kg) : null,
        notes: form.notes.trim() || null,
      }
      if (editingId) {
        await apiRequest(`/api/measurements/${editingId}`, { method: 'PUT', body: payload })
      } else {
        await apiRequest('/api/measurements', { method: 'POST', body: payload })
      }
      resetForm()
      await loadMeasurements()
    } catch (err) {
      setError(err.message)
    } finally {
      setSaving(false)
    }
  }

  const startEdit = (rec) => {
    setEditingId(rec.id)
    setForm({
      measured_at: rec.measured_at,
      chest_cm: rec.chest_cm ?? '',
      waist_cm: rec.waist_cm ?? '',
      neck_cm: rec.neck_cm ?? '',
      hip_cm: rec.hip_cm ?? '',
      biceps_normal_cm: rec.biceps_normal_cm ?? '',
      biceps_pumped_cm: rec.biceps_pumped_cm ?? '',
      thigh_cm: rec.thigh_cm ?? '',
      calf_cm: rec.calf_cm ?? '',
      weight_kg: rec.weight_kg ?? '',
      notes: rec.notes ?? '',
    })
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const handleDelete = async (id) => {
    setError('')
    try {
      await apiRequest(`/api/measurements/${id}`, { method: 'DELETE' })
      if (editingId === id) resetForm()
      await loadMeasurements()
    } catch (err) {
      setError(err.message)
    }
  }

  if (loading && !data) return <LoadingSpinner label="Loading measurements..." />

  const chartData = [...(data?.records || [])].reverse()
  const interval = data?.interval_days || 15
  const daysSince = data?.days_since_last ?? 0
  const cyclePct = data?.latest ? Math.min(100, Math.round((daysSince / interval) * 100)) : 0

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-extrabold tracking-tight sm:text-2xl">Body Measurements</h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Track chest, waist, biceps (normal &amp; pumped), thigh, calf, and weight every{' '}
            {interval} days.
          </p>
        </div>

        {data?.next_due_date && (
          <div className="flex items-center gap-3 rounded-2xl border border-violet-500/30 bg-violet-500/10 px-3.5 py-2">
            <ProgressRing
              percent={cyclePct}
              size={44}
              strokeWidth={5}
              color="volt"
              centerTop={`${daysSince}d`}
            />
            <div className="text-xs">
              <p className="font-bold text-white">Next Check-In</p>
              <p className="text-violet-300">Due {data.next_due_date}</p>
            </div>
          </div>
        )}
      </div>

      <ErrorBanner message={error} onDismiss={() => setError('')} />

      {/* Body Fat Meter & Calculator */}
      <BodyFatMeter latestMeasurement={data?.latest} onSaved={loadMeasurements} />

      {/* Entry Form */}
      <form onSubmit={handleSubmit} className="card space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-bold">
            {editingId ? 'Edit Measurement Entry' : 'Record New Measurements'}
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

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-500 dark:text-slate-300">
              Date
            </label>
            <input
              type="date"
              required
              value={form.measured_at}
              onChange={(e) => setForm({ ...form, measured_at: e.target.value })}
              className="input-field"
            />
          </div>
          {[
            ['chest_cm', 'Chest (cm)', '102.5'],
            ['waist_cm', 'Waist (cm)', '81.0'],
            ['neck_cm', 'Neck (cm)', '38.0'],
            ['hip_cm', 'Hip (cm, optional)', '96.0'],
            ['biceps_normal_cm', 'Biceps - Normal (cm)', '35.0'],
            ['biceps_pumped_cm', 'Biceps - Pumped (cm)', '36.8'],
            ['thigh_cm', 'Thigh (cm)', '57.5'],
            ['calf_cm', 'Calf (cm)', '38.0'],
            ['weight_kg', 'Body Weight (kg, optional)', '75.4'],
          ].map(([key, label, placeholder]) => (
            <div key={key}>
              <label className="mb-1 block text-xs font-medium text-slate-500 dark:text-slate-300">
                {label}
              </label>
              <input
                type="number"
                step="0.1"
                min="1"
                value={form[key]}
                onChange={(e) => setForm({ ...form, [key]: e.target.value })}
                placeholder={placeholder}
                className="input-field"
              />
            </div>
          ))}
        </div>

        <div>
          <label className="mb-1 block text-xs font-medium text-slate-500 dark:text-slate-300">
            Notes (optional)
          </label>
          <input
            type="text"
            value={form.notes}
            onChange={(e) => setForm({ ...form, notes: e.target.value })}
            placeholder="Morning fasted check-in, post-arm day pump..."
            className="input-field"
          />
        </div>

        <button type="submit" disabled={saving} className="btn-volt">
          <Plus className="h-4 w-4" />
          {saving ? 'Saving...' : editingId ? 'Update Measurement' : 'Save Measurement'}
        </button>
      </form>

      {/* Latest vs Previous Comparison */}
      {data?.comparison?.length > 0 && (
        <div className="card">
          <h2 className="mb-3 text-sm font-bold">
            Latest vs Previous ({data.latest?.measured_at}
            {data.previous ? ` vs ${data.previous.measured_at}` : ''})
          </h2>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {data.comparison.map((item) => {
              const hasDiff = item.absolute_change !== null
              const isLowerBetter = item.field === 'waist_cm' || item.field === 'body_fat_pct'
              const positiveTone = isLowerBetter
                ? item.absolute_change <= 0
                : item.absolute_change >= 0
              return (
                <div key={item.field} className="card-inner">
                  <p className="text-xs text-slate-500 dark:text-slate-400">{item.label}</p>
                  <p className="mt-1 text-xl font-extrabold">
                    {item.current !== null ? `${item.current} ${item.unit}` : '—'}
                  </p>
                  {hasDiff ? (
                    <p
                      className={`mt-1 text-xs font-semibold ${
                        positiveTone ? 'text-[#B4F02E]' : 'text-amber-400'
                      }`}
                    >
                      {item.absolute_change > 0 ? '+' : ''}
                      {item.absolute_change} {item.unit} ({item.percent_change > 0 ? '+' : ''}
                      {item.percent_change}%)
                    </p>
                  ) : (
                    <p className="mt-1 text-xs text-slate-400">Baseline entry</p>
                  )}
                </div>
              )
            })}
          </div>
        </div>
      )}

      {/* Line Charts */}
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="card">
          <h2 className="mb-3 text-sm font-bold">Chest, Waist, Thigh &amp; Calf (cm)</h2>
          {chartData.length > 0 ? (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={chartData}>
                  <CartesianGrid strokeDasharray="3 3" strokeOpacity={0.12} />
                  <XAxis dataKey="measured_at" tickFormatter={formatShortDate} fontSize={11} stroke="#94a3b8" />
                  <YAxis domain={['auto', 'auto']} fontSize={11} unit=" cm" stroke="#94a3b8" />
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
                  <Legend />
                  <Line type="monotone" dataKey="chest_cm" name="Chest" stroke="#8B5CF6" strokeWidth={2.5} connectNulls />
                  <Line type="monotone" dataKey="waist_cm" name="Waist" stroke="#F59E0B" strokeWidth={2.5} connectNulls />
                  <Line type="monotone" dataKey="thigh_cm" name="Thigh" stroke="#B4F02E" strokeWidth={2.5} connectNulls />
                  <Line type="monotone" dataKey="calf_cm" name="Calf" stroke="#EC4899" strokeWidth={2.5} connectNulls />
                </LineChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <EmptyState
              icon={Ruler}
              title="No measurement trends yet"
              description="Add entries every 15 days to view chest, waist, thigh, and calf trends."
            />
          )}
        </div>

        <div className="card">
          <h2 className="mb-3 text-sm font-bold">Biceps: Normal vs Pumped (cm)</h2>
          {chartData.length > 0 ? (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={chartData}>
                  <CartesianGrid strokeDasharray="3 3" strokeOpacity={0.12} />
                  <XAxis dataKey="measured_at" tickFormatter={formatShortDate} fontSize={11} stroke="#94a3b8" />
                  <YAxis domain={['auto', 'auto']} fontSize={11} unit=" cm" stroke="#94a3b8" />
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
                  <Legend />
                  <Line
                    type="monotone"
                    dataKey="biceps_normal_cm"
                    name="Normal (cm)"
                    stroke="#A78BFA"
                    strokeWidth={2.5}
                    connectNulls
                  />
                  <Line
                    type="monotone"
                    dataKey="biceps_pumped_cm"
                    name="Pumped (cm)"
                    stroke="#B4F02E"
                    strokeWidth={2.5}
                    connectNulls
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <EmptyState
              icon={Ruler}
              title="No biceps comparison yet"
              description="Log normal and pumped biceps measurements to compare your arm progress."
            />
          )}
        </div>
      </div>

      {/* Complete Historical Table */}
      <div className="card">
        <h2 className="mb-3 text-sm font-bold">Measurement History</h2>
        {data?.records?.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 text-slate-500 dark:border-white/10 dark:text-slate-400">
                <tr>
                  <th className="py-2 pr-3">Date</th>
                  <th className="py-2 pr-3">Chest</th>
                  <th className="py-2 pr-3">Waist</th>
                  <th className="py-2 pr-3">Biceps N/P</th>
                  <th className="py-2 pr-3">Thigh</th>
                  <th className="py-2 pr-3">Calf</th>
                  <th className="py-2 pr-3">Weight</th>
                  <th className="py-2 pr-3">Body Fat</th>
                  <th className="py-2 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-white/[0.06]">
                {data.records.map((r) => (
                  <tr key={r.id}>
                    <td className="py-2.5 pr-3 font-semibold whitespace-nowrap">
                      {r.measured_at}
                      {r.notes && (
                        <p className="max-w-[160px] truncate text-[11px] font-normal text-slate-400">
                          {r.notes}
                        </p>
                      )}
                    </td>
                    <td className="py-2.5 pr-3">{r.chest_cm ?? '—'}</td>
                    <td className="py-2.5 pr-3">{r.waist_cm ?? '—'}</td>
                    <td className="py-2.5 pr-3">
                      {r.biceps_normal_cm ?? '—'} / {r.biceps_pumped_cm ?? '—'}
                    </td>
                    <td className="py-2.5 pr-3">{r.thigh_cm ?? '—'}</td>
                    <td className="py-2.5 pr-3">{r.calf_cm ?? '—'}</td>
                    <td className="py-2.5 pr-3">{r.weight_kg ? `${r.weight_kg} kg` : '—'}</td>
                    <td className="py-2.5 pr-3">
                      {r.body_fat_pct != null ? `${r.body_fat_pct}%` : '—'}
                    </td>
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
          <p className="text-xs text-slate-500 dark:text-slate-400">No measurements recorded yet.</p>
        )}
      </div>
    </div>
  )
}
