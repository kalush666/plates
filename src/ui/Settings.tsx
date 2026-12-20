import { useState } from 'react'
import type { Settings as SettingsData } from '../domain/types'
import { formatClock } from '../domain/logger'
import { REST_CHOICES } from '../domain/rest'
import { toDisplay, toKg, type Unit } from '../domain/units'
import { PLATE_CHOICES, kitFor, togglePlate } from '../domain/plates'
import { saveSettings } from '../db/schema'
import { checkWorkerUrl } from '../domain/restPush'
import { Select } from './Select'
import { currentSupport, disablePush, enablePush, sendTest, setPushStatus, usePushStatus } from './restPushClient'

/** Number box that keeps its own text while focused, so converting units never rewrites what is being typed. */
function SettingNumber({ label, value, min, max, step, onValid, onClear }: {
  label: string; value: number | undefined; min: number; max: number; step: number; onValid: (v: number) => void; onClear?: () => void
}) {
  const [text, setText] = useState<string>()
  return (
    <input
      className="search num-in" type="number" inputMode="decimal" min={min} max={max} step={step} aria-label={label}
      value={text ?? (value === undefined ? '' : String(value))}
      onBlur={() => setText(undefined)}
      onChange={(e) => {
        const raw = e.target.value
        setText(raw)
        const v = Number(raw)
        if (raw && v >= min && v <= max) onValid(v)
        else if (!raw && onClear) onClear()
      }}
    />
  )
}

/** Optional lock-screen rest alert: a push from the owner's own Worker (workers/rest-push). Off by default; no network until switched on. */
function RestPushSection({ settings }: { settings: SettingsData }) {
  const push = settings.restPush
  const status = usePushStatus()
  const [text, setText] = useState<string>()
  const url = text ?? push?.workerUrl ?? ''
  const on = !!push?.enabled
  const check = checkWorkerUrl(url)
  const toggle = () => {
    if (on) return void disablePush(push?.workerUrl ?? '', true)
    if (!check.ok) return setPushStatus({ kind: 'error', text: check.reason })
    void enablePush(check.url)
  }
  const sup = currentSupport()
  return (
    <>
      <h2 className="section">Rest alert on lock screen (push)</h2>
      <ul className="list flat">
        <li><div className="row static setting-block">
          <div className="stack">
            <label className="t" htmlFor="push-url">Worker URL</label>
            <span className="muted s" id="push-url-help">Your own Worker, https only. Leave empty to keep this off</span>
            <input id="push-url" className="search" type="url" inputMode="url" autoCapitalize="none" autoCorrect="off" spellCheck={false}
              placeholder="https://plates-rest-push.you.workers.dev" aria-describedby="push-url-help" value={url} disabled={on}
              onChange={(e) => { setText(e.target.value); setPushStatus(null) }}
              onBlur={() => { if (!on && check.ok) void saveSettings({ restPush: { enabled: false, workerUrl: check.url } }) }} />
          </div>
        </div></li>
        <li><button className="row static setting switch" role="switch" aria-checked={on} onClick={toggle}>
          <span className="stack"><span className="t">Alert when rest is over</span><span className="muted s">A notification while the phone is locked</span></span>
          <span className="track" aria-hidden="true"><span className="knob" /></span>
        </button></li>
        <li><div className="row static setting">
          <span className="stack"><span className="t">Test</span><span className="muted s">Sends a notification in 5 seconds</span></span>
          <button className="pill" disabled={!on} onClick={() => { if (check.ok) void sendTest(check.url) }}>Send test</button>
        </div></li>
        <li><div className="row static setting-block">
          <div className="stack">
            {sup !== 'ok' && <p className="muted s" role="status">{sup === 'needs-install' ? 'Add Plates to the Home Screen and open it from there to use this.' : 'This browser cannot receive push alerts.'}</p>}
            <p className={`s${status?.kind === 'error' ? ' error' : ' muted'}`} role="status">{status?.text ?? ''}</p>
            <p className="muted s"><strong>Set up lock-screen rest alerts.</strong> Needs iOS 16.4 or newer and Plates added to the Home Screen (Share, Add to Home Screen), opened from its icon. Deploy the free Worker from the Cloudflare website (steps in workers/rest-push/README.md), paste its URL above, turn the switch on and allow notifications, then press Send test and lock the phone. Only a push subscription, a delay and a random id are sent; never your workouts. The in-app beep still plays.</p>
          </div>
        </div></li>
      </ul>
    </>
  )
}

