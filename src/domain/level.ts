export const xpForLevel = (n: number) => Math.round(100 * n ** 1.5)

export interface LevelInfo {
  level: number
  /** XP earned since reaching `level`. */
  into: number
  /** XP between this level and the next. */
  span: number
  fraction: number
}

/** Largest n with 100 * n^1.5 <= xp; level 0 below 100 XP. */
export function levelFor(xp: number): LevelInfo {
  let n = 0
  while (xp >= xpForLevel(n + 1)) n++
  const base = n === 0 ? 0 : xpForLevel(n)
  const span = xpForLevel(n + 1) - base
  const into = xp - base
  return { level: n, into, span, fraction: into / span }
}
