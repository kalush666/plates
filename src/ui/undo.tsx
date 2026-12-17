import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react'

type Offer = (message: string, undo: () => unknown) => void
const Ctx = createContext<Offer>(() => {})
export const useUndo = () => useContext(Ctx)

const UNDO_MS = 5000

/** Replaces confirmation dialogs: act immediately, offer a 5 s undo. */
export function UndoProvider({ children }: { children: ReactNode }) {
  const [item, setItem] = useState<{ message: string; undo: () => unknown } | null>(null)
  const timer = useRef<number>(0)
  const offer = useCallback<Offer>((message, undo) => {
    clearTimeout(timer.current)
    setItem({ message, undo })
    timer.current = window.setTimeout(() => setItem(null), UNDO_MS)
  }, [])
  useEffect(() => () => clearTimeout(timer.current), [])
  return (
    <Ctx.Provider value={offer}>
      {children}
      {item && (
        <div className="undo" role="status">
          <span>{item.message}</span>
          <button onClick={async () => { clearTimeout(timer.current); await item.undo(); setItem(null) }}>Undo</button>
        </div>
      )}
    </Ctx.Provider>
  )
}
