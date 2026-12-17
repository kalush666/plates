import { Sheet } from './Sheet'
import { Glyph } from './icons'

/** The few things an exercise offers besides its sets: one flat list in a sheet, so the workout screen stays light. */
export function ExerciseMenu({ name, restText, noteText, showPlates, canUp, canDown, canSwap, grouped, onUp, onDown, onSwap, onNote, onHistory, onRest, onPlates, onClose }: {
  name: string; restText: string; noteText: string; showPlates: boolean; canUp: boolean; canDown: boolean; canSwap: boolean; grouped: boolean
  onUp: () => void; onDown: () => void; onSwap: () => void; onNote: () => void; onHistory: () => void; onRest: () => void; onPlates: () => void; onClose: () => void
}) {
  const block = grouped ? ' (with its superset)' : ''
  return (
    <Sheet label={name} onClose={onClose}>
      <ul className="list flat">
        <li><button className="row" disabled={!canUp} onClick={onUp}><span className="row-label"><Glyph name="up" />Move up</span>{grouped && <span className="muted trail-text">with superset</span>}</button></li>
        <li><button className="row" disabled={!canDown} onClick={onDown}><span className="row-label"><Glyph name="down" />Move down</span>{grouped && <span className="muted trail-text">with superset</span>}</button></li>
        <li><button className="row" disabled={!canSwap} onClick={onSwap} title={canSwap ? undefined : `All sets done${block}`}><span className="row-label"><Glyph name="swap" />Swap exercise</span>{canSwap ? <Glyph name="chevron" className="trail" /> : <span className="muted trail-text">All sets done</span>}</button></li>
        <li><button className="row" onClick={onNote}><span className="row-label"><Glyph name="note" />Note</span><span className="muted trail-text clip">{noteText || 'Add'}</span></button></li>
        <li><button className="row" onClick={onHistory}><span className="row-label"><Glyph name="history" />History</span><Glyph name="chevron" className="trail" /></button></li>
        <li><button className="row" onClick={onRest}><span className="row-label"><Glyph name="timer" />Rest time</span><span className="muted trail-text">{restText}</span></button></li>
        {showPlates && <li><button className="row" onClick={onPlates}><span className="row-label"><Glyph name="plates" />Plates</span><Glyph name="chevron" className="trail" /></button></li>}
      </ul>
    </Sheet>
  )
}
