import { useEffect, useMemo, useState } from 'react'
import { Calculator, CheckCircle2, Ruler } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { apiRequest, todayISO } from '../lib/api'

const ZONES = {
  male: [
    { name: 'Essential', sub: 'Very Low', min: 2, max: 6, color: '#38BDF8', startDeg: 180, endDeg: 144 },
    { name: 'Athlete', sub: 'Low', min: 6, max: 14, color: '#B4F02E', startDeg: 144, endDeg: 108 },
    { name: 'Fitness', sub: 'Ideal', min: 14, max: 18, color: '#FACC15', startDeg: 108, endDeg: 72 },
    { name: 'Average', sub: 'High', min: 18, max: 25, color: '#FB923C', startDeg: 72, endDeg: 36 },
    { name: 'Obese', sub: 'Very High', min: 25, max: 45, color: '#F43F5E', startDeg: 36, endDeg: 0 },
  ],
  female: [
    { name: 'Essential', sub: 'Very Low', min: 10, max: 14, color: '#38BDF8', startDeg: 180, endDeg: 144 },
    { name: 'Athlete', sub: 'Low', min: 14, max: 21, color: '#B4F02E', startDeg: 144, endDeg: 108 },
    { name: 'Fitness', sub: 'Ideal', min: 21, max: 25, color: '#FACC15', startDeg: 108, endDeg: 72 },
    { name: 'Average', sub: 'High', min: 25, max: 32, color: '#FB923C', startDeg: 72, endDeg: 36 },
    { name: 'Obese', sub: 'Very High', min: 32, max: 50, color: '#F43F5E', startDeg: 36, endDeg: 0 },
  ],
}

export function computeNavyBodyFat({ gender, heightCm, waistCm, neckCm, hipCm }) {
  if (!heightCm || !waistCm || !neckCm || heightCm <= 0) return null
  let denom
  if (gender === 'female') {
    if (!hipCm || waistCm + hipCm - neckCm <= 0) return null
    denom =
      1.29579 -
      0.35004 * Math.log10(waistCm + hipCm - neckCm) +
      0.221 * Math.log10(heightCm)
  } else {
    if (waistCm - neckCm <= 0) return null
    denom =
      1.0324 -
      0.19077 * Math.log10(waistCm - neckCm) +
      0.15456 * Math.log10(heightCm)
  }
  if (!denom || denom <= 0) return null
  const pct = 495 / denom - 450
  if (!Number.isFinite(pct) || pct < 2 || pct > 75) return null
  return Math.round(pct * 10) / 10
}

function getZoneAndAngle(pct, gender) {
  const bands = ZONES[gender] || ZONES.male
  if (pct == null) return { zone: null, angle: 180 }

  for (const band of bands) {
    if (pct <= band.max || band === bands[bands.length - 1]) {
      const clamped = Math.max(band.min, Math.min(band.max, pct))
      const t = (clamped - band.min) / Math.max(1, band.max - band.min)
      const angle = band.startDeg - t * (band.startDeg - band.endDeg)
      return { zone: band, angle }
    }
  }
  return { zone: bands[bands.length - 1], angle: 0 }
}

function polarToCartesian(cx, cy, r, deg) {
  const rad = (-deg * Math.PI) / 180
  return {
    x: cx + r * Math.cos(rad),
    y: cy + r * Math.sin(rad),
  }
}

function describeArcBand(cx, cy, rInner, rOuter, startDeg, endDeg) {
  const p1 = polarToCartesian(cx, cy, rOuter, startDeg)
  const p2 = polarToCartesian(cx, cy, rOuter, endDeg)
  const p3 = polarToCartesian(cx, cy, rInner, endDeg)
  const p4 = polarToCartesian(cx, cy, rInner, startDeg)
  return [
    `M ${p1.x.toFixed(2)} ${p1.y.toFixed(2)}`,
    `A ${rOuter} ${rOuter} 0 0 1 ${p2.x.toFixed(2)} ${p2.y.toFixed(2)}`,
    `L ${p3.x.toFixed(2)} ${p3.y.toFixed(2)}`,
    `A ${rInner} ${rInner} 0 0 0 ${p4.x.toFixed(2)} ${p4.y.toFixed(2)}`,
    'Z',
  ].join(' ')
}

