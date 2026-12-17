import { analyze, type GameInput } from './game'
import { addDays, dayKey, keyToTime, weekStart } from './streak'

/** What one Sunday-to-Saturday week looked like, measured from the log. */
export interface WeekFacts {
  workouts: number
  /** Working sets (no warm-ups). */
  sets: number
  muscles: number
  exercises: number
  /** Exercises whose first working set ever was this week. */
  newExercises: number
  prs: number
}

interface QuestDef {
  id: string
  title: (target: number) => string
  target: (goal: number) => number
  measure: (f: WeekFacts) => number
}

const DEFS: Record<string, QuestDef> = {
  goal: { id: 'goal', title: (n) => `Finish ${n} ${n === 1 ? 'workout' : 'workouts'}`, target: (g) => g, measure: (f) => f.workouts },
  sets: { id: 'sets', title: (n) => `Do ${n} working sets`, target: () => 30, measure: (f) => f.sets },
  muscles: { id: 'muscles', title: (n) => `Train ${n} muscle groups`, target: () => 4, measure: (f) => f.muscles },
  prs: { id: 'prs', title: () => 'Set a personal record', target: () => 1, measure: (f) => f.prs },
  exercises: { id: 'exercises', title: (n) => `Log ${n} different exercises`, target: () => 5, measure: (f) => f.exercises },
  fresh: { id: 'fresh', title: () => 'Try a new exercise', target: () => 1, measure: (f) => f.newExercises },
}

/** Rotation for the two extra quests. The goal quest is always the first. */
export const QUEST_POOL = ['sets', 'muscles', 'prs', 'exercises', 'fresh'] as const

/** The three quest ids of the week starting at `startKey`: the goal quest plus two from the pool, rotating week by week. */
export function questIdsFor(startKey: string): string[] {
  const idx = Math.round(keyToTime(startKey) / (7 * 86_400_000))
  const n = QUEST_POOL.length
  return ['goal', QUEST_POOL[((idx % n) + n) % n], QUEST_POOL[(((idx + 2) % n) + n) % n]]
}

export interface QuestState { id: string; title: string; target: number; progress: number; done: boolean }
export interface QuestWeek { start: string; quests: QuestState[]; perfect: boolean }

export function questWeek(startKey: string, facts: WeekFacts, goal: number): QuestWeek {
  const quests = questIdsFor(startKey).map((id) => {
    const d = DEFS[id]
    const target = d.target(Math.max(1, goal))
    const progress = d.measure(facts)
    return { id, title: d.title(target), target, progress: Math.min(progress, target), done: progress >= target }
  })
  return { start: startKey, quests, perfect: quests.every((q) => q.done) }
}

export interface QuestStats {
  /** Quests completed across all weeks. */
  questsDone: number
  perfectWeeks: number
  /** Longest run of consecutive weeks with the goal quest done. */
  goalRun: number
}

export interface QuestReport {
  /** Every week from the first workout to now, oldest first. */
  weeks: QuestWeek[]
  current: QuestWeek
  stats: QuestStats
}

/**
 * Quests for every week since the first workout, derived from the log only. Past weeks use today's weekly goal.
 * No XP: quests and medals are a layer on top of the game, they never change levels or streaks.
 */
