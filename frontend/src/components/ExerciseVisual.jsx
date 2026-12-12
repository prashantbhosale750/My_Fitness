import { Home, Dumbbell, X } from 'lucide-react'

/**
 * Resolve an exercise name/muscle_group to a distinct movement diagram key & beginner form cues.
 */
export function getExerciseGuide(exercise) {
  const name = (exercise?.name || '').toLowerCase()
  const aliases = (exercise?.aliases || '').toLowerCase()
  const muscle = exercise?.muscle_group || 'General'
  const isHome = aliases.includes('home') || aliases.includes('bodyweight')

  if (name.includes('incline') && name.includes('push')) {
    return {
      pattern: 'pushup_incline',
      isHome,
      cues: [
        'Place hands slightly wider than shoulders on an elevated sturdy surface or bench.',
        'Keep your body in a straight plank line and lower chest toward the edge.',
        'Press back up cleanly without flaring elbows.',
      ],
    }
  }
  if (name.includes('push-up') || name.includes('pushup')) {
    return {
      pattern: 'pushup',
      isHome,
      cues: [
        'Set hands shoulder-width apart (or closer for Diamond Push-Ups) with core braced.',
        'Lower your chest smoothly until elbows reach ~90 degrees.',
        'Drive through palms back to full lockout while keeping hips level.',
      ],
    }
  }
  if (name.includes('bench press') || (name.includes('chest') && name.includes('press'))) {
    return {
      pattern: 'bench_press',
      isHome,
      cues: [
        'Plant feet firmly, squeeze shoulder blades together on the bench.',
        'Lower the bar or dumbbells under control to mid/upper chest.',
        'Press up smoothly without bouncing at the bottom.',
      ],
    }
  }
  if (name.includes('fly') || name.includes('pec deck')) {
    return {
      pattern: 'chest_fly',
      isHome,
      cues: [
        'Keep a slight soft bend in your elbows throughout the arc.',
        'Open arms wide until you feel a controlled chest stretch.',
        'Squeeze chest muscles to bring hands back together.',
      ],
    }
  }
  if (name.includes('dip')) {
    return {
      pattern: 'dips',
      isHome,
      cues: [
        'Support bodyweight on parallel bars or a sturdy chair edge.',
        'Lower slowly until upper arms are roughly parallel to the floor.',
        'Press back up keeping shoulders down away from ears.',
      ],
    }
  }
  if (name.includes('pulldown') || name.includes('pull-up') || name.includes('pullup')) {
    return {
      pattern: 'pull_vertical',
      isHome,
      cues: [
        'Grip slightly wider than shoulder-width with chest lifted.',
        'Drive elbows down toward your sides until bar/chin clears upper chest.',
        'Control the return back to a full overhead stretch.',
      ],
    }
  }
  if (name.includes('row') || name.includes('face pull')) {
    return {
      pattern: 'row',
      isHome,
      cues: [
        'Maintain a neutral, braced spine and pull shoulder blades back first.',
        'Drive elbows back toward your hips/ribs without jerking.',
        'Pause briefly at contraction and lower under control.',
      ],
    }
  }
  if (name.includes('romanian') || name.includes('deadlift')) {
    return {
      pattern: 'deadlift',
      isHome,
      cues: [
        'Keep weight close to your shins/thighs with a flat back.',
        'Hinge hips backward while keeping a soft knee bend.',
        'Drive hips forward to stand tall and squeeze glutes.',
      ],
    }
  }
  if (name.includes('superman') || name.includes('snow angel')) {
    return {
      pattern: 'superman',
      isHome,
      cues: [
        'Lie face down on a mat with arms extended overhead.',
        'Gently lift chest, arms, and thighs off the floor using upper/lower back.',
        'Hold 1–2 seconds at the top and lower smoothly.',
      ],
    }
  }
  if (name.includes('pike')) {
    return {
      pattern: 'pike_pushup',
      isHome,
      cues: [
        'Form an inverted-V pike shape with hips high.',
        'Lower the top of your head gently between your hands.',
        'Press back up through shoulders while keeping hips elevated.',
      ],
    }
  }
  if (name.includes('lateral raise') || name.includes('arm circle')) {
    return {
      pattern: 'lateral_raise',
      isHome,
      cues: [
        'Keep a slight bend at the elbows and torso tall.',
        'Raise arms out to the sides up to shoulder height.',
        'Lower slowly rather than letting weights drop.',
      ],
    }
  }
  if (name.includes('shoulder press') || name.includes('arnold') || name.includes('overhead barbell')) {
    return {
      pattern: 'overhead_press',
      isHome,
      cues: [
        'Brace core and glutes so lower back stays neutral.',
        'Press weight straight overhead until arms align with ears.',
        'Lower smoothly back to shoulder/collarbone level.',
      ],
    }
  }
  if (name.includes('shrug')) {
    return {
      pattern: 'shrug',
      isHome,
      cues: [
        'Hold weights at your sides with arms straight.',
        'Elevate shoulders straight up toward your ears.',
        'Pause for a beat at the top and lower under control.',
      ],
    }
  }
  if (name.includes('curl')) {
    return {
      pattern: 'curl',
      isHome,
      cues: [
        'Pin elbows close to your ribs without swinging your torso.',
        'Curl weight up smoothly and squeeze biceps at the top.',
        'Lower all the way down under control for full stretch.',
      ],
    }
  }
  if (name.includes('pushdown') || name.includes('skull') || name.includes('tricep')) {
    return {
      pattern: 'tricep',
      isHome,
      cues: [
        'Keep upper arms locked in place at your sides or overhead.',
        'Extend forearms until elbows straighten cleanly.',
        'Control the return back to 90+ degrees of flexion.',
      ],
    }
  }
  if (name.includes('wall sit')) {
    return {
      pattern: 'wall_sit',
      isHome,
      cues: [
        'Slide back down a wall until thighs are parallel to the floor.',
        'Keep knees stacked directly over ankles and press heels down.',
        'Hold steady breathing evenly for your target seconds.',
      ],
    }
  }
  if (name.includes('squat') || name.includes('leg press')) {
    return {
      pattern: 'squat',
      isHome,
      cues: [
        'Set feet shoulder-width apart with toes slightly turned out.',
        'Sit hips back and down keeping knees tracking over toes.',
        'Drive through mid-foot and heels back to standing.',
      ],
    }
  }
  if (name.includes('lunge') || name.includes('split')) {
    return {
      pattern: 'lunge',
      isHome,
      cues: [
        'Take a controlled stride forward or backward with torso upright.',
        'Lower back knee toward the floor until both knees hit ~90 degrees.',
        'Push firmly through the front heel to return.',
      ],
    }
  }
  if (name.includes('glute bridge')) {
    return {
      pattern: 'glute_bridge',
      isHome,
      cues: [
        'Lie on your back with knees bent and feet flat hip-width apart.',
        'Drive through heels to lift hips until shoulders-to-knees align.',
        'Squeeze glutes for 1 second at the top and lower slowly.',
      ],
    }
  }
  if (name.includes('leg extension') || name.includes('leg curl')) {
    return {
      pattern: 'leg_machine',
      isHome,
      cues: [
        'Align the machine pivot with your knee joint and sit firmly.',
        'Move through a full controlled range without swinging.',
        'Pause briefly at peak contraction and lower slowly.',
      ],
    }
  }
  if (name.includes('calf')) {
    return {
      pattern: 'calf',
      isHome,
      cues: [
        'Place balls of feet on a step or flat floor with straight knees.',
        'Lower heels for a stretch, then rise onto tiptoes as high as possible.',
        'Pause 1 second at the top of every rep.',
      ],
    }
  }
  if (name.includes('plank')) {
    return {
      pattern: 'plank',
      isHome,
      cues: [
        'Place forearms under shoulders and squeeze glutes + abs.',
        'Keep a straight line from head to heels without hips sagging.',
        'Breathe steadily throughout the hold.',
      ],
    }
  }
  if (name.includes('mountain climber')) {
    return {
      pattern: 'mountain_climber',
      isHome,
      cues: [
        'Start in a strong high-plank position with wrists under shoulders.',
        'Drive one knee rapidly toward your chest while keeping hips low.',
        'Alternate legs smoothly in a controlled running rhythm.',
      ],
    }
  }
  if (name.includes('crunch') || name.includes('leg raise') || name.includes('twist') || name.includes('rollout')) {
    return {
      pattern: 'core',
      isHome,
      cues: [
        'Keep lower back pressed comfortably and engage abs before lifting.',
        'Move smoothly without pulling on your neck.',
        'Exhale on exertion and lower with control.',
      ],
    }
  }
  if (name.includes('jumping') || name.includes('burpee') || name.includes('high knee') || name.includes('skipping') || name.includes('treadmill') || name.includes('cycling') || name.includes('stair')) {
    return {
      pattern: 'cardio',
      isHome,
      cues: [
        'Land softly on the balls of your feet and keep core engaged.',
        'Maintain a steady, sustainable breathing rhythm.',
        'Log duration (reps = minutes) or rounds completed.',
      ],
    }
  }

  return {
    pattern: muscle === 'Cardio' ? 'cardio' : muscle === 'Legs' ? 'squat' : 'dumbbell_generic',
    isHome,
    cues: [
      'Warm up with 1 light set to dial in form and range of motion.',
      'Control both the lifting and lowering phases of every rep.',
      'Increase weight or reps gradually over time.',
    ],
  }
}

