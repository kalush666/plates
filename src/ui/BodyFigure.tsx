const KNOWN = ['chest', 'back', 'shoulders', 'biceps', 'triceps', 'forearms', 'quads', 'hamstrings', 'glutes', 'calves', 'core']

type Zone = { m: string; x: number; y: number; w: number; h: number; r?: number }
// One simple figure, 60 x 124. Left and right limbs share a muscle name.
const FRONT: Zone[] = [
  { m: 'shoulders', x: 5, y: 19, w: 11, h: 11, r: 5 }, { m: 'shoulders', x: 44, y: 19, w: 11, h: 11, r: 5 },
  { m: 'chest', x: 17, y: 20, w: 12, h: 11, r: 4 }, { m: 'chest', x: 31, y: 20, w: 12, h: 11, r: 4 },
  { m: 'core', x: 20, y: 33, w: 20, h: 24, r: 5 },
  { m: 'biceps', x: 3, y: 32, w: 9, h: 19, r: 4 }, { m: 'biceps', x: 48, y: 32, w: 9, h: 19, r: 4 },
  { m: 'forearms', x: 1, y: 53, w: 9, h: 22, r: 4 }, { m: 'forearms', x: 50, y: 53, w: 9, h: 22, r: 4 },
  { m: 'quads', x: 17, y: 60, w: 12, h: 30, r: 5 }, { m: 'quads', x: 31, y: 60, w: 12, h: 30, r: 5 },
  { m: 'calves', x: 18, y: 92, w: 10, h: 28, r: 5 }, { m: 'calves', x: 32, y: 92, w: 10, h: 28, r: 5 },
]
const BACK: Zone[] = [
  { m: 'shoulders', x: 5, y: 19, w: 11, h: 11, r: 5 }, { m: 'shoulders', x: 44, y: 19, w: 11, h: 11, r: 5 },
  { m: 'back', x: 17, y: 20, w: 26, h: 32, r: 7 },
  { m: 'triceps', x: 3, y: 32, w: 9, h: 19, r: 4 }, { m: 'triceps', x: 48, y: 32, w: 9, h: 19, r: 4 },
  { m: 'forearms', x: 1, y: 53, w: 9, h: 22, r: 4 }, { m: 'forearms', x: 50, y: 53, w: 9, h: 22, r: 4 },
  { m: 'glutes', x: 17, y: 54, w: 26, h: 14, r: 6 },
  { m: 'hamstrings', x: 17, y: 70, w: 12, h: 22, r: 5 }, { m: 'hamstrings', x: 31, y: 70, w: 12, h: 22, r: 5 },
  { m: 'calves', x: 18, y: 94, w: 10, h: 26, r: 5 }, { m: 'calves', x: 32, y: 94, w: 10, h: 26, r: 5 },
]

function Figure({ zones, active }: { zones: Zone[]; active: Set<string> }) {
  return (
    <svg viewBox="0 0 60 124" className="figure" aria-hidden="true" focusable="false">
      <circle cx="30" cy="8" r="7" fill="currentColor" opacity="0.2" />
      <rect x="15" y="18" width="30" height="40" rx="8" fill="currentColor" opacity="0.12" />
      {zones.map((z, i) => (
        <rect key={i} x={z.x} y={z.y} width={z.w} height={z.h} rx={z.r ?? 3}
          fill={active.has(z.m) ? 'var(--blue)' : 'currentColor'} opacity={active.has(z.m) ? 1 : 0.2} />
      ))}
    </svg>
  )
}

/** Front and back body figures with the given muscle groups highlighted. `compact` shows the front only. */
export function BodyFigure({ muscles, compact = false }: { muscles: string[]; compact?: boolean }) {
  const active = new Set(muscles.filter((m) => KNOWN.includes(m)))
  const label = muscles.length ? `Muscles worked: ${muscles.join(', ')}` : 'No muscles worked'
  return (
    <span className={`figures${compact ? ' compact' : ''}`} role="img" aria-label={label}>
      <Figure zones={FRONT} active={active} />
      {!compact && <Figure zones={BACK} active={active} />}
    </span>
  )
}
