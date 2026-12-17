/** Level bar: a barbell whose bar fills with plate red as the next level approaches. */
export function Barbell({ fraction, slideIn = false }: { fraction: number; slideIn?: boolean }) {
  return (
    <div className="barbell" role="img" aria-label={`${Math.round(fraction * 100)}% to next level`}>
      <span className={`collar${slideIn ? ' slide' : ''}`} />
      <span className="bar"><span className="fill" style={{ width: `${Math.round(fraction * 100)}%` }} /></span>
    </div>
  )
}
