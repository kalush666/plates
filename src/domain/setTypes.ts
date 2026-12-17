import type { SetType, WorkoutSet } from './types'

export const SET_TYPES: { id: SetType; label: string; mark: string; hint: string }[] = [
  { id: 'normal', label: 'Normal', mark: '', hint: 'A regular working set' },
  { id: 'warmup', label: 'Warm-up', mark: 'W', hint: 'No XP, no records' },
  { id: 'drop', label: 'Drop set', mark: 'D', hint: 'Lighter weight straight after, full XP' },
  { id: 'failure', label: 'Failure', mark: 'F', hint: 'Taken to failure, full XP' },
]

export const QUICK_TAGS = ['Easy', 'Hard', 'Grind', 'Pain', 'Slow tempo', 'Paused'] as const

/** The set's type. `isWarmup` wins, so a set can never be a warm-up in one field and a working set in the other. */
export function setTypeOf(s: Pick<WorkoutSet, 'isWarmup' | 'setType'>): SetType {
  if (s.isWarmup) return 'warmup'
  return s.setType === 'drop' || s.setType === 'failure' ? s.setType : 'normal'
}

export const setTypeLabel = (t: SetType) => SET_TYPES.find((x) => x.id === t)!.label
export const setTypeMark = (t: SetType) => SET_TYPES.find((x) => x.id === t)!.mark

/** "Pain · left shoulder pinched": tags first, then the note. Empty when there is neither. */
export function setNoteText(s: Pick<WorkoutSet, 'note' | 'tags'>): string {
  return [...(s.tags ?? []), ...(s.note?.trim() ? [s.note.trim()] : [])].join(' · ')
}

/** Strong's "Set Order" cell for a non-numbered set: W, D or F. Normal sets get their number elsewhere. */
export function strongOrderMark(t: SetType): string | undefined {
  return t === 'normal' ? undefined : setTypeMark(t)
}
