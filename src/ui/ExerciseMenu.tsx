import { Sheet } from './Sheet'
import { Glyph } from './icons'

/** The few things an exercise offers besides its sets: one flat list in a sheet, so the workout screen stays light. */
export function ExerciseMenu({ name, restText, showPlates, onHistory, onRest, onPlates, onClose }: {
  name: string; restText: string; showPlates: boolean; onHistory: () => void; onRest: () => void; onPlates: () => void; onClose: () => void
}) {
  return (
    <Sheet label={name} onClose={onClose}>
      <ul className="list flat">
        <li><button className="row" onClick={onHistory}><span className="row-label"><Glyph name="history" />History</span><Glyph name="chevron" className="trail" /></button></li>
        <li><button className="row" onClick={onRest}><span className="row-label"><Glyph name="timer" />Rest time</span><span className="muted trail-text">{restText}</span></button></li>
        {showPlates && <li><button className="row" onClick={onPlates}><span className="row-label"><Glyph name="plates" />Plates</span><Glyph name="chevron" className="trail" /></button></li>}
      </ul>
    </Sheet>
  )
}
