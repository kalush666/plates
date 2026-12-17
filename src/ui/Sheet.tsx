import { useEffect, useRef, type ReactNode } from 'react'
import { Glyph } from './icons'

const FOCUSABLE = 'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'

/**
 * Bottom sheet dialog. Moves focus in on open, keeps Tab inside, closes on Escape or a tap outside,
 * and hands focus back to whatever opened it.
 */
export function Sheet({ label, onClose, children, footer, fixedHeight, bare }: {
  label: string; onClose: () => void; children: ReactNode; footer?: ReactNode; fixedHeight?: boolean; bare?: boolean
}) {
  const box = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null
    box.current?.focus()
    return () => { if (opener && document.contains(opener)) opener.focus() }
  }, [])

  // On the document, so Escape still works after the focused button was replaced (e.g. switching to the create form).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [onClose])

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key !== 'Tab' || !box.current) return
    const items = [...box.current.querySelectorAll<HTMLElement>(FOCUSABLE)].filter((el) => el.offsetParent !== null)
    if (items.length === 0) return
    const first = items[0], last = items[items.length - 1]
    if (e.shiftKey && (document.activeElement === first || document.activeElement === box.current)) { e.preventDefault(); last.focus() }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus() }
  }

  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <div
        ref={box} className={`sheet${fixedHeight ? ' fixed' : ''}`} role="dialog" aria-modal="true" aria-label={label} tabIndex={-1}
        onClick={(e) => e.stopPropagation()} onKeyDown={onKeyDown}
      >
        <div className="sheet-head">
          <h2>{label}</h2>
          <button className="icon-btn bare" aria-label="Close" onClick={onClose}><Glyph name="x" /></button>
        </div>
        {bare ? children : <div className="sheet-body">{children}</div>}
        {footer && <div className="sheet-foot">{footer}</div>}
      </div>
    </div>
  )
}
