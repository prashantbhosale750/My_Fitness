export function BrandName({ className = '' }) {
  return (
    <span className={`tracking-tight ${className}`}>
      <span className="font-light">LetMe</span>
      <span className="font-black">Fit</span>
    </span>
  )
}

export function EmptyState({ icon: Icon, title, description, action }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-200 bg-slate-50/50 px-4 py-10 text-center dark:border-white/10 dark:bg-[#11121A]/60">
      {Icon && (
        <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-violet-500/15 text-violet-400">
          <Icon className="h-5 w-5" />
        </div>
      )}
      <h3 className="text-sm font-semibold text-slate-800 dark:text-white">{title}</h3>
      {description && (
        <p className="mt-1 max-w-sm text-xs text-slate-500 dark:text-slate-400">{description}</p>
      )}
      {action && <div className="mt-4">{action}</div>}
    </div>
  )
}

export function LoadingSpinner({ label = 'Loading...' }) {
  return (
    <div className="flex items-center justify-center py-12 text-sm text-slate-500 dark:text-slate-400">
      <div className="mr-2.5 h-4 w-4 animate-spin rounded-full border-2 border-[#B4F02E] border-t-transparent" />
      {label}
    </div>
  )
}

export function ErrorBanner({ message, onDismiss }) {
  if (!message) return null
  return (
    <div className="flex items-center justify-between rounded-2xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-600 dark:text-rose-300">
      <span>{message}</span>
      {onDismiss && (
        <button
          type="button"
          onClick={onDismiss}
          className="ml-3 text-xs font-semibold underline hover:no-underline"
        >
          Dismiss
        </button>
      )}
    </div>
  )
}

/** Circular SVG progress ring inspired by the mobile fitness kit */
export function ProgressRing({
  percent = 0,
  size = 112,
  strokeWidth = 10,
  color = 'purple',
  centerTop,
  centerBottom,
}) {
  const clamped = Math.max(0, Math.min(100, percent))
  const r = (size - strokeWidth) / 2
  const circ = 2 * Math.PI * r
  const offset = circ - (clamped / 100) * circ
  const gradId = `ring-grad-${color}-${size}`

  const stops =
    color === 'volt'
      ? ['#B4F02E', '#22C55E']
      : color === 'multi'
        ? ['#B4F02E', '#8B5CF6', '#F59E0B']
        : ['#A78BFA', '#7C3AED']

  return (
    <div className="relative inline-flex items-center justify-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <defs>
          <linearGradient id={gradId} x1="0%" y1="0%" x2="100%" y2="100%">
            {stops.map((c, idx) => (
              <stop
                key={idx}
                offset={`${(idx / Math.max(1, stops.length - 1)) * 100}%`}
                stopColor={c}
              />
            ))}
          </linearGradient>
        </defs>
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke="currentColor"
          strokeWidth={strokeWidth}
          className="text-slate-200 dark:text-white/[0.08]"
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={`url(#${gradId})`}
          strokeWidth={strokeWidth}
          strokeDasharray={circ}
          strokeDashoffset={offset}
          strokeLinecap="round"
          className="transition-all duration-500"
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
        {centerTop && (
          <span className="text-lg font-extrabold tracking-tight text-slate-900 dark:text-white">
            {centerTop}
          </span>
        )}
        {centerBottom && (
          <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
            {centerBottom}
          </span>
        )}
      </div>
    </div>
  )
}
