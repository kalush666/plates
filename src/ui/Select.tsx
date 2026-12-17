import type { SelectHTMLAttributes } from 'react'
import { Glyph } from './icons'

/** Native select with our own chevron, so every dropdown looks the same. */
export function Select({ className = '', children, ...rest }: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <span className={`select-wrap ${className}`}>
      <select {...rest}>{children}</select>
      <Glyph name="down" className="select-chev" />
    </span>
  )
}