function ExerciseSVG({ pattern }) {
  // Clean dark-card SVG biomechanics illustration: #A78BFA body, #B4F02E weight/target/arrow
  switch (pattern) {
    case 'bench_press':
      return (
        <svg viewBox="0 0 80 80" className="h-full w-full" fill="none">
          <rect x="14" y="50" width="52" height="6" rx="3" fill="#475569" />
          <path d="M22 56v10M58 56v10" stroke="#475569" strokeWidth="4" strokeLinecap="round" />
          <circle cx="24" cy="40" r="6" fill="#A78BFA" />
          <path d="M30 44h24l8 12" stroke="#A78BFA" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M38 44V26" stroke="#E2E8F0" strokeWidth="4" strokeLinecap="round" />
          <path d="M22 26h32" stroke="#B4F02E" strokeWidth="4" strokeLinecap="round" />
          <rect x="18" y="20" width="5" height="12" rx="2" fill="#B4F02E" />
          <rect x="53" y="20" width="5" height="12" rx="2" fill="#B4F02E" />
          <path d="M40 16v-5m-3 3l3-3 3 3" stroke="#B4F02E" strokeWidth="2" strokeLinecap="round" />
        </svg>
      )
    case 'pushup':
    case 'pushup_incline':
      return (
        <svg viewBox="0 0 80 80" className="h-full w-full" fill="none">
          <path d="M10 62h60" stroke="#334155" strokeWidth="3" strokeLinecap="round" />
          {pattern === 'pushup_incline' && <rect x="50" y="44" width="18" height="18" rx="3" fill="#475569" />}
          <circle cx="56" cy={pattern === 'pushup_incline' ? 30 : 40} r="5.5" fill="#A78BFA" />
          <path
            d={pattern === 'pushup_incline' ? 'M50 36L20 58M52 38l4 8' : 'M50 45L18 58M52 46v14'}
            stroke="#A78BFA"
            strokeWidth="5"
            strokeLinecap="round"
          />
          <path d="M36 32v-8m-3 3l3-3 3 3" stroke="#B4F02E" strokeWidth="2.5" strokeLinecap="round" />
        </svg>
      )
    case 'chest_fly':
      return (
        <svg viewBox="0 0 80 80" className="h-full w-full" fill="none">
          <circle cx="40" cy="24" r="6" fill="#A78BFA" />
          <path d="M40 31v22M34 53l-4 14M46 53l4 14" stroke="#A78BFA" strokeWidth="5" strokeLinecap="round" />
          <path d="M40 36c-12 0-18-6-22-10M40 36c12 0 18-6 22-10" stroke="#E2E8F0" strokeWidth="4" strokeLinecap="round" />
          <circle cx="17" cy="25" r="4" fill="#B4F02E" />
          <circle cx="63" cy="25" r="4" fill="#B4F02E" />
          <path d="M24 20c8-4 24-4 32 0" stroke="#B4F02E" strokeWidth="2" strokeDasharray="3 3" />
        </svg>
      )
    case 'dips':
      return (
        <svg viewBox="0 0 80 80" className="h-full w-full" fill="none">
          <path d="M22 44v22M58 44v22M18 44h10M52 44h10" stroke="#475569" strokeWidth="4" strokeLinecap="round" />
          <circle cx="40" cy="24" r="6" fill="#A78BFA" />
          <path d="M40 31v20l-4 12M40 51l4 12" stroke="#A78BFA" strokeWidth="5" strokeLinecap="round" />
          <path d="M34 34l-9 10M46 34l9 10" stroke="#B4F02E" strokeWidth="4" strokeLinecap="round" />
        </svg>
      )
    case 'pull_vertical':
      return (
        <svg viewBox="0 0 80 80" className="h-full w-full" fill="none">
          <path d="M16 18h48" stroke="#B4F02E" strokeWidth="4" strokeLinecap="round" />
          <circle cx="40" cy="34" r="5.5" fill="#A78BFA" />
          <path d="M40 40v18l-4 12M40 58l4 12" stroke="#A78BFA" strokeWidth="5" strokeLinecap="round" />
          <path d="M34 40L26 20M46 40l8-20" stroke="#E2E8F0" strokeWidth="4" strokeLinecap="round" />
        </svg>
      )
    case 'row':
      return (
        <svg viewBox="0 0 80 80" className="h-full w-full" fill="none">
          <circle cx="52" cy="26" r="5.5" fill="#A78BFA" />
          <path d="M48 32L32 46v18M32 46l-10 18" stroke="#A78BFA" strokeWidth="5" strokeLinecap="round" />
          <path d="M46 34l-14 8" stroke="#E2E8F0" strokeWidth="4" strokeLinecap="round" />
          <circle cx="28" cy="44" r="5" fill="#B4F02E" />
          <path d="M14 44h10" stroke="#475569" strokeWidth="3" strokeDasharray="3 2" />
        </svg>
      )
    case 'deadlift':
      return (
        <svg viewBox="0 0 80 80" className="h-full w-full" fill="none">
          <circle cx="50" cy="26" r="5.5" fill="#A78BFA" />
          <path d="M46 32L32 44l-4 20M32 44l10 20" stroke="#A78BFA" strokeWidth="5" strokeLinecap="round" />
          <path d="M45 34l-4 18" stroke="#E2E8F0" strokeWidth="4" strokeLinecap="round" />
          <path d="M22 54h36" stroke="#B4F02E" strokeWidth="4" strokeLinecap="round" />
          <circle cx="22" cy="54" r="5" fill="#B4F02E" />
          <circle cx="58" cy="54" r="5" fill="#B4F02E" />
        </svg>
      )
    case 'superman':
      return (
        <svg viewBox="0 0 80 80" className="h-full w-full" fill="none">
          <path d="M10 60h60" stroke="#334155" strokeWidth="3" strokeLinecap="round" />
          <circle cx="56" cy="40" r="5" fill="#A78BFA" />
          <path d="M16 42c12 10 24 10 36 2" stroke="#A78BFA" strokeWidth="5" strokeLinecap="round" />
          <path d="M52 44l16-8" stroke="#B4F02E" strokeWidth="4" strokeLinecap="round" />
        </svg>
      )
    case 'pike_pushup':
      return (
        <svg viewBox="0 0 80 80" className="h-full w-full" fill="none">
          <path d="M10 62h60" stroke="#334155" strokeWidth="3" strokeLinecap="round" />
          <path d="M22 60l16-32 16 18v14" stroke="#A78BFA" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
          <circle cx="48" cy="50" r="5" fill="#B4F02E" />
        </svg>
      )
    case 'overhead_press':
      return (
        <svg viewBox="0 0 80 80" className="h-full w-full" fill="none">
          <circle cx="40" cy="32" r="5.5" fill="#A78BFA" />
          <path d="M40 39v16l-6 14M40 55l6 14" stroke="#A78BFA" strokeWidth="5" strokeLinecap="round" />
          <path d="M32 39l-6-18M48 39l6-18" stroke="#E2E8F0" strokeWidth="4" strokeLinecap="round" />
          <path d="M20 20h40" stroke="#B4F02E" strokeWidth="4" strokeLinecap="round" />
          <rect x="17" y="15" width="5" height="10" rx="2" fill="#B4F02E" />
          <rect x="58" y="15" width="5" height="10" rx="2" fill="#B4F02E" />
        </svg>
      )
    case 'lateral_raise':
      return (
        <svg viewBox="0 0 80 80" className="h-full w-full" fill="none">
          <circle cx="40" cy="24" r="5.5" fill="#A78BFA" />
          <path d="M40 31v22l-5 14M40 53l5 14" stroke="#A78BFA" strokeWidth="5" strokeLinecap="round" />
          <path d="M40 34H16M40 34h24" stroke="#E2E8F0" strokeWidth="4" strokeLinecap="round" />
          <rect x="12" y="30" width="6" height="8" rx="2" fill="#B4F02E" />
          <rect x="62" y="30" width="6" height="8" rx="2" fill="#B4F02E" />
        </svg>
      )
    case 'shrug':
      return (
        <svg viewBox="0 0 80 80" className="h-full w-full" fill="none">
          <circle cx="40" cy="24" r="5.5" fill="#A78BFA" />
          <path d="M40 31v22l-5 14M40 53l5 14" stroke="#A78BFA" strokeWidth="5" strokeLinecap="round" />
          <path d="M31 31v18M49 31v18" stroke="#E2E8F0" strokeWidth="4" strokeLinecap="round" />
          <circle cx="31" cy="52" r="4.5" fill="#B4F02E" />
          <circle cx="49" cy="52" r="4.5" fill="#B4F02E" />
          <path d="M24 27v-6m32 6v-6" stroke="#B4F02E" strokeWidth="2.5" strokeLinecap="round" />
        </svg>
      )
    case 'curl':
      return (
        <svg viewBox="0 0 80 80" className="h-full w-full" fill="none">
          <circle cx="38" cy="22" r="5.5" fill="#A78BFA" />
          <path d="M38 29v24l-5 14M38 53l5 14" stroke="#A78BFA" strokeWidth="5" strokeLinecap="round" />
          <path d="M38 33l4 12 12-8" stroke="#E2E8F0" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
          <circle cx="56" cy="36" r="5" fill="#B4F02E" />
        </svg>
      )
    case 'tricep':
      return (
        <svg viewBox="0 0 80 80" className="h-full w-full" fill="none">
          <circle cx="36" cy="22" r="5.5" fill="#A78BFA" />
          <path d="M36 29v24l-4 14M36 53l6 14" stroke="#A78BFA" strokeWidth="5" strokeLinecap="round" />
          <path d="M38 33v16l10 6" stroke="#E2E8F0" strokeWidth="4" strokeLinecap="round" />
          <path d="M52 16v38" stroke="#475569" strokeWidth="3" />
          <circle cx="50" cy="55" r="4.5" fill="#B4F02E" />
        </svg>
      )
    case 'wall_sit':
      return (
        <svg viewBox="0 0 80 80" className="h-full w-full" fill="none">
          <path d="M22 14v52M14 66h52" stroke="#475569" strokeWidth="4" strokeLinecap="round" />
          <circle cx="32" cy="28" r="5.5" fill="#A78BFA" />
          <path d="M30 35v15h18v15" stroke="#B4F02E" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      )
    case 'squat':
      return (
        <svg viewBox="0 0 80 80" className="h-full w-full" fill="none">
          <circle cx="42" cy="24" r="5.5" fill="#A78BFA" />
          <path d="M40 31l-8 14 14 6-4 16" stroke="#A78BFA" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M22 29h36" stroke="#B4F02E" strokeWidth="4" strokeLinecap="round" />
          <circle cx="20" cy="29" r="4.5" fill="#B4F02E" />
          <circle cx="60" cy="29" r="4.5" fill="#B4F02E" />
        </svg>
      )
    case 'lunge':
      return (
        <svg viewBox="0 0 80 80" className="h-full w-full" fill="none">
          <circle cx="40" cy="22" r="5.5" fill="#A78BFA" />
          <path d="M40 29v16l14 6v14M40 45l-12 12-10-4" stroke="#A78BFA" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
          <circle cx="54" cy="51" r="3" fill="#B4F02E" />
        </svg>
      )
    case 'glute_bridge':
      return (
        <svg viewBox="0 0 80 80" className="h-full w-full" fill="none">
          <path d="M10 62h60" stroke="#334155" strokeWidth="3" strokeLinecap="round" />
          <circle cx="20" cy="54" r="5" fill="#A78BFA" />
          <path d="M26 56l20-14 12 18" stroke="#B4F02E" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      )
    case 'leg_machine':
      return (
        <svg viewBox="0 0 80 80" className="h-full w-full" fill="none">
          <path d="M22 30v24h18" stroke="#475569" strokeWidth="5" strokeLinecap="round" />
          <circle cx="28" cy="22" r="5.5" fill="#A78BFA" />
          <path d="M28 29v20h18l14-6" stroke="#B4F02E" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      )
    case 'calf':
      return (
        <svg viewBox="0 0 80 80" className="h-full w-full" fill="none">
          <rect x="24" y="60" width="24" height="8" rx="2" fill="#475569" />
          <circle cx="40" cy="20" r="5.5" fill="#A78BFA" />
          <path d="M40 27v20l-2 13M40 47l4 13" stroke="#A78BFA" strokeWidth="5" strokeLinecap="round" />
          <path d="M54 56v-10m-3 3l3-3 3 3" stroke="#B4F02E" strokeWidth="2.5" strokeLinecap="round" />
        </svg>
      )
    case 'plank':
      return (
        <svg viewBox="0 0 80 80" className="h-full w-full" fill="none">
          <path d="M10 60h60" stroke="#334155" strokeWidth="3" strokeLinecap="round" />
          <circle cx="60" cy="40" r="5" fill="#A78BFA" />
          <path d="M16 56l38-12M54 44v14h8" stroke="#B4F02E" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      )
    case 'mountain_climber':
      return (
        <svg viewBox="0 0 80 80" className="h-full w-full" fill="none">
          <path d="M10 62h60" stroke="#334155" strokeWidth="3" strokeLinecap="round" />
          <circle cx="58" cy="34" r="5" fill="#A78BFA" />
          <path d="M54 39L18 58M54 40v20M44 46l-2 12" stroke="#B4F02E" strokeWidth="5" strokeLinecap="round" />
        </svg>
      )
    case 'core':
      return (
        <svg viewBox="0 0 80 80" className="h-full w-full" fill="none">
          <path d="M10 62h60" stroke="#334155" strokeWidth="3" strokeLinecap="round" />
          <circle cx="24" cy="40" r="5" fill="#A78BFA" />
          <path d="M28 45l12 12 16-18" stroke="#B4F02E" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      )
    case 'cardio':
      return (
        <svg viewBox="0 0 80 80" className="h-full w-full" fill="none">
          <circle cx="42" cy="18" r="5.5" fill="#A78BFA" />
          <path d="M42 25l-4 18-14 14M38 43l16 8 6 12" stroke="#A78BFA" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M40 28l-14-8M42 28l16-8" stroke="#B4F02E" strokeWidth="4" strokeLinecap="round" />
        </svg>
      )
    default:
      return (
        <svg viewBox="0 0 80 80" className="h-full w-full" fill="none">
          <g transform="translate(14 24) rotate(-18 26 16)">
            <rect x="0" y="6" width="7" height="20" rx="2.5" fill="#8B5CF6" />
            <rect x="9" y="2" width="7" height="28" rx="3" fill="#B4F02E" />
            <rect x="16" y="13" width="22" height="6" rx="3" fill="#E2E8F0" />
            <rect x="38" y="2" width="7" height="28" rx="3" fill="#B4F02E" />
            <rect x="47" y="6" width="7" height="20" rx="2.5" fill="#8B5CF6" />
          </g>
        </svg>
      )
  }
}

