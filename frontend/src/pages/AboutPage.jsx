import { Award, Compass, Dumbbell, Sparkles, UserCheck } from 'lucide-react'
import { BrandName } from '../components/UIStates'

export default function AboutPage({ onNavigate }) {

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      {/* Founder / Owner Hero Card */}
      <div className="card relative overflow-hidden p-6 sm:p-8">
        <div className="flex flex-col items-center gap-6 sm:flex-row sm:items-start">
          {/* Owner Photo with Theme Gradient Ring */}
          <div
            className="theme-brand-badge shrink-0 overflow-hidden rounded-3xl p-1 shadow-xl"
            style={{ background: 'linear-gradient(135deg, var(--accent-grad-from), var(--accent-grad-via), var(--accent-grad-to))' }}
          >
            <div className="h-44 w-44 overflow-hidden rounded-[20px] sm:h-48 sm:w-48">
              <img
                src="/images/owner-prashant.jpg"
                alt="Prashant Bhosale, Owner of LetMeFit"
                className="h-full w-full scale-110 object-cover object-center"
              />
            </div>
          </div>

          <div className="flex-1 space-y-3 text-center sm:text-left">
            <div className="flex flex-wrap items-center justify-center gap-2 sm:justify-start">
              <span className="theme-brand-badge inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-bold uppercase tracking-wider">
                <UserCheck className="h-3.5 w-3.5" /> Founder &amp; Owner
              </span>
              <span className="rounded-full bg-white/10 px-3 py-1 text-[11px] text-slate-600 dark:text-slate-300">
                <BrandName />
              </span>
            </div>

            <div>
              <h1 className="text-2xl font-black tracking-tight sm:text-3xl">
                Prashant Bhosale
              </h1>
              <p className="mt-1 text-xs font-medium text-slate-500 dark:text-slate-400">
                Creator &amp; Owner of LetMeFit | 360° Personal Gym, Nutrition &amp; Body Progress System
              </p>
            </div>

            <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300">
              LetMeFit was built around one simple belief: lasting fitness comes from measuring what
              matters every day, from consistent training and daily movement to disciplined
              nutrition and honest 15-day body check-ins, all in one distraction-free place.
            </p>

            <div className="flex flex-wrap justify-center gap-2 pt-1 sm:justify-start">
              <button
                type="button"
                onClick={() => onNavigate('dashboard')}
                className="btn-primary !py-2 text-xs"
              >
                <Dumbbell className="h-3.5 w-3.5" />
                Go to Dashboard
              </button>
              <button
                type="button"
                onClick={() => onNavigate('ai')}
                className="btn-volt !py-2 text-xs"
              >
                <Sparkles className="h-3.5 w-3.5" />
                Open AI Coach
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* My Vision */}
      <div className="card space-y-4">
        <div className="flex items-center gap-2.5">
          <div className="nav-active-pill flex h-10 w-10 items-center justify-center rounded-2xl">
            <Compass className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-base font-extrabold">My Vision</h2>
            <p className="text-[11px] font-semibold text-[#B4F02E]">
              Consistency · Discipline · Patience · Willpower
            </p>
          </div>
        </div>

        <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300">
          True transformation is built on four pillars: <strong>Consistency</strong>,{' '}
          <strong>Discipline</strong>, <strong>Patience</strong>, and <strong>Willpower</strong>.
          LetMeFit exists to keep fitness tracking simple, private, and complete by combining
          workouts, daily steps, 15-day measurements, Indian &amp; everyday home nutrition, and
          honest feedback so you stay steady long enough to see real results.
        </p>

        <div className="grid gap-2.5 pt-1 sm:grid-cols-2 lg:grid-cols-4">
          {[
            {
              title: 'Consistency',
              desc: 'Show up every day and log real workouts, steps, and meals without excuses.',
            },
            {
              title: 'Discipline',
              desc: 'Stick to the plan and hit daily targets even when motivation fades.',
            },
            {
              title: 'Patience',
              desc: 'Trust the 15-day check-ins and long-term trends over overnight fixes.',
            },
            {
              title: 'Willpower',
              desc: 'Push through tough sets, stay focused on your nutrition, and finish strong.',
            },
          ].map((pillar) => (
            <div key={pillar.title} className="card-inner space-y-1 text-xs">
              <div className="flex items-center gap-1.5 font-extrabold text-[#B4F02E]">
                <Award className="h-3.5 w-3.5 shrink-0 text-violet-400" />
                <span>{pillar.title}</span>
              </div>
              <p className="text-[11px] leading-relaxed text-slate-600 dark:text-slate-300">
                {pillar.desc}
              </p>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
