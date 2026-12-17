import { useState } from 'react'
import { platesPerSide, summarizePlates, type PlateKit } from '../domain/plates'
import type { Unit } from '../domain/units'
import { Sheet } from './Sheet'

/** Plate colours: the plate colour tokens, by size, so a plate looks like the one in the rack. */
const COLOR: Record<string, string> = {
  '25kg': 'var(--red)', '20kg': 'var(--blue)', '15kg': 'var(--yellow)', '10kg': 'var(--green)', '5kg': '#fff',
  '55lb': 'var(--red)', '45lb': 'var(--blue)', '35lb': 'var(--yellow)', '25lb': 'var(--green)', '10lb': '#fff',
}
const MAX_H = 112, MIN_H = 36

/** "Plates for 82.5 kg": what goes on each side of the bar, drawn and written out. */
export function PlateCalculator({ unit, kit, initial, onClose }: { unit: Unit; kit: PlateKit; initial: number; onClose: () => void }) {
  const [text, setText] = useState(initial > 0 ? String(initial) : '')
  const target = Number(text.replace(',', '.'))
  const has = text.trim() !== '' && Number.isFinite(target)
  const r = has ? platesPerSide(target, kit.bar, kit.plates) : undefined
  const heaviest = Math.max(1, ...kit.plates)
  return (
    <Sheet label="Plate calculator" onClose={onClose}>
      <label className="field-label" htmlFor="plate-target">Total weight ({unit})</label>
      <input id="plate-target" className="search" type="text" inputMode="decimal" autoFocus value={text} onChange={(e) => setText(e.target.value)} />
      <p className="muted s">Bar {kit.bar} {unit}. Plates: {kit.plates.length ? kit.plates.join(', ') : 'none set'}. Change them in Settings.</p>
      {r && (
        <section aria-label="Result" className="plate-result">
          {r.belowBar ? (
            <p role="status">That is lighter than the {kit.bar} {unit} bar.</p>
          ) : (
            <>
              <div className="plate-draw" aria-hidden="true">
                <span className="bar-end" />
                {r.perSide.map((p, i) => (
                  <span key={i} className={`plate${COLOR[`${p}${unit}`] ? '' : ' small'}`}
                    style={{ height: MIN_H + (MAX_H - MIN_H) * (p / heaviest), background: COLOR[`${p}${unit}`] ?? 'var(--steel)' }} />
                ))}
                <span className="bar-sleeve" />
              </div>
              <p role="status" className="plate-text">
                <span className="t">{r.perSide.length ? `Each side: ${summarizePlates(r.perSide)}` : 'Just the bar'}</span>
                {r.short > 0 && <span className="muted s">Closest loadable: {r.loaded} {unit}. {r.short} {unit} short with these plates.</span>}
                {r.short === 0 && r.perSide.length > 0 && <span className="muted s">Total {r.loaded} {unit} with the {kit.bar} {unit} bar.</span>}
              </p>
            </>
          )}
        </section>
      )}
    </Sheet>
  )
}
