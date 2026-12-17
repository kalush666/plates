import { REP_STEP, WEIGHT_STEP_KG, step } from '../domain/logger'

export type Field = 'weightKg' | 'reps'

/** Bottom sheet with large +/- buttons for one number. */
export function Stepper({ field, value, onChange, onClose }: {
  field: Field; value: number; onChange: (v: number) => void; onClose: () => void
}) {
  const delta = field === 'weightKg' ? WEIGHT_STEP_KG : REP_STEP
  const label = field === 'weightKg' ? 'Weight (kg)' : 'Reps'
  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <div className="sheet" role="dialog" aria-label={label} onClick={(e) => e.stopPropagation()}>
        <p className="muted">{label}</p>
        <div className="stepper">
          <button aria-label={`Decrease by ${delta}`} onClick={() => onChange(step(value, -delta))}>−</button>
          <span className="num">{value}</span>
          <button aria-label={`Increase by ${delta}`} onClick={() => onChange(step(value, delta))}>+</button>
        </div>
        <button className="btn" onClick={onClose}>Close</button>
      </div>
    </div>
  )
}