function cmToFeetDisplay(cm) {
  if (!cm) return '—'
  const totalInches = cm / 2.54
  const feet = Math.floor(totalInches / 12)
  const inches = Math.round(totalInches % 12)
  if (inches === 12) return `${feet + 1}'0"`
  return `${feet}'${inches}"`
}

export default function BodyFatMeter({ latestMeasurement, onSaved }) {
  const { user, updateSettings } = useAuth()

  const [gender, setGender] = useState(user?.gender || 'male')
  const [heightUnit, setHeightUnit] = useState('cm') // 'cm' | 'ft'
  const [circUnit, setCircUnit] = useState('cm') // 'cm' | 'in'

  const [heightCm, setHeightCm] = useState(user?.height_cm ? String(user.height_cm) : '175')
  const [weightKg, setWeightKg] = useState('')
  const [age, setAge] = useState(user?.age ? String(user.age) : '')
  const [neckVal, setNeckVal] = useState('')
  const [waistVal, setWaistVal] = useState('')
  const [hipVal, setHipVal] = useState('')

  const [saving, setSaving] = useState(false)
  const [saveMsg, setSaveMsg] = useState('')
  const [saveErr, setSaveErr] = useState('')

  useEffect(() => {
    if (user?.gender) setGender(user.gender)
    if (user?.height_cm) setHeightCm(String(user.height_cm))
    if (user?.age != null) setAge(String(user.age))
  }, [user?.gender, user?.height_cm, user?.age])

  useEffect(() => {
    if (!latestMeasurement) return
    const factor = circUnit === 'in' ? 1 / 2.54 : 1
    if (latestMeasurement.weight_kg != null && weightKg === '') {
      setWeightKg(String(latestMeasurement.weight_kg))
    }
    if (latestMeasurement.waist_cm != null && waistVal === '') {
      setWaistVal((latestMeasurement.waist_cm * factor).toFixed(1))
    }
    if (latestMeasurement.neck_cm != null && neckVal === '') {
      setNeckVal((latestMeasurement.neck_cm * factor).toFixed(1))
    }
    if (latestMeasurement.hip_cm != null && hipVal === '') {
      setHipVal((latestMeasurement.hip_cm * factor).toFixed(1))
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [latestMeasurement])

  const handleCircUnitSwitch = (nextUnit) => {
    if (nextUnit === circUnit) return
    const mult = nextUnit === 'in' ? 1 / 2.54 : 2.54
    const conv = (v) => (v !== '' && Number(v) > 0 ? (Number(v) * mult).toFixed(1) : v)
    setNeckVal((v) => conv(v))
    setWaistVal((v) => conv(v))
    setHipVal((v) => conv(v))
    setCircUnit(nextUnit)
  }

  const heightNumericCm = Number(heightCm) || 0
  const neckCm = neckVal ? Number(neckVal) * (circUnit === 'in' ? 2.54 : 1) : 0
  const waistCm = waistVal ? Number(waistVal) * (circUnit === 'in' ? 2.54 : 1) : 0
  const hipCm = hipVal ? Number(hipVal) * (circUnit === 'in' ? 2.54 : 1) : 0
  const weightNumericKg = Number(weightKg) || 0

  const computedPct = useMemo(
    () =>
      computeNavyBodyFat({
        gender,
        heightCm: heightNumericCm,
        waistCm,
        neckCm,
        hipCm,
      }),
    [gender, heightNumericCm, waistCm, neckCm, hipCm]
  )

  const displayPct = computedPct ?? latestMeasurement?.body_fat_pct ?? null
  const activeWeight = weightNumericKg || latestMeasurement?.weight_kg || null
  const fatMassKg =
    displayPct != null && activeWeight
      ? Math.round(activeWeight * (displayPct / 100) * 10) / 10
      : null
  const leanMassKg =
    fatMassKg != null && activeWeight
      ? Math.round((activeWeight - fatMassKg) * 10) / 10
      : null

  const { zone, angle } = getZoneAndAngle(displayPct, gender)
  const zones = ZONES[gender] || ZONES.male

  // Gauge geometry
  const cx = 160
  const cy = 158
  const rInner = 84
  const rOuter = 118
  const needleTip = polarToCartesian(cx, cy, 102, angle)
  const needleBaseA = polarToCartesian(cx, cy, 7, angle + 90)
  const needleBaseB = polarToCartesian(cx, cy, 7, angle - 90)

  const handleSaveSnapshot = async (e) => {
    e.preventDefault()
    setSaveErr('')
    setSaveMsg('')
    if (computedPct == null) {
      setSaveErr(
        gender === 'female'
          ? 'Enter valid Height, Waist, Neck, and Hip (with Waist + Hip > Neck) to calculate Body Fat.'
          : 'Enter valid Height, Waist, and Neck (with Waist > Neck) to calculate Body Fat.'
      )
      return
    }
    setSaving(true)
    try {
      await updateSettings({
        gender,
        height_cm: Math.round(heightNumericCm * 10) / 10,
        age: age ? Number(age) : null,
      })

      await apiRequest('/api/measurements', {
        method: 'POST',
        body: {
          measured_at: todayISO(),
          waist_cm: Math.round(waistCm * 10) / 10,
          neck_cm: Math.round(neckCm * 10) / 10,
          hip_cm: hipCm > 0 ? Math.round(hipCm * 10) / 10 : null,
          weight_kg: activeWeight ? Math.round(activeWeight * 10) / 10 : null,
          body_fat_pct: computedPct,
          notes: 'Body Fat Meter check-in',
        },
      })

      setSaveMsg(`Saved ${computedPct}% Body Fat (${zone?.name || ''}) to your measurements.`)
      if (onSaved) await onSaved()
    } catch (err) {
      setSaveErr(err.message)
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="card overflow-hidden !p-0">
      <div className="grid lg:grid-cols-12">
        {/* Left: Semi-Circular Body Fat Meter Gauge + Result Card */}
        <div className="relative flex flex-col items-center justify-between border-b border-slate-200 bg-gradient-to-br from-[#0F172A] via-[#131936] to-[#1B1336] p-5 text-white lg:col-span-5 lg:border-r lg:border-b-0 dark:border-white/[0.08]">
          <div className="flex w-full items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#B4F02E]/15 text-[#B4F02E]">
                <Calculator className="h-4 w-4" />
              </div>
              <div>
                <h2 className="text-sm font-bold leading-tight">Body Fat Meter</h2>
                <p className="text-[10px] text-slate-400">U.S. Navy Formula · ACE Scale</p>
              </div>
            </div>
            {zone && (
              <span
                className="rounded-full px-2.5 py-0.5 text-[11px] font-bold"
                style={{
                  backgroundColor: `${zone.color}22`,
                  color: zone.color,
                  border: `1px solid ${zone.color}55`,
                }}
              >
                {zone.name}
              </span>
            )}
          </div>

          <div className="my-2 w-full max-w-[320px]">
            <svg viewBox="0 0 320 182" className="w-full overflow-visible">
              {/* Outer tick ring */}
              <path
                d={(() => {
                  const pStart = polarToCartesian(cx, cy, 128, 180)
                  const pEnd = polarToCartesian(cx, cy, 128, 0)
                  return `M ${pStart.x.toFixed(2)} ${pStart.y.toFixed(2)} A 128 128 0 0 1 ${pEnd.x.toFixed(2)} ${pEnd.y.toFixed(2)}`
                })()}
                fill="none"
                stroke="rgba(255,255,255,0.22)"
                strokeWidth="1.2"
              />
              {Array.from({ length: 31 }, (_, i) => {
                const deg = 180 - i * 6
                const major = i % 6 === 0
                const p1 = polarToCartesian(cx, cy, 128, deg)
                const p2 = polarToCartesian(cx, cy, major ? 120 : 123, deg)
                return (
                  <line
                    key={deg}
                    x1={p1.x}
                    y1={p1.y}
                    x2={p2.x}
                    y2={p2.y}
                    stroke={major ? 'rgba(255,255,255,0.65)' : 'rgba(255,255,255,0.28)'}
                    strokeWidth={major ? 1.5 : 1}
                  />
                )
              })}

              {/* 5 Colored Arc Bands */}
              {zones.map((z) => {
                const midDeg = (z.startDeg + z.endDeg) / 2
                const labelPos = polarToCartesian(cx, cy, (rInner + rOuter) / 2, midDeg)
                const subPos = polarToCartesian(cx, cy, rInner - 11, midDeg)
                const rotateDeg = 90 - midDeg
                const isActive = zone?.name === z.name
                return (
                  <g key={z.name}>
                    <path
                      d={describeArcBand(cx, cy, rInner, rOuter, z.startDeg, z.endDeg)}
                      fill={z.color}
                      fillOpacity={isActive ? 0.96 : 0.78}
                      stroke="#11162B"
                      strokeWidth="1.5"
                    />
                    <text
                      x={labelPos.x}
                      y={labelPos.y}
                      fill="#0B0F1A"
                      fontSize="9.5"
                      fontWeight="800"
                      textAnchor="middle"
                      dominantBaseline="middle"
                      transform={`rotate(${rotateDeg}, ${labelPos.x}, ${labelPos.y})`}
                    >
                      {z.name}
                    </text>
                    <text
                      x={subPos.x}
                      y={subPos.y}
                      fill="rgba(226,232,240,0.8)"
                      fontSize="7.5"
                      fontWeight="600"
                      textAnchor="middle"
                      dominantBaseline="middle"
                      transform={`rotate(${rotateDeg}, ${subPos.x}, ${subPos.y})`}
                    >
                      {z.sub}
                    </text>
                  </g>
                )
              })}

              {/* Needle */}
              <g>
                <polygon
                  points={`${needleTip.x},${needleTip.y} ${needleBaseA.x},${needleBaseA.y} ${needleBaseB.x},${needleBaseB.y}`}
                  fill="#FFFFFF"
                />
                <circle cx={cx} cy={cy} r="9" fill="#FFFFFF" />
                <circle cx={cx} cy={cy} r="4.5" fill="#14151E" />
              </g>
            </svg>
          </div>

          {/* Result Card */}
          <div className="w-full rounded-2xl border border-white/10 bg-[#0B0D14]/85 p-3.5 backdrop-blur">
            <div className="flex items-center justify-between border-b border-white/10 pb-2">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                Result
              </span>
              {computedPct == null && latestMeasurement?.body_fat_pct != null && (
                <span className="text-[10px] text-slate-400">
                  Latest saved ({latestMeasurement.measured_at})
                </span>
              )}
            </div>

            {displayPct != null ? (
              <div className="mt-2.5 space-y-1.5 text-xs">
                <div className="flex items-center justify-between">
                  <span className="text-slate-300">Body Fat</span>
                  <span className="text-base font-extrabold" style={{ color: zone?.color || '#B4F02E' }}>
                    {displayPct}%{' '}
                    <span className="text-[11px] font-semibold text-slate-400">
                      ({zone?.name})
                    </span>
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-400">Fat Mass</span>
                  <span className="font-bold text-rose-400">
                    {fatMassKg != null ? `${fatMassKg} kg` : 'Add weight'}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-400">Lean Mass</span>
                  <span className="font-bold text-[#B4F02E]">
                    {leanMassKg != null ? `${leanMassKg} kg` : 'Add weight'}
                  </span>
                </div>
              </div>
            ) : (
              <p className="mt-2 text-xs text-slate-400">
                Enter your height, waist, and neck{gender === 'female' ? ', plus hip,' : ''} to
                see your live Body Fat %, Fat Mass, and Lean Mass.
              </p>
            )}
          </div>
        </div>

        {/* Right: Calculator Controls */}
        <form onSubmit={handleSaveSnapshot} className="flex flex-col justify-between p-5 lg:col-span-7 space-y-4">
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-base font-extrabold">Calculate Your Body Fat</h3>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Auto-fills from your profile &amp; latest measurements. Adjust to preview or save.
                </p>
              </div>
              <div className="inline-flex rounded-xl border border-slate-200 bg-slate-100 p-0.5 dark:border-white/10 dark:bg-[#0D0E14]">
                {[
                  ['cm', 'CM'],
                  ['in', 'IN'],
                ].map(([u, label]) => (
                  <button
                    key={u}
                    type="button"
                    onClick={() => handleCircUnitSwitch(u)}
                    className={`rounded-lg px-2.5 py-1 text-[11px] font-bold transition ${
                      circUnit === u
                        ? 'bg-violet-600 text-white'
                        : 'text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            {/* Gender */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <span className="mb-1.5 block text-xs font-medium text-slate-500 dark:text-slate-300">
                  Gender
                </span>
                <div className="inline-flex rounded-xl border border-slate-200 bg-slate-100 p-1 dark:border-white/10 dark:bg-[#0D0E14]">
                  {[
                    ['male', 'Male'],
                    ['female', 'Female'],
                  ].map(([g, label]) => (
                    <button
                      key={g}
                      type="button"
                      onClick={() => setGender(g)}
                      className={`rounded-lg px-4 py-1 text-xs font-bold transition ${
                        gender === g
                          ? 'bg-violet-600 text-white shadow'
                          : 'text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Height Unit Toggle */}
              <div>
                <span className="mb-1.5 block text-xs font-medium text-slate-500 dark:text-slate-300">
                  Height Unit
                </span>
                <div className="inline-flex rounded-xl border border-slate-200 bg-slate-100 p-1 dark:border-white/10 dark:bg-[#0D0E14]">
                  {[
                    ['cm', 'CM'],
                    ['ft', 'Feet'],
                  ].map(([u, label]) => (
                    <button
                      key={u}
                      type="button"
                      onClick={() => setHeightUnit(u)}
                      className={`rounded-lg px-3 py-1 text-xs font-bold transition ${
                        heightUnit === u
                          ? 'bg-[#B4F02E] text-[#0D0E14]'
                          : 'text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Height Slider */}
            <div className="rounded-2xl border border-slate-200/80 bg-slate-50/70 p-3 dark:border-white/[0.08] dark:bg-[#0D0E14]/60">
              <div className="mb-1.5 flex items-center justify-between">
                <span className="text-xs font-medium text-slate-500 dark:text-slate-300">Height</span>
                <span className="text-sm font-extrabold text-violet-500 dark:text-[#B4F02E]">
                  {heightUnit === 'ft'
                    ? `${cmToFeetDisplay(heightNumericCm)} (${Math.round(heightNumericCm)} cm)`
                    : `${Math.round(heightNumericCm)} cm (${cmToFeetDisplay(heightNumericCm)})`}
                </span>
              </div>
              <input
                type="range"
                min={120}
                max={220}
                step={0.5}
                value={heightNumericCm || 175}
                onChange={(e) => setHeightCm(e.target.value)}
                className="w-full accent-violet-500"
              />
              <div className="mt-1 flex justify-between text-[10px] text-slate-400">
                <span>{heightUnit === 'ft' ? "4'0\"" : '120 cm'}</span>
                <span>{heightUnit === 'ft' ? "5'7\"" : '170 cm'}</span>
                <span>{heightUnit === 'ft' ? "7'2\"" : '220 cm'}</span>
              </div>
            </div>

            {/* Numeric Inputs Grid */}
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-500 dark:text-slate-300">
                  Weight (kg)
                </label>
                <input
                  type="number"
                  step="0.1"
                  min="20"
                  max="350"
                  value={weightKg}
                  onChange={(e) => setWeightKg(e.target.value)}
                  placeholder="e.g. 72.5"
                  className="input-field"
                />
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
            </div>

            <div className="grid gap-3 sm:grid-cols-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-500 dark:text-slate-300">
                  Neck ({circUnit})
                </label>
                <input
                  type="number"
                  step="0.1"
                  min="5"
                  value={neckVal}
                  onChange={(e) => setNeckVal(e.target.value)}
                  placeholder={circUnit === 'in' ? '15.0' : '38.0'}
                  className="input-field"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-500 dark:text-slate-300">
                  Waist ({circUnit})
                </label>
                <input
                  type="number"
                  step="0.1"
                  min="10"
                  value={waistVal}
                  onChange={(e) => setWaistVal(e.target.value)}
                  placeholder={circUnit === 'in' ? '32.0' : '81.0'}
                  className="input-field"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-500 dark:text-slate-300">
                  Hip ({circUnit}){gender === 'female' ? ' *' : ' (opt)'}
                </label>
                <input
                  type="number"
                  step="0.1"
                  min="10"
                  value={hipVal}
                  onChange={(e) => setHipVal(e.target.value)}
                  placeholder={circUnit === 'in' ? '38.0' : '96.0'}
                  className="input-field"
                />
              </div>
            </div>
          </div>

          {saveErr && (
            <p className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs font-medium text-rose-400">
              {saveErr}
            </p>
          )}
          {saveMsg && (
            <p className="flex items-center gap-1.5 rounded-xl border border-[#B4F02E]/30 bg-[#B4F02E]/10 px-3 py-2 text-xs font-medium text-[#B4F02E]">
              <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
              {saveMsg}
            </p>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <span className="flex items-center gap-1.5 text-[11px] text-slate-400">
              <Ruler className="h-3.5 w-3.5 text-violet-400" />
              Updates your profile &amp; logs today&apos;s Body Fat %
            </span>
            <button type="submit" disabled={saving || computedPct == null} className="btn-volt">
              {saving ? 'Saving...' : 'Save Body Fat Reading'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
