import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react'

type Offer = (message: string, undo?: () => unknown) => void
const Ctx = createContext<Offer>(() => {})
export const useUndo = () => useContext(Ctx)
const ClearCtx = createContext<() => void>(() => {})
/** Hides the undo bar whenever `key` changes (for example a tab switch), so it never lingers on another screen. */
export function useClearUndoOn(key: unknown) {
  const clear = useContext(ClearCtx)
  useEffect(() => clear(), [key, clear])
}

const UNDO_MS = 5000

/** Replaces confirmation dialogs: act immediately, offer a 5 s undo. */
export function UndoProvider({ children }: { children: ReactNode }) {
  const [item, setItem] = useState<{ message: string; undo?: () => unknown } | null>(null)
  const timer = useRef<number>(0)
  const offer = useCallback<Offer>((message, undo) => {
    clearTimeout(timer.current)
    setItem({ message, undo })
    timer.current = window.setTimeout(() => setItem(null), UNDO_MS)
  }, [])
  const clear = useCallback(() => { clearTimeout(timer.current); setItem(null) }, [])
  useEffect(() => () => clearTimeout(timer.current), [])
  return (
    <Ctx.Provider value={offer}>
      <ClearCtx.Provider value={clear}>
      {children}
      {/* The live region is always in the page, so screen readers announce the message when it appears. */}
      <div className="undo-region" role="status" aria-live="polite">
        {item && (
          <div className="undo">
            <span>{item.message}</span>
            {item.undo && <button onClick={async () => { clearTimeout(timer.current); await item.undo!(); setItem(null) }}>Undo</button>}
          </div>
        )}
      </div>
      </ClearCtx.Provider>
    </Ctx.Provider>
  )
}

/** Render inside the provider: clears the undo bar when `on` changes. */
export function ClearUndoOnChange({ on }: { on: unknown }) {
  useClearUndoOn(on)
  return null
}