/** Settings sub-screen: training, units and rest. */
export function Settings({ settings }: { settings: SettingsData }) {
  const unit = settings.unit
  const kit = kitFor(settings.plateKit, unit)
  const saveKit = (k: typeof kit) => saveSettings({ plateKit: { ...settings.plateKit, [unit]: k } })
  return (
    <>
      <h2 className="section">Training</h2>
      <ul className="list flat">
        <li><label className="row static setting">
          <span className="stack"><span className="t">Weekly goal</span><span className="muted s">Workouts per week, 1 to 14</span></span>
          <input className="search num-in" type="number" inputMode="numeric" min={1} max={14} value={settings.weeklyGoal} aria-label="Weekly goal"
            onChange={(e) => { const v = Math.round(Number(e.target.value)); if (v >= 1 && v <= 14) void saveSettings({ weeklyGoal: v }) }} />
        </label></li>
        <li><div className="row static setting">
          <span className="stack"><span className="t" id="unit-label">Weight unit</span><span className="muted s">Display only. Stored weights stay in kg</span></span>
          <div className="chips" role="group" aria-labelledby="unit-label">
            {(['kg', 'lb'] as const).map((u: Unit) => (
              <button key={u} className="chip" aria-pressed={u === unit} onClick={() => void saveSettings({ unit: u })}>{u}</button>
            ))}
          </div>
        </div></li>
        <li><label className="row static setting">
          <span className="stack"><span className="t">Bodyweight ({unit})</span><span className="muted s">For bodyweight lifts. Follows your newest Body entry</span></span>
          <SettingNumber
            label={`Bodyweight (${unit})`} value={settings.bodyweightKg === undefined ? undefined : toDisplay(settings.bodyweightKg, unit)}
            min={toDisplay(20, unit)} max={toDisplay(400, unit)} step={0.1}
            onValid={(v) => void saveSettings({ bodyweightKg: toKg(v, unit) })} onClear={() => void saveSettings({ bodyweightKg: undefined })} />
        </label></li>
        <li><label className="row static setting">
          <span className="stack"><span className="t">Default rest</span><span className="muted s">Starts when you finish a set</span></span>
          <Select aria-label="Default rest time" value={settings.restDefaultSec} onChange={(e) => void saveSettings({ restDefaultSec: Number(e.target.value) })}>
            {[...new Set([...REST_CHOICES, settings.restDefaultSec])].sort((a, b) => a - b).map((s) => <option key={s} value={s}>{formatClock(s)}</option>)}
          </Select>
        </label></li>
        <li><button className="row static setting switch" role="switch" aria-checked={!!settings.showRpe} onClick={() => void saveSettings({ showRpe: !settings.showRpe })}>
          <span className="stack"><span className="t">Log effort (RPE)</span><span className="muted s">Adds an RPE 6 to 10 row under each set</span></span>
          <span className="track" aria-hidden="true"><span className="knob" /></span>
        </button></li>
        <li><button className="row static setting switch" role="switch" aria-checked={settings.suggestions !== false} onClick={() => void saveSettings({ suggestions: settings.suggestions === false })}>
          <span className="stack"><span className="t">Suggest next weight</span><span className="muted s">A tappable hint above the sets. Nothing changes until you tap it</span></span>
          <span className="track" aria-hidden="true"><span className="knob" /></span>
        </button></li>
      </ul>

      <h2 className="section">Plate calculator</h2>
      <ul className="list flat">
        <li><label className="row static setting">
          <span className="stack"><span className="t">Bar weight ({unit})</span><span className="muted s">Empty bar, e.g. {unit === 'kg' ? '20 or 15' : '45 or 35'}</span></span>
          <SettingNumber label={`Bar weight (${unit})`} value={kit.bar} min={0} max={100} step={0.5} onValid={(v) => void saveKit({ ...kit, bar: v })} />
        </label></li>
        <li><div className="row static setting-block">
          <div className="stack"><span className="t" id="plates-label">Plates you have</span><span className="muted s">Pairs of each size, in {unit}</span>
            <div className="chips wrap" role="group" aria-labelledby="plates-label">
              {PLATE_CHOICES[unit].map((p) => (
                <button key={p} className="chip" aria-pressed={kit.plates.includes(p)} onClick={() => void saveKit(togglePlate(kit, p))}>{p}</button>
              ))}
            </div>
          </div>
        </div></li>
      </ul>

      <RestPushSection settings={settings} />
    </>
  )
}
