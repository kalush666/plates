import { HEAT_OPACITY } from '../domain/muscleVolume'

const KNOWN = ['chest', 'back', 'shoulders', 'biceps', 'triceps', 'forearms', 'quads', 'hamstrings', 'glutes', 'calves', 'core']

/**
 * Body figures drawn as one half (the viewer's left, x < 50) and mirrored for the right side.
 * Regions are named after our muscle groups. `centre` regions span both halves and are not mirrored.
 */
type Region = { m: string; d: string; centre?: boolean }

// Arms, shoulders and legs share their outline between the two views; only the muscle name changes.
const SHOULDER = 'M31 33 C23 33 17 39 17 48 C17 55 20 58 25 57 C29 52 32 45 34 38 Z'
const UPPER_ARM = 'M24 59 C19 60 16 66 16 73 C16 78 18 83 21 85 C26 81 28 71 27 61 Z'
const FOREARM = 'M15 88 C12 94 10 104 9 114 C11 117 16 117 18 114 C21 106 23 96 22 88 Z'
const CALF = 'M35 154 C32 166 34 181 38 194 C41 196 45 196 47 194 C49 181 49 167 47 154 Z'

const FRONT: Region[] = [
  { m: 'shoulders', d: SHOULDER },
  { m: 'chest', d: 'M35 38 C40 36 46 36 49.5 39 L49.5 56 C44 60 37 59 33 54 C32 48 32 42 35 38 Z' },
  { m: 'core', d: 'M43 59 L57 59 L56 93 C54 97 46 97 44 93 Z', centre: true },
  { m: 'core', d: 'M34 57 C38 60 41 63 42 67 L43 92 C38 88 35 80 34 70 Z' },
  { m: 'biceps', d: UPPER_ARM },
  { m: 'forearms', d: FOREARM },
  { m: 'quads', d: 'M34 100 C31 114 31 132 35 148 C39 152 46 152 48 148 C50 132 50 114 49 100 C44 96 38 96 34 100 Z' },
  { m: 'calves', d: CALF },
]
const BACK: Region[] = [
  { m: 'shoulders', d: SHOULDER },
  { m: 'back', d: 'M50 31 C44 32 38 35 35 39 C33 49 34 63 38 76 C41 82 46 86 50 87 Z' },
  { m: 'triceps', d: UPPER_ARM },
  { m: 'forearms', d: FOREARM },
  { m: 'glutes', d: 'M34 90 C32 100 37 110 50 110 L50 90 C44 86 38 86 34 90 Z' },
  { m: 'hamstrings', d: 'M33 112 C32 126 34 140 37 150 C41 153 46 153 48 150 C50 138 50 124 49 112 Z' },
  { m: 'calves', d: CALF },
]

/** Non-muscle outline: head, neck, torso, hands and feet, so the figure reads as a person. */
function Base() {
  return (
    <g fill="currentColor" opacity="0.12">
      <ellipse cx="50" cy="14" rx="9" ry="11" />
      <rect x="45" y="24" width="10" height="9" rx="3" />
      <path d="M30 34 C36 31 64 31 70 34 C74 50 70 80 66 96 L62 112 L38 112 L34 96 C30 80 26 50 30 34 Z" />
      <path d="M12 116 C10 122 9 126 12 128 C15 128 17 123 18 116 Z M88 116 C90 122 91 126 88 128 C85 128 83 123 82 116 Z" />
      <path d="M36 196 C34 200 34 204 40 204 C46 204 47 200 46 196 Z M64 196 C66 200 66 204 60 204 C54 204 53 200 54 196 Z" />
    </g>
  )
}

function Figure({ regions, active, heat }: { regions: Region[]; active: Set<string>; heat?: Record<string, number> }) {
  const paint = (r: Region) => heat
    ? { fill: (heat[r.m] ?? 0) > 0 ? 'var(--blue)' : 'currentColor', opacity: HEAT_OPACITY[heat[r.m] ?? 0] }
    : { fill: active.has(r.m) ? 'var(--blue)' : 'currentColor', opacity: active.has(r.m) ? 1 : 0.22 }
  return (
    <svg viewBox="0 0 100 208" className="figure" aria-hidden="true" focusable="false">
      <Base />
      {regions.map((r, i) => (
        <g key={i}>
          <path d={r.d} {...paint(r)} />
          {!r.centre && <path d={r.d} transform="translate(100 0) scale(-1 1)" {...paint(r)} />}
        </g>
      ))}
    </svg>
  )
}

/** Front and back body figures with the given muscle groups highlighted. `compact` shows the front only. */
export function BodyFigure({ muscles, compact = false, heat, label: given }: { muscles: string[]; compact?: boolean; heat?: Record<string, number>; label?: string }) {
  const active = new Set(muscles.filter((m) => KNOWN.includes(m)))
  const label = given ?? (muscles.length ? `Muscles worked: ${muscles.join(', ')}` : 'No muscles worked')
  // Muscles seen from behind (back, triceps, glutes, hamstrings) are highlighted on the back figure,
  // and compact mode shows whichever side has the highlights.
  const backOnly = ['back', 'triceps', 'glutes', 'hamstrings']
  const showBack = [...active].some((m) => backOnly.includes(m))
  const showFront = [...active].some((m) => !backOnly.includes(m)) || !showBack
  return (
    <span className={`figures${compact ? ' compact' : ''}`} role="img" aria-label={label}>
      {(!compact || showFront) && <Figure regions={FRONT} active={active} heat={heat} />}
      {(!compact ? true : !showFront && showBack) && <Figure regions={BACK} active={active} heat={heat} />}
    </span>
  )
}
