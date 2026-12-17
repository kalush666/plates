import { useState } from 'react'

/** Number box for a set. Keeps its own text while typing (so "8." or an empty box is allowed) and reports valid numbers. */
export function NumField({ value, label, decimal, onCommit }: { value: number; label: string; decimal?: boolean; onCommit: (n: number) => void }) {
  const [text, setText] = useState(String(value))
  const [focused, setFocused] = useState(false)
  return (
    <input
      className="cell num" aria-label={label} type="text" inputMode={decimal ? 'decimal' : 'numeric'} enterKeyHint="next"
      // While typing show the raw text; otherwise follow outside changes (copy from Previous, undo).
      value={focused ? text : String(value)}
      onFocus={(e) => { setText(String(value)); setFocused(true); e.target.select() }}
      onBlur={() => setFocused(false)}
      onChange={(e) => {
        // Read the value now: by the time the write runs, React has reset the input.
        const raw = e.target.value
        setText(raw)
        const n = parseFloat(raw.replace(',', '.'))
        if (Number.isFinite(n) && n >= 0 && n < 10000) onCommit(decimal ? Math.round(n * 100) / 100 : Math.round(n))
      }}
    />
  )
}
