import type { ReactNode } from 'react'

/** Flat, rounded, filled icons in the plate colours. Decorative: the label next to each one names it. */
const C = { red: 'var(--red)', blue: 'var(--blue)', yellow: 'var(--yellow)', green: 'var(--green)', steel: 'var(--steel)', ink: '#16202b', white: '#fff' }

const PATHS: Record<string, ReactNode> = {
  home: <><path d="M3 11.5 12 4l9 7.5V20a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1z" fill={C.blue} /><rect x="9.5" y="13" width="5" height="8" rx="1.5" fill={C.white} /></>,
  workouts: <><rect x="4" y="4" width="16" height="17" rx="3" fill={C.yellow} /><rect x="8" y="2" width="8" height="4" rx="1.5" fill={C.steel} /><rect x="7.5" y="10" width="9" height="2" rx="1" fill={C.ink} /><rect x="7.5" y="14.5" width="6" height="2" rx="1" fill={C.ink} /></>,
  progress: <><rect x="3" y="13" width="5" height="8" rx="1.5" fill={C.green} /><rect x="9.5" y="8" width="5" height="13" rx="1.5" fill={C.yellow} /><rect x="16" y="3" width="5" height="18" rx="1.5" fill={C.red} /></>,
  you: <><circle cx="12" cy="8" r="4.5" fill={C.red} /><path d="M3.5 21a8.5 8.5 0 0 1 17 0z" fill={C.red} /></>,
  settings: <><circle cx="12" cy="12" r="9" fill={C.steel} /><circle cx="12" cy="12" r="3.5" fill={C.white} /></>,
  data: <><ellipse cx="12" cy="6" rx="8" ry="3.5" fill={C.blue} /><path d="M4 6v12c0 1.9 3.6 3.5 8 3.5s8-1.6 8-3.5V6c0 1.9-3.6 3.5-8 3.5S4 7.9 4 6z" fill={C.blue} opacity="0.75" /></>,
  trophy: <><path d="M7 3h10v6a5 5 0 0 1-10 0z" fill={C.yellow} /><rect x="10.5" y="13" width="3" height="4" fill={C.yellow} /><rect x="7" y="17" width="10" height="4" rx="1.5" fill={C.yellow} /></>,
  flame: <path d="M12 2c1 4 6 6 6 12a6 6 0 0 1-12 0c0-3 2-4 3-7 1 1 2 2 2 3 1-2 1-5 1-8z" fill={C.red} />,
  plate: <><circle cx="12" cy="12" r="10" fill={C.red} /><circle cx="12" cy="12" r="3" fill={C.white} /></>,
  info: <><circle cx="12" cy="12" r="10" fill={C.blue} /><rect x="11" y="10" width="2" height="7" rx="1" fill={C.white} /><circle cx="12" cy="7" r="1.3" fill={C.white} /></>,
  body: <><rect x="3" y="3" width="18" height="18" rx="4" fill={C.green} /><path d="M7 11a5 5 0 0 1 10 0z" fill={C.white} /><rect x="11.2" y="8" width="1.6" height="3.5" rx="0.8" fill={C.ink} /><rect x="7" y="15" width="10" height="2" rx="1" fill={C.white} /></>,
  link: <><rect x="3" y="3" width="18" height="18" rx="5" fill={C.blue} /><path d="M10.5 13.5a3 3 0 0 0 4 0l2-2a2.8 2.8 0 0 0-4-4l-.7.7M13.5 10.5a3 3 0 0 0-4 0l-2 2a2.8 2.8 0 0 0 4 4l.7-.7" fill="none" stroke={C.white} strokeWidth="1.8" strokeLinecap="round" /></>,
  medal: <><path d="M8 2h3l1 6H7z" fill={C.red} /><path d="M16 2h-3l-1 6h5z" fill={C.blue} /><circle cx="12" cy="15" r="6.5" fill={C.yellow} /><circle cx="12" cy="15" r="3" fill={C.white} /></>,
  quest: <><rect x="3" y="3" width="18" height="18" rx="5" fill={C.green} /><path d="M7.5 12.5l3 3 6-7" fill="none" stroke={C.white} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" /></>,
  calendar: <><rect x="3" y="5" width="18" height="16" rx="3" fill={C.white} stroke={C.steel} strokeWidth="1.5" /><rect x="3" y="5" width="18" height="5" rx="2.5" fill={C.red} /></>,
}

export type IconName = keyof typeof PATHS

export function Icon({ name, size = 24 }: { name: IconName; size?: number }) {
  return <svg className="icon" width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" focusable="false">{PATHS[name]}</svg>
}

/** One stroke family for controls (check, x, chevron, more, plus): 20px box, 2px round strokes at any size. */
const GLYPHS: Record<string, ReactNode> = {
  check: <path d="M5 12.5l4.5 4.5L19 7.5" />,
  x: <path d="M6 6l12 12M18 6L6 18" />,
  chevron: <path d="M9 6l6 6-6 6" />,
  more: <g stroke="none" fill="currentColor"><circle cx="5" cy="12" r="1.75" /><circle cx="12" cy="12" r="1.75" /><circle cx="19" cy="12" r="1.75" /></g>,
  plus: <path d="M12 5v14M5 12h14" />,
  back: <path d="M15 6l-6 6 6 6" />,
  up: <path d="M6 15l6-6 6 6" />,
  down: <path d="M6 9l6 6 6-6" />,
  history: <><circle cx="12" cy="12" r="8.5" /><path d="M12 7.5V12l3 2" /></>,
  timer: <><circle cx="12" cy="13.5" r="7" /><path d="M12 10v3.5l2.25 1.5M9.5 3h5" /></>,
  plates: <><path d="M3 12h18" /><rect x="6" y="6" width="3.5" height="12" rx="1" /><rect x="14.5" y="6" width="3.5" height="12" rx="1" /></>,
  link: <path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1" />,
  unlink: <path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1M4 4l16 16" />,
  swap: <path d="M7 4L3.5 7.5 7 11M3.5 7.5H18M17 13l3.5 3.5L17 20M20.5 16.5H6" />,
  note: <><path d="M5 4h14v12l-4 4H5z" /><path d="M15 20v-4h4M8.5 9h7M8.5 13h4" /></>,
  lock: <><rect x="5" y="11" width="14" height="9" rx="2" /><path d="M8 11V8a4 4 0 0 1 8 0v3" /></>,
}

export function Glyph({ name, size = 20, className }: { name: keyof typeof GLYPHS; size?: number; className?: string }) {
  return (
    <svg className={`glyph${className ? ` ${className}` : ''}`} width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">{GLYPHS[name]}</svg>
  )
}