export function ExerciseThumbnail({ exercise, size = 'md', onClick }) {
  const { pattern } = getExerciseGuide(exercise)
  const dims = size === 'lg' ? 'h-24 w-24' : size === 'sm' ? 'h-9 w-9' : 'h-11 w-11'
  const Tag = onClick ? 'button' : 'div'

  return (
    <Tag
      type={onClick ? 'button' : undefined}
      onClick={onClick}
      title={onClick ? `View ${exercise?.name} form guide` : undefined}
      className={`${dims} shrink-0 overflow-hidden rounded-xl border border-white/10 bg-gradient-to-br from-[#231B38] to-[#11121A] p-1 ${
        onClick ? 'transition hover:border-[#B4F02E]/60 hover:scale-105' : ''
      }`}
    >
      <ExerciseSVG pattern={pattern} />
    </Tag>
  )
}

export function ExerciseGuideModal({ exercise, onClose, onAdd }) {
  if (!exercise) return null
  const guide = getExerciseGuide(exercise)

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
      <div className="card w-full max-w-md space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-base font-extrabold">{exercise.name}</h3>
              <span
                className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                  guide.isHome
                    ? 'bg-[#B4F02E]/15 text-[#B4F02E]'
                    : 'bg-violet-500/20 text-violet-300'
                }`}
              >
                {guide.isHome ? <Home className="h-3 w-3" /> : <Dumbbell className="h-3 w-3" />}
                {guide.isHome ? 'Home / Bodyweight' : 'Gym Equipment'}
              </span>
            </div>
            <p className="mt-0.5 text-xs text-slate-400">
              {exercise.muscle_group}
              {exercise.aliases ? ` · ${exercise.aliases}` : ''}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl p-1.5 text-slate-400 hover:bg-white/5 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex justify-center rounded-2xl border border-white/10 bg-[#0B0C12] p-4">
          <div className="h-36 w-36">
            <ExerciseSVG pattern={guide.pattern} />
          </div>
        </div>

        <div className="space-y-2">
          <p className="text-xs font-bold uppercase tracking-wider text-violet-400">
            How To Perform
          </p>
          <ul className="space-y-1.5 text-xs text-slate-300">
            {guide.cues.map((cue, idx) => (
              <li key={idx} className="flex items-start gap-2">
                <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-[#B4F02E]" />
                <span>{cue}</span>
              </li>
            ))}
          </ul>
        </div>

        {onAdd && (
          <button
            type="button"
            onClick={() => {
              onAdd(exercise)
              onClose()
            }}
            className="btn-volt w-full"
          >
            + Add to Session
          </button>
        )}
      </div>
    </div>
  )
}
