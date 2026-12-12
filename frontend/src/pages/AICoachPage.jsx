import { useCallback, useEffect, useState } from 'react'
import {
  AlertTriangle,
  Award,
  Bot,
  Calendar,
  Flame,
  Info,
  MessageSquare,
  RefreshCw,
  Send,
  Sparkles,
  Trash2,
  TrendingUp,
  Utensils,
} from 'lucide-react'
import { apiRequest } from '../lib/api'
import { ErrorBanner, LoadingSpinner, ProgressRing } from '../components/UIStates'

const SUB_TABS = [
  { id: 'insights', label: 'Smart Insights', icon: Sparkles },
  { id: 'reports', label: 'Daily / Weekly / Monthly', icon: Calendar },
  { id: 'diet', label: 'Diet AI', icon: Utensils },
  { id: 'chat', label: 'AI Chat Coach', icon: MessageSquare },
]

function ReportCard({ title, badge, report, onRefresh, refreshing, children }) {
  const insights = report?.insights || {}
  return (
    <div className="card space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-base font-extrabold">{title}</h2>
            {badge && (
              <span className="rounded-full bg-violet-500/15 px-2.5 py-0.5 text-[10px] font-bold text-violet-300">
                {badge}
              </span>
            )}
            {report?.cached && (
              <span className="rounded-full bg-white/5 px-2 py-0.5 text-[10px] text-slate-400">
                Cached
              </span>
            )}
            {report?.used_fallback && (
              <span className="rounded-full bg-amber-500/15 px-2 py-0.5 text-[10px] font-semibold text-amber-300">
                Local Engine
              </span>
            )}
          </div>
          {report && (
            <p className="mt-0.5 text-[11px] text-slate-400">
              Period: {report.period_start} to {report.period_end} · {report.model}
            </p>
          )}
        </div>

        {onRefresh && (
          <button
            type="button"
            onClick={onRefresh}
            disabled={refreshing}
            className="btn-secondary !px-3 !py-1.5 text-xs"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        )}
      </div>

      {children}

      {insights.headline && (
        <div className="card-inner space-y-2">
          <p className="text-sm font-bold text-white">{insights.headline}</p>
          {insights.summary && (
            <p className="text-xs leading-relaxed text-slate-300">{insights.summary}</p>
          )}
        </div>
      )}

      {Array.isArray(insights.highlights) && insights.highlights.length > 0 && (
        <div className="space-y-1.5">
          <p className="text-xs font-bold uppercase tracking-wider text-[#B4F02E]">Highlights</p>
          <ul className="space-y-1 text-xs text-slate-300">
            {insights.highlights.map((h, i) => (
              <li key={i} className="flex items-start gap-2">
                <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-[#B4F02E]" />
                <span>{h}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {Array.isArray(insights.possible_factors) && insights.possible_factors.length > 0 && (
        <div className="space-y-1.5">
          <p className="text-xs font-bold uppercase tracking-wider text-amber-400">
            Possible Factors
          </p>
          <ul className="space-y-1 text-xs text-slate-300">
            {insights.possible_factors.map((item, i) => (
              <li key={i} className="flex items-start gap-2">
                <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-amber-400" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {Array.isArray(insights.suggestions) && insights.suggestions.length > 0 && (
        <div className="space-y-1.5">
          <p className="text-xs font-bold uppercase tracking-wider text-[#B4F02E]">
            Diet Suggestions
          </p>
          <ul className="space-y-1 text-xs text-slate-300">
            {insights.suggestions.map((s, i) => (
              <li key={i} className="flex items-start gap-2">
                <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-[#B4F02E]" />
                <span>{s}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {Array.isArray(insights.action_items) && insights.action_items.length > 0 && (
        <div className="space-y-1.5">
          <p className="text-xs font-bold uppercase tracking-wider text-violet-400">
            Next Actions
          </p>
          <ul className="space-y-1 text-xs text-slate-300">
            {insights.action_items.map((a, i) => (
              <li key={i} className="flex items-start gap-2">
                <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-violet-400" />
                <span>{a}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  )
}

export default function AICoachPage() {
  const [subTab, setSubTab] = useState('insights')
  const [statusInfo, setStatusInfo] = useState(null)
  const [loading, setLoading] = useState(true)
  const [refreshingKey, setRefreshingKey] = useState('')
  const [error, setError] = useState('')

  // Reports state
  const [smartInsights, setSmartInsights] = useState(null)
  const [progressCoach, setProgressCoach] = useState(null)
  const [plateau, setPlateau] = useState(null)
  const [motivation, setMotivation] = useState(null)
  const [dailyFeedback, setDailyFeedback] = useState(null)
  const [weeklyReport, setWeeklyReport] = useState(null)
  const [monthlyReport, setMonthlyReport] = useState(null)
  const [dietAI, setDietAI] = useState(null)

  // Chat state
  const [chatHistory, setChatHistory] = useState([])
  const [chatInput, setChatInput] = useState('')
  const [sendingChat, setSendingChat] = useState(false)

  const loadTab = useCallback(async (tab) => {
    setLoading(true)
    setError('')
    try {
      const st = await apiRequest('/api/ai/status')
      setStatusInfo(st)

      if (tab === 'insights') {
        const [si, pc, pl, mot] = await Promise.all([
          apiRequest('/api/ai/smart-insights'),
          apiRequest('/api/ai/progress-coach'),
          apiRequest('/api/ai/plateau'),
          apiRequest('/api/ai/daily-motivation'),
        ])
        setSmartInsights(si)
        setProgressCoach(pc)
        setPlateau(pl)
        setMotivation(mot)
      } else if (tab === 'reports') {
        const [df, wk, mo] = await Promise.all([
          apiRequest('/api/ai/daily-feedback'),
          apiRequest('/api/ai/weekly-report'),
          apiRequest('/api/ai/monthly-report'),
        ])
        setDailyFeedback(df)
        setWeeklyReport(wk)
        setMonthlyReport(mo)
      } else if (tab === 'diet') {
        const di = await apiRequest('/api/ai/diet-suggestions')
        setDietAI(di)
      } else if (tab === 'chat') {
        const msgs = await apiRequest('/api/ai/chat')
        setChatHistory(msgs)
      }
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadTab(subTab)
  }, [subTab, loadTab])

  const refreshReport = async (key, endpoint, setter) => {
    setRefreshingKey(key)
    setError('')
    try {
      const res = await apiRequest(endpoint, { params: { refresh: 'true' } })
      setter(res)
      const st = await apiRequest('/api/ai/status')
      setStatusInfo(st)
    } catch (err) {
      setError(err.message)
    } finally {
      setRefreshingKey('')
    }
  }

  const sendChat = async (textOverride) => {
    const msg = (textOverride ?? chatInput).trim()
    if (!msg) return
    setError('')
    setSendingChat(true)
    if (!textOverride) setChatInput('')
    try {
      const res = await apiRequest('/api/ai/chat', {
        method: 'POST',
        body: { message: msg },
      })
      setChatHistory((prev) => [...prev, res.user_message, res.assistant_message])
      const st = await apiRequest('/api/ai/status')
      setStatusInfo(st)
    } catch (err) {
      setError(err.message)
    } finally {
      setSendingChat(false)
    }
  }

  const clearChat = async () => {
    try {
      await apiRequest('/api/ai/chat', { method: 'DELETE' })
      setChatHistory([])
    } catch (err) {
      setError(err.message)
    }
  }

  return (
    <div className="space-y-6">
      {/* Header & Usage Status */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="flex items-center gap-2 text-xl font-extrabold tracking-tight sm:text-2xl">
            <Sparkles className="h-5 w-5 text-[#B4F02E]" />
            AI Fitness Intelligence
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Python-verified metrics paired with structured Gemini coaching insights.
          </p>
        </div>

        {statusInfo && (
          <div className="inline-flex items-center gap-2 rounded-2xl border border-white/[0.08] bg-[#14151E] px-3.5 py-2 text-xs">
            <Bot className="h-4 w-4 text-violet-400" />
            <span>
              {statusInfo.ai_enabled && statusInfo.provider_configured
                ? `${statusInfo.model} · ${statusInfo.calls_remaining_today}/${statusInfo.daily_limit} calls left today`
                : 'Deterministic Local Mode'}
            </span>
          </div>
        )}
      </div>

      {/* Sub-navigation Pills */}
      <div className="flex flex-wrap gap-2">
        {SUB_TABS.map((t) => {
          const Icon = t.icon
          const active = subTab === t.id
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setSubTab(t.id)}
              className={`inline-flex items-center gap-2 rounded-2xl px-4 py-2 text-xs font-bold transition ${
                active
                  ? 'bg-violet-600 text-white shadow-lg shadow-violet-600/25'
                  : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-white/[0.08] dark:bg-[#14151E] dark:text-slate-300 dark:hover:bg-[#1B1D29]'
              }`}
            >
              <Icon className={`h-3.5 w-3.5 ${active ? 'text-[#B4F02E]' : ''}`} />
              {t.label}
            </button>
          )
        })}
      </div>

      <ErrorBanner message={error} onDismiss={() => setError('')} />

      {loading ? (
        <LoadingSpinner label="Analyzing your fitness records..." />
      ) : (
        <>
          {/* TAB 1: SMART INSIGHTS, PROGRESS COACH, PLATEAU, DAILY MOTIVATION */}
          {subTab === 'insights' && (
            <div className="space-y-6">
              {motivation && (
                <div className="relative overflow-hidden rounded-3xl border border-[#B4F02E]/30 bg-gradient-to-r from-[#172013] via-[#14151E] to-[#1A1630] p-5">
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div className="space-y-1">
                      <span className="inline-flex items-center gap-1 rounded-full bg-[#B4F02E] px-2.5 py-0.5 text-[10px] font-bold uppercase text-[#090A0F]">
                        <Award className="h-3 w-3" /> Daily Motivation
                      </span>
                      <h2 className="text-lg font-extrabold text-white">
                        {motivation.insights?.headline}
                      </h2>
                      <p className="text-xs text-slate-300">
                        {motivation.insights?.appreciation_note || motivation.insights?.summary}
                      </p>
                      {motivation.metrics?.achievements_detected?.length > 0 && (
                        <div className="flex flex-wrap gap-1.5 pt-1">
                          {motivation.metrics.achievements_detected.map((ach, i) => (
                            <span
                              key={i}
                              className="rounded-xl bg-[#B4F02E]/15 px-2.5 py-1 text-[11px] font-semibold text-[#B4F02E]"
                            >
                              {ach}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        refreshReport('motivation', '/api/ai/daily-motivation', setMotivation)
                      }
                      disabled={refreshingKey === 'motivation'}
                      className="btn-secondary shrink-0 !px-3 !py-1.5 text-xs"
                    >
                      <RefreshCw
                        className={`h-3.5 w-3.5 ${
                          refreshingKey === 'motivation' ? 'animate-spin' : ''
                        }`}
                      />
                      Refresh
                    </button>
                  </div>
                </div>
              )}

              <div className="grid gap-6 lg:grid-cols-2">
                <ReportCard
                  title="Smart Insights (30d vs Prior 30d)"
                  badge="30-Day Compare"
                  report={smartInsights}
                  refreshing={refreshingKey === 'smart'}
                  onRefresh={() =>
                    refreshReport('smart', '/api/ai/smart-insights', setSmartInsights)
                  }
                >
                  {smartInsights?.metrics?.current_30_days && (
                    <div className="grid grid-cols-3 gap-2">
                      <div className="card-inner">
                        <p className="text-[10px] text-slate-400">Workouts (30d)</p>
                        <p className="text-base font-extrabold">
                          {smartInsights.metrics.current_30_days.workouts.sessions}
                        </p>
                        <p className="text-[10px] text-violet-400">
                          {smartInsights.metrics.comparisons.workouts_sessions_delta >= 0 ? '+' : ''}
                          {smartInsights.metrics.comparisons.workouts_sessions_delta} vs prior
                        </p>
                      </div>
                      <div className="card-inner">
                        <p className="text-[10px] text-slate-400">Avg Steps/Day</p>
                        <p className="text-base font-extrabold">
                          {smartInsights.metrics.current_30_days.steps.average_per_logged_day.toLocaleString()}
                        </p>
                        <p className="text-[10px] text-[#B4F02E]">
                          {smartInsights.metrics.comparisons.steps_avg_pct_change != null
                            ? `${smartInsights.metrics.comparisons.steps_avg_pct_change > 0 ? '+' : ''}${smartInsights.metrics.comparisons.steps_avg_pct_change}%`
                            : 'No prior baseline'}
                        </p>
                      </div>
                      <div className="card-inner">
                        <p className="text-[10px] text-slate-400">Avg Protein</p>
                        <p className="text-base font-extrabold">
                          {smartInsights.metrics.current_30_days.nutrition.avg_protein_g}g
                        </p>
                        <p className="text-[10px] text-amber-400">
                          {smartInsights.metrics.current_30_days.nutrition.avg_calories} kcal
                        </p>
                      </div>
                    </div>
                  )}
                </ReportCard>

                <ReportCard
                  title="AI Progress Coach"
                  badge="Holistic Review"
                  report={progressCoach}
                  refreshing={refreshingKey === 'coach'}
                  onRefresh={() =>
                    refreshReport('coach', '/api/ai/progress-coach', setProgressCoach)
                  }
                >
                  {progressCoach?.metrics && (
                    <div className="flex items-center justify-between rounded-2xl border border-white/[0.06] bg-[#1B1D29] p-3">
                      <div className="space-y-0.5 text-xs">
                        <p className="font-bold text-white">30-Day Consistency Score</p>
                        <p className="text-slate-400">
                          Weight:{' '}
                          {progressCoach.metrics.current_30_days.measurements.latest_weight_kg != null
                            ? `${progressCoach.metrics.current_30_days.measurements.latest_weight_kg} kg`
                            : 'Not logged'}
                        </p>
                      </div>
                      <ProgressRing
                        percent={progressCoach.metrics.consistency_score || 0}
                        size={64}
                        strokeWidth={6}
                        color="volt"
                        centerTop={`${progressCoach.metrics.consistency_score || 0}`}
                      />
                    </div>
                  )}
                </ReportCard>
              </div>

              <ReportCard
                title="Plateau Detection (~3 Weeks)"
                badge={
                  plateau?.metrics?.plateau_detected ? 'Stagnation Flagged' : 'Weight Monitor'
                }
                report={plateau}
                refreshing={refreshingKey === 'plateau'}
                onRefresh={() => refreshReport('plateau', '/api/ai/plateau', setPlateau)}
              >
                {plateau?.metrics && (
                  <div className="flex flex-wrap items-center gap-3 text-xs">
                    <span
                      className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1 font-bold ${
                        plateau.metrics.plateau_detected
                          ? 'bg-amber-500/15 text-amber-300'
                          : 'bg-[#B4F02E]/15 text-[#B4F02E]'
                      }`}
                    >
                      <AlertTriangle className="h-3.5 w-3.5" />
                      Status: {plateau.metrics.status.replace('_', ' ')}
                    </span>
                    <span className="text-slate-400">
                      Weigh-ins analyzed: {plateau.metrics.weight_entries_count} (span:{' '}
                      {plateau.metrics.span_days}d)
                    </span>
                    {plateau.metrics.net_weight_change_kg != null && (
                      <span className="text-slate-300">
                        Net change: {plateau.metrics.net_weight_change_kg > 0 ? '+' : ''}
                        {plateau.metrics.net_weight_change_kg} kg
                      </span>
                    )}
                  </div>
                )}
              </ReportCard>
            </div>
          )}

          {/* TAB 2: DAILY (NOON), WEEKLY (SUNDAY), MONTHLY (MONTH END) REPORTS */}
          {subTab === 'reports' && (
            <div className="grid gap-6 lg:grid-cols-2">
              <ReportCard
                title="Smart Daily Feedback (12 PM Noon)"
                badge="Yesterday Review"
                report={dailyFeedback}
                refreshing={refreshingKey === 'daily'}
                onRefresh={() =>
                  refreshReport('daily', '/api/ai/daily-feedback', setDailyFeedback)
                }
              >
                {dailyFeedback?.metrics && (
                  <div className="grid grid-cols-4 gap-2 text-center">
                    {[
                      ['Score', `${dailyFeedback.metrics.goal_achievement_pct}%`],
                      ['Steps', dailyFeedback.metrics.step_target_met ? 'Hit' : 'Missed'],
                      ['Protein', dailyFeedback.metrics.protein_target_met ? 'Hit' : 'Missed'],
                      ['Workout', dailyFeedback.metrics.workout_completed ? 'Done' : 'Rest'],
                    ].map(([k, v]) => (
                      <div key={k} className="card-inner">
                        <p className="text-[10px] text-slate-400">{k}</p>
                        <p className="text-sm font-extrabold">{v}</p>
                      </div>
                    ))}
                  </div>
                )}
              </ReportCard>

              <ReportCard
                title="Weekly Report (Sunday)"
                badge={`Consistency ${weeklyReport?.metrics?.consistency_score ?? 0}/100`}
                report={weeklyReport}
                refreshing={refreshingKey === 'weekly'}
                onRefresh={() =>
                  refreshReport('weekly', '/api/ai/weekly-report', setWeeklyReport)
                }
              >
                {weeklyReport?.metrics?.this_week && (
                  <div className="grid grid-cols-3 gap-2">
                    <div className="card-inner">
                      <p className="text-[10px] text-slate-400">Workouts</p>
                      <p className="text-base font-extrabold">
                        {weeklyReport.metrics.this_week.workouts.sessions}
                      </p>
                    </div>
                    <div className="card-inner">
                      <p className="text-[10px] text-slate-400">Steps</p>
                      <p className="text-base font-extrabold">
                        {weeklyReport.metrics.this_week.steps.total.toLocaleString()}
                      </p>
                    </div>
                    <div className="card-inner">
                      <p className="text-[10px] text-slate-400">Avg Protein</p>
                      <p className="text-base font-extrabold text-[#B4F02E]">
                        {weeklyReport.metrics.this_week.nutrition.avg_protein_g}g
                      </p>
                    </div>
                  </div>
                )}
              </ReportCard>

              <div className="lg:col-span-2">
                <ReportCard
                  title="Monthly Report (Final Calendar Day)"
                  badge={monthlyReport?.metrics?.month_label || 'Monthly'}
                  report={monthlyReport}
                  refreshing={refreshingKey === 'monthly'}
                  onRefresh={() =>
                    refreshReport('monthly', '/api/ai/monthly-report', setMonthlyReport)
                  }
                >
                  {monthlyReport?.metrics?.rewards?.length > 0 && (
                    <div className="flex flex-wrap gap-2">
                      {monthlyReport.metrics.rewards.map((rw, idx) => (
                        <span
                          key={idx}
                          className="inline-flex items-center gap-1.5 rounded-xl bg-violet-600/20 px-3 py-1 text-xs font-bold text-violet-300"
                        >
                          <TrendingUp className="h-3.5 w-3.5 text-[#B4F02E]" />
                          {rw}
                        </span>
                      ))}
                    </div>
                  )}
                </ReportCard>
              </div>
            </div>
          )}

          {/* TAB 3: DIET INTELLIGENCE */}
          {subTab === 'diet' && (
            <ReportCard
              title="Diet Analytics & AI Suggestions"
              badge={dietAI?.metrics?.profile?.dietary_preference || 'Nutrition'}
              report={dietAI}
              refreshing={refreshingKey === 'diet'}
              onRefresh={() => refreshReport('diet', '/api/ai/diet-suggestions', setDietAI)}
            >
              {dietAI?.metrics?.nutrition && (
                <div className="grid gap-3 sm:grid-cols-4">
                  <div className="card-inner">
                    <p className="text-[10px] text-slate-400">14d Avg Calories</p>
                    <p className="text-lg font-extrabold">
                      {dietAI.metrics.nutrition.avg_calories} kcal
                    </p>
                    <p className="text-[10px] text-slate-400">
                      Goal: {dietAI.metrics.nutrition.calorie_goal} kcal
                    </p>
                  </div>
                  <div className="card-inner">
                    <p className="text-[10px] text-slate-400">14d Avg Protein</p>
                    <p className="text-lg font-extrabold text-[#B4F02E]">
                      {dietAI.metrics.nutrition.avg_protein_g}g
                    </p>
                    <p className="text-[10px] text-slate-400">
                      Goal: {dietAI.metrics.nutrition.protein_goal_g}g
                    </p>
                  </div>
                  <div className="card-inner">
                    <p className="text-[10px] text-slate-400">Goal / Preference</p>
                    <p className="text-sm font-bold capitalize">
                      {dietAI.metrics.profile.fitness_goal.replace('_', ' ')}
                    </p>
                    <p className="text-[10px] capitalize text-violet-400">
                      {dietAI.metrics.profile.dietary_preference}
                    </p>
                  </div>
                  <div className="card-inner">
                    <p className="text-[10px] text-slate-400">Target Weight</p>
                    <p className="text-lg font-extrabold">
                      {dietAI.metrics.profile.target_weight_kg
                        ? `${dietAI.metrics.profile.target_weight_kg} kg`
                        : 'Not set'}
                    </p>
                    <p className="text-[10px] text-slate-400">Update in Profile</p>
                  </div>
                </div>
              )}
            </ReportCard>
          )}

          {/* TAB 4: AI CHAT COACH */}
          {subTab === 'chat' && (
            <div className="card space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-base font-extrabold">AI Chat Coach</h2>
                  <p className="text-xs text-slate-400">
                    Ask about your workouts, steps, diet averages, or measurements.
                  </p>
                </div>
                {chatHistory.length > 0 && (
                  <button
                    type="button"
                    onClick={clearChat}
                    className="btn-secondary !px-3 !py-1.5 text-xs text-rose-400"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Clear
                  </button>
                )}
              </div>

              <div className="flex flex-wrap gap-2">
                {[
                  'Summarize my last 7 days of training and nutrition',
                  'Am I hitting my daily protein and step goals?',
                  'How has my body weight and measurements changed?',
                ].map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    disabled={sendingChat}
                    onClick={() => sendChat(prompt)}
                    className="rounded-xl border border-white/10 bg-[#1B1D29] px-3 py-1.5 text-[11px] font-medium text-slate-300 transition hover:border-violet-500/40 hover:text-white"
                  >
                    {prompt}
                  </button>
                ))}
              </div>

              <div className="max-h-96 space-y-3 overflow-y-auto rounded-2xl border border-white/[0.06] bg-[#0B0C12] p-4">
                {chatHistory.length === 0 ? (
                  <p className="py-8 text-center text-xs text-slate-500">
                    Ask a question below. Responses are grounded strictly in your personal fitness
                    records.
                  </p>
                ) : (
                  chatHistory.map((m) => (
                    <div
                      key={m.id}
                      className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}
                    >
                      <div
                        className={`max-w-[85%] rounded-2xl px-4 py-2.5 text-xs leading-relaxed ${
                          m.role === 'user'
                            ? 'bg-violet-600 text-white'
                            : 'border border-white/[0.08] bg-[#14151E] text-slate-200'
                        }`}
                      >
                        <p className="whitespace-pre-wrap">{m.content}</p>
                      </div>
                    </div>
                  ))
                )}
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault()
                  sendChat()
                }}
                className="flex gap-2"
              >
                <input
                  type="text"
                  value={chatInput}
                  onChange={(e) => setChatInput(e.target.value)}
                  placeholder="Ask your AI Fitness Coach..."
                  className="input-field"
                />
                <button
                  type="submit"
                  disabled={sendingChat || !chatInput.trim()}
                  className="btn-volt shrink-0"
                >
                  <Send className="h-4 w-4" />
                  {sendingChat ? '...' : 'Send'}
                </button>
              </form>
            </div>
          )}

          {/* Disclaimer Banner */}
          <div className="flex items-start gap-2.5 rounded-2xl border border-white/[0.07] bg-[#14151E] p-3.5 text-[11px] text-slate-400">
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-violet-400" />
            <span>
              {smartInsights?.disclaimer ||
                'Informational fitness and nutrition insights only, not medical advice. Nutrition estimates and workout recommendations carry uncertainty.'}
            </span>
          </div>
        </>
      )}
    </div>
  )
}
