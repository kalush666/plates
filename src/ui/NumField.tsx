import { useState } from 'react'

/** Largest value a set field accepts. Typing more is clamped to this, and the box shows the clamped number. */
export const MAX_WEIGHT = 1000
export const MAX_REPS = 999

/**
 * Number box for a set. Keeps its own text while typing (so "8." or an empty box is allowed) and reports valid numbers.
 * `blankZero` shows an empty box with a placeholder instead of 0 (a weighted set with no weight yet).
 * Values above `max` are clamped to `max` (and the box is rewritten to show it) instead of being ignored.
 */
export function NumField({ value, label, decimal, max, blankZero, placeholder, onCommit }: {
  value: number; label: string; decimal?: boolean; max: number; blankZero?: boolean; placeholder?: string; onCommit: (n: number) => void
}) {
  const shown = (v: number) => (blankZero && v === 0 ? '' : String(v))
  const [text, setText] = useState(shown(value))
  const [focused, setFocused] = useState(false)
  return (
    <input
      className="cell num" aria-label={label} type="text" inputMode={decimal ? 'decimal' : 'numeric'} enterKeyHint="next" placeholder={placeholder ?? (blankZero ? 'kg' : undefined)}
      // While typing show the raw text; otherwise follow outside changes (copy from Previous, undo).
      value={focused ? text : shown(value)}
      onFocus={(e) => { setText(shown(value)); setFocused(true); e.target.select() }}
      onBlur={() => setFocused(false)}
      onChange={(e) => {
        // Read the value now: by the time the write runs, React has reset the input.
        const raw = e.target.value
        const n = parseFloat(raw.replace(',', '.'))
        if (Number.isFinite(n) && n > max) {
          setText(String(max))
          onCommit(max)
          return
        }
        setText(raw)
        if (blankZero && raw.trim() === '') onCommit(0)
        else if (Number.isFinite(n) && n >= 0) onCommit(decimal ? Math.round(n * 100) / 100 : Math.round(n))
      }}
    />
  )
}
