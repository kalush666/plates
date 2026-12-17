import { useLiveQuery } from 'dexie-react-hooks'
import { useMemo, useState } from 'react'
import { ACHIEVEMENTS } from '../domain/achievements'
import { CsvError, parseWorkoutCsv, type ParseResult, type Unit } from '../domain/csv'
import { buildImport, matchNames, type Resolution } from '../domain/importer'
import { applyImport, type WelcomeBack } from '../db/importExport'
import { createRoutinesFromWorkouts } from '../db/routines'
import { db, getSettings } from '../db/schema'
import { Select } from './Select'
import { Icon } from './icons'

const day = (t: number) => new Date(t).toLocaleDateString()

function parse(text: string, unit: Unit): { result?: ParseResult; error?: string } {
  try { return { result: parseWorkoutCsv(text, unit) } } catch (e) {
    if (e instanceof CsvError) return { error: e.message }
    throw e
  }
}

export function ImportFlow({ text, onClose }: { text: string; onClose: () => void }) {
  const lib = useLiveQuery(async () => ({
    exercises: await db.exercises.toArray(),
    workoutIds: new Set((await db.workouts.toCollection().primaryKeys()) as string[]),
    unit: (await getSettings()).unit,
  }))
  const [unitPick, setUnitPick] = useState<Unit>()
  const [choices, setChoices] = useState<Record<string, string>>({})
  const [busy, setBusy] = useState(false)
  const [welcome, setWelcome] = useState<WelcomeBack>()
  const [importedIds, setImportedIds] = useState<string[]>([])

  const unit = unitPick ?? lib?.unit ?? 'kg'
  const { result, error } = useMemo(() => parse(text, unit), [text, unit])
  const matches = useMemo(() => (result && lib ? matchNames(result.workouts, lib.exercises) : []), [result, lib])
  const resolutions = useMemo(() => new Map<string, Resolution>(Object.entries(choices).map(([k, v]) => [
    k, v === 'skip' ? { kind: 'skip' } : v.startsWith('map:') ? { kind: 'map', exerciseId: v.slice(4) } : { kind: 'create' },
  ])), [choices])
  const plan = useMemo(
    () => (result && lib ? buildImport(result.workouts, matches, resolutions, lib.workoutIds) : undefined),
    [result, lib, matches, resolutions],
  )

  if (welcome) return <Welcome w={welcome} workoutIds={importedIds} onClose={onClose} />
  if (error) return (<><h1>Import</h1><p role="alert" className="error">{error}</p><button className="pill" onClick={onClose}>Back</button></>)
  if (!result || !lib || !plan) return null

  const unknown = matches.filter((m) => !m.exerciseId)
  const run = async () => { setBusy(true); setImportedIds(plan.workouts.map((w) => w.id)); setWelcome(await applyImport(plan)) }
  const times = result.workouts.map((w) => w.startedAt)

  return (
    <>
      <h1>Import</h1>
      <p>{result.format === 'strong' ? 'Strong' : 'Hevy'} export: <strong>{result.workouts.length}</strong> workouts, from {day(Math.min(...times))} to {day(Math.max(...times))}.</p>
      <p className="muted">
        {plan.workouts.length} new · {plan.sets.length} sets
        {plan.alreadyImported > 0 && ` · ${plan.alreadyImported} already imported`}
        {result.skippedRows > 0 && ` · ${result.skippedRows} rows skipped (no reps, such as cardio)`}
      </p>

      {result.format === 'strong' && (
        <>
          <p className="muted">Strong files do not say their unit. Weights in:</p>
          <div className="chips" role="group" aria-label="Weight unit in the file">
            {(['kg', 'lb'] as const).map((u) => <button key={u} className="chip" aria-pressed={u === unit} onClick={() => setUnitPick(u)}>{u}</button>)}
          </div>
        </>
      )}

      {unknown.length > 0 && (
        <>
          <h2 className="section">Unknown exercises</h2>
          <p className="muted">Match each once; the name is remembered as an alias.</p>
          {unknown.map((m) => (
            <label key={m.key} className="field">
              <span>{m.name} <span className="muted">· {m.sets} {m.sets === 1 ? 'set' : 'sets'}</span></span>
              <Select className="block" value={choices[m.key] ?? 'create'} onChange={(e) => setChoices({ ...choices, [m.key]: e.target.value })}>
                <option value="create">Add as new exercise</option>
                <option value="skip">Skip these sets</option>
                {m.suggestions.length > 0 && <optgroup label="Suggestions">{m.suggestions.map((e) => <option key={e.id} value={`map:${e.id}`}>{e.name}</option>)}</optgroup>}
                <optgroup label="All exercises">{[...lib.exercises].sort((a, b) => a.name.localeCompare(b.name)).map((e) => <option key={e.id} value={`map:${e.id}`}>{e.name}</option>)}</optgroup>
              </Select>
            </label>
          ))}
        </>
      )}

      <div className="bottom-action split">
        <button className="btn" disabled={busy || plan.workouts.length === 0} onClick={run}>
          {plan.workouts.length === 0 ? 'Nothing new to import' : `Import ${plan.workouts.length} workouts`}
        </button>
        <button className="pill" onClick={onClose}>Cancel</button>
      </div>
    </>
  )
}

function Welcome({ w, workoutIds, onClose }: { w: WelcomeBack; workoutIds: string[]; onClose: () => void }) {
  const [made, setMade] = useState<number>()
  return (
    <>
      <h1>Welcome back</h1>
      <p>Imported <strong>{w.workouts}</strong> workouts and {w.sets} sets, {day(w.from)} to {day(w.to)}.</p>
      <p className="big"><span className="num">+{w.xp}</span> <span className="muted">XP · level {w.level}</span></p>
      <p className="muted">Longest streak {w.longestStreak} {w.longestStreak === 1 ? 'week' : 'weeks'} · {w.prCount} records</p>
      {w.skippedSets > 0 && <p className="muted">{w.skippedSets} sets skipped.</p>}
      {w.unlocked.length > 0 && (
        <>
          <h2 className="section">Unlocked</h2>
          <ul className="list flat">
            {w.unlocked.map((id) => { const a = ACHIEVEMENTS.find((x) => x.id === id)!; return <li key={id} className="row static"><Icon name="trophy" size={24} /><span className="stack grow"><span className="t">{a.name}</span><span className="muted s">{a.description}</span></span></li> })}
          </ul>
        </>
      )}
      <button className="pill" disabled={made !== undefined} onClick={async () => setMade(await createRoutinesFromWorkouts(workoutIds))}>
        {made === undefined ? 'Create routines from these workouts' : `${made} ${made === 1 ? 'routine' : 'routines'} created`}
      </button>
      <div className="bottom-action"><button className="btn" onClick={onClose}>Done</button></div>
    </>
  )
}