export function questReport(input: GameInput): QuestReport {
  const { workouts, sets, now } = input
  const ex = new Map(input.exercises.map((e) => [e.id, e]))
  const prs = analyze(input).prs
  const startOf = new Map(workouts.map((w) => [w.id, dayKey(weekStart(w.startedAt))]))
  const facts = new Map<string, WeekFacts & { _m: Set<string>; _e: Set<string> }>()
  const get = (k: string) => {
    let f = facts.get(k)
    if (!f) facts.set(k, (f = { workouts: 0, sets: 0, muscles: 0, exercises: 0, newExercises: 0, prs: 0, _m: new Set(), _e: new Set() }))
    return f
  }
  for (const w of workouts) get(startOf.get(w.id)!).workouts++
  const firstSeen = new Map<string, number>() // exerciseId -> earliest working-set workout start
  for (const s of sets) {
    const wk = startOf.get(s.workoutId)
    if (!wk || s.isWarmup) continue
    const f = get(wk)
    f.sets++
    f._e.add(s.exerciseId)
    ex.get(s.exerciseId)?.muscleGroups.forEach((m) => f._m.add(m))
    const t = workouts.find((w) => w.id === s.workoutId)!.startedAt
    firstSeen.set(s.exerciseId, Math.min(firstSeen.get(s.exerciseId) ?? Infinity, t))
    if (prs.sets.has(s.id)) f.prs++
  }
  for (const key of prs.volume) { const wk = startOf.get(key.split(':')[0]); if (wk) get(wk).prs++ }
  for (const t of firstSeen.values()) get(dayKey(weekStart(t))).newExercises++

  const thisWeek = dayKey(weekStart(now))
  const first = workouts.length ? dayKey(weekStart(Math.min(...workouts.map((w) => w.startedAt)))) : thisWeek
  const weeks: QuestWeek[] = []
  for (let k = first; k <= thisWeek; k = addDays(k, 7)) {
    const f = facts.get(k)
    weeks.push(questWeek(k, f ? { ...f, muscles: f._m.size, exercises: f._e.size } : { workouts: 0, sets: 0, muscles: 0, exercises: 0, newExercises: 0, prs: 0 }, input.weeklyGoal))
  }
  return { weeks, current: weeks[weeks.length - 1], stats: statsOf(weeks) }
}

/** Quest totals over some weeks (oldest first). */
export function statsOf(weeks: QuestWeek[]): QuestStats {
  let run = 0, goalRun = 0
  for (const w of weeks) { run = w.quests[0].done ? run + 1 : 0; goalRun = Math.max(goalRun, run) }
  return {
    questsDone: weeks.reduce((n, w) => n + w.quests.filter((q) => q.done).length, 0),
    perfectWeeks: weeks.filter((w) => w.perfect).length,
    goalRun,
  }
}

/**
 * Day each earned medal was first reached, from the log: the last day of the first week whose history passes the
 * medal's test (capped at `today`, a day key). Medals not earned are left out.
 */
export function medalDates(weeks: QuestWeek[], today: string): Map<string, string> {
  const out = new Map<string, string>()
  for (let i = 0; i < weeks.length; i++) {
    const stats = statsOf(weeks.slice(0, i + 1))
    const end = addDays(weeks[i].start, 6)
    for (const m of MEDALS) if (!out.has(m.id) && m.test(stats)) out.set(m.id, end < today ? end : today)
  }
  return out
}

/** Quests that are done in `after` but were not in `before` (same week and quest), for the Finish summary. */
export function newlyDone(before: QuestReport, after: QuestReport): { start: string; quest: QuestState }[] {
  const was = new Set(before.weeks.flatMap((w) => w.quests.filter((q) => q.done).map((q) => `${w.start}:${q.id}`)))
  return after.weeks.flatMap((w) => w.quests.filter((q) => q.done && !was.has(`${w.start}:${q.id}`)).map((quest) => ({ start: w.start, quest })))
}

export interface Medal {
  id: string
  name: string
  description: string
  test: (s: QuestStats) => boolean
}

/** Permanent medals, earned from quest history. Ids start with `medal-` so they share the `unlocks` table with achievements. */
export const MEDALS: Medal[] = [
  { id: 'medal-quest-1', name: 'First quest', description: 'Complete a weekly quest', test: (s) => s.questsDone >= 1 },
  { id: 'medal-quest-10', name: 'Questing', description: 'Complete 10 weekly quests', test: (s) => s.questsDone >= 10 },
  { id: 'medal-quest-50', name: 'Quest veteran', description: 'Complete 50 weekly quests', test: (s) => s.questsDone >= 50 },
  { id: 'medal-perfect-1', name: 'Perfect week', description: 'Complete all three quests in one week', test: (s) => s.perfectWeeks >= 1 },
  { id: 'medal-perfect-4', name: 'Four perfect weeks', description: 'Have four perfect weeks', test: (s) => s.perfectWeeks >= 4 },
  { id: 'medal-goal-4', name: 'Steady month', description: 'Hit your weekly goal four weeks in a row', test: (s) => s.goalRun >= 4 },
]

export const medalsEarned = (s: QuestStats) => MEDALS.filter((m) => m.test(s)).map((m) => m.id)
