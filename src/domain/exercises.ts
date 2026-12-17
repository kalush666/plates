import type { Exercise } from './types'

export const normalize = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()

/**
 * Search by name or alias. Every query word must appear somewhere (so "inc db" can match
 * "incline dumbbell press" via its alias). Ranking: name starts with query, then a name word
 * starts with it, then anything else; ties by name.
 */
export function searchExercises(list: Exercise[], query: string, muscle?: string, equipment?: string): Exercise[] {
  const q = normalize(query)
  const words = q.split(' ').filter(Boolean)
  const scored: [number, Exercise][] = []
  for (const e of list) {
    if (muscle && !e.muscleGroups.includes(muscle)) continue
    if (equipment && e.equipment !== equipment) continue
    const name = normalize(e.name)
    const hay = [name, ...e.aliases.map(normalize)].join(' | ')
    if (!words.every((w) => hay.includes(w))) continue
    const rank = !q || name.startsWith(q) ? 0 : name.split(' ').some((w) => w.startsWith(words[0])) ? 1 : 2
    scored.push([rank, e])
  }
  return scored.sort((a, b) => a[0] - b[0] || a[1].name.localeCompare(b[1].name)).map(([, e]) => e)
}

/** Returns an error message, or null when the name is usable. Names and aliases must be unique. */
export function validateCustomName(name: string, existing: Exercise[]): string | null {
  const n = normalize(name)
  if (!n) return 'Enter a name.'
  if (name.trim().length > 60) return 'Keep the name under 60 characters.'
  if (existing.some((e) => normalize(e.name) === n || e.aliases.some((a) => normalize(a) === n))) {
    return 'An exercise with that name already exists.'
  }
  return null
}

/** Most recently used exercises, newest first, at most `n`. `usage` is newest-first exercise ids with repeats. */
export function recentExercises(usage: string[], list: Exercise[], n: number): Exercise[] {
  const byId = new Map(list.map((e) => [e.id, e]))
  const out: Exercise[] = []
  for (const id of usage) {
    const e = byId.get(id)
    if (e && !out.includes(e)) out.push(e)
    if (out.length === n) break
  }
  return out
}

/** Groups a name-sorted list under A-Z headings (non-letters go under #). */
export function groupByLetter(list: Exercise[]): { letter: string; items: Exercise[] }[] {
  const groups = new Map<string, Exercise[]>()
  for (const e of list) {
    const c = e.name.trim().charAt(0).toUpperCase()
    const letter = /[A-Z]/.test(c) ? c : '#'
    groups.set(letter, [...(groups.get(letter) ?? []), e])
  }
  return [...groups.entries()].sort((a, b) => (a[0] === '#' ? 1 : b[0] === '#' ? -1 : a[0].localeCompare(b[0]))).map(([letter, items]) => ({ letter, items }))
}
