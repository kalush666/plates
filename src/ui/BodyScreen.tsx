import { useLiveQuery } from 'dexie-react-hooks'
import { useMemo, useState } from 'react'
import { BODY_FIELDS, MEASUREMENTS, bodySeries, cleanEntry, recentChange, type BodyField } from '../domain/body'
import { cmToDisplay, displayToCm, fmtWeight, lengthUnit, toDisplay, toKg, type Unit } from '../domain/units'
import type { BodyEntry } from '../domain/types'
import { dayKey } from '../domain/streak'
import { deleteBodyEntry, listBody, saveBodyEntry } from '../db/body'
import { getSettings } from '../db/schema'
import { Chart } from './Chart'
import { Glyph, Icon } from './icons'
import { Select } from './Select'
import { Sheet } from './Sheet'
import { useUndo } from './undo'

const fmt = (v: number) => String(Math.round(v * 10) / 10)
const toShown = (f: BodyField, v: number, unit: Unit) => (f === 'weightKg' ? toDisplay(v, unit) : cmToDisplay(v, unit))
const fromShown = (f: BodyField, v: number, unit: Unit) => (f === 'weightKg' ? toKg(v, unit) : displayToCm(v, unit))
const fieldLabel = (f: BodyField, unit: Unit) => `${BODY_FIELDS.find((x) => x.key === f)!.label} (${f === 'weightKg' ? unit : lengthUnit(unit)})`

const longDate = (key: string) => new Date(`${key}T12:00:00`).toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })

/** You > Body: weight and measurements log with a trend chart. The newest weight feeds Settings > Bodyweight. */
export function BodyScreen() {
  const offerUndo = useUndo()
  const entries = useLiveQuery(listBody, [], [] as BodyEntry[])
  const settings = useLiveQuery(getSettings)
  const [field, setField] = useState<BodyField>('weightKg')
  const [editing, setEditing] = useState<string>()
  const [today] = useState(() => dayKey(Date.now()))
  const unit = settings?.unit ?? 'kg'
  const points = useMemo(() => bodySeries(entries, field).map((p) => ({ ...p, v: toShown(field, p.v, unit) })), [entries, field, unit])
  if (!settings) return null
  const change = recentChange(entries, field, 30)
  const label = BODY_FIELDS.find((f) => f.key === field)!.label

  const remove = async (date: string) => {
    setEditing(undefined)
    const was = await deleteBodyEntry(date)
    if (was) offerUndo('Entry deleted', () => saveBodyEntry(was))
  }

  return (
    <>
      <div className="row-actions">
        <Select aria-label="Chart" value={field} onChange={(e) => setField(e.target.value as BodyField)}>
          {BODY_FIELDS.map((f) => <option key={f.key} value={f.key}>{f.label}</option>)}
        </Select>
        <button className="pill primary" onClick={() => setEditing(today)}><Glyph name="plus" size={18} />Log today</button>
      </div>
      {points.length >= 2 ? (
        <>
          <Chart points={points} label={`${label} over time`} format={fmt} />
          <dl className="stats two">
            <div><dt>Latest</dt><dd className="num">{points[points.length - 1].v} <span className="unit">{field === 'weightKg' ? unit : lengthUnit(unit)}</span></dd></div>
            <div><dt>Change, 30 days</dt><dd className="num">{change ? `${change.change > 0 ? '+' : ''}${fmt(toShown(field, Math.abs(change.change), unit) * Math.sign(change.change))}` : '–'}</dd></div>
          </dl>
        </>
      ) : (
        <section className="empty-state" aria-label="No trend yet">
          <Icon name="body" size={32} />
          <p className="num">{entries.length === 0 ? 'Nothing logged yet' : 'One more entry for a trend'}</p>
          <p className="muted">Log your weight and measurements now and then. Two entries make a chart.</p>
        </section>
      )}
      <h2 className="section">Entries</h2>
      {entries.length === 0 ? <p className="muted">No entries.</p> : (
        <ul className="list flat">
          {entries.map((e) => {
            const parts = BODY_FIELDS.filter((f) => f.key !== 'weightKg' && e[f.key] !== undefined).map((f) => `${f.label} ${cmToDisplay(e[f.key]!, unit)}`)
            return (
              <li key={e.date}><button className="row" onClick={() => setEditing(e.date)}>
                <span className="stack"><span className="t">{longDate(e.date)}</span><span className="muted s">{[e.weightKg !== undefined ? fmtWeight(e.weightKg, unit) : '', ...parts].filter(Boolean).join(' · ') + (parts.length ? ` ${lengthUnit(unit)}` : '')}</span></span>
                <Glyph name="chevron" className="trail" />
              </button></li>
            )
          })}
        </ul>
      )}
      {editing && <BodySheet date={editing} entries={entries} unit={unit} today={today} onClose={() => setEditing(undefined)} onDelete={remove} />}
    </>
  )
}

function BodySheet({ date: start, entries, unit, today, onClose, onDelete }: {
  date: string; entries: BodyEntry[]; unit: Unit; today: string; onClose: () => void; onDelete: (date: string) => void
}) {
  const load = (d: string) => Object.fromEntries(BODY_FIELDS.map((f) => {
    const v = entries.find((e) => e.date === d)?.[f.key]
    return [f.key, v === undefined ? '' : String(toShown(f.key, v, unit))]
  })) as Record<BodyField, string>
  const [date, setDate] = useState(start)
  const [text, setText] = useState(() => load(start))
  const [error, setError] = useState('')
  const exists = entries.some((e) => e.date === date)

  const save = async () => {
    const entry: BodyEntry = { date }
    for (const f of BODY_FIELDS) {
      const v = parseFloat(text[f.key].replace(',', '.'))
      if (text[f.key].trim() && Number.isFinite(v)) entry[f.key] = fromShown(f.key, v, unit)
    }
    const typed = BODY_FIELDS.filter((f) => text[f.key].trim()).length
    const clean = cleanEntry(entry)
    if (!clean) return setError('Enter a weight or a measurement.')
    if (BODY_FIELDS.filter((f) => clean[f.key] !== undefined).length < typed) return setError('Some numbers look out of range. Check them and try again.')
    await saveBodyEntry(clean)
    onClose()
  }
  const input = (f: BodyField) => (
    <li key={f}><label className="row static setting">
      <span className="t">{fieldLabel(f, unit)}</span>
      <input className="search num-in" type="text" inputMode="decimal" aria-label={fieldLabel(f, unit)} value={text[f]}
        onChange={(e) => { const v = e.target.value; setText((t) => ({ ...t, [f]: v })) }} />
    </label></li>
  )
  return (
    <Sheet label="Log body" onClose={onClose} footer={<>
      {exists && <button className="pill danger" onClick={() => onDelete(date)}>Delete</button>}
      <button className="pill primary grow" onClick={() => void save()}>Save</button>
    </>}>
      <ul className="list flat">
        <li><label className="row static setting">
          <span className="t">Date</span>
          <input className="search" type="date" aria-label="Date" value={date} max={today}
            onChange={(e) => { const d = e.target.value; if (d) { setDate(d); if (entries.some((x) => x.date === d)) setText(load(d)) } }} />
        </label></li>
        {input('weightKg')}
      </ul>
      <h3 className="section">Measurements</h3>
      <ul className="list flat">{MEASUREMENTS.map((f) => input(f.key))}</ul>
      {error && <p role="alert" className="error">{error}</p>}
    </Sheet>
  )
}
