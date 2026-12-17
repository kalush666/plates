import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import { linkHash, type LinkAction } from '../domain/links'
import { listRoutines } from '../db/routines'

const QUICK: { action: LinkAction; title: string; sub: string }[] = [
  { action: { kind: 'start' }, title: 'Start workout', sub: 'An empty workout, ready to log' },
  { action: { kind: 'today' }, title: "Today's workout", sub: 'The routine planned for today, else an empty workout' },
  { action: { kind: 'rest-day' }, title: 'Rest day', sub: 'Marks today as a rest day' },
]

/** You > Shortcuts: links that start things in Plates, and how to put them on the Home Screen or in the Shortcuts app. */
export function Shortcuts() {
  const routines = useLiveQuery(listRoutines, [], [])
  const [copied, setCopied] = useState('')
  const url = (a: LinkAction) => `${location.origin}/${linkHash(a)}`
  const copy = async (title: string, a: LinkAction) => {
    try { await navigator.clipboard.writeText(url(a)); setCopied(`Copied the link for ${title}.`) } catch { setCopied('Could not copy. Press and hold the link to select it.') }
  }
  const row = (title: string, sub: string, a: LinkAction) => (
    <li key={title + sub}><div className="row static setting">
      <span className="stack grow"><span className="t">{title}</span><span className="muted s">{sub}</span><span className="muted s link-url">{url(a)}</span></span>
      <button className="pill" aria-label={`Copy link: ${title}`} onClick={() => void copy(title, a)}>Copy</button>
    </div></li>
  )
  return (
    <>
      <p className="muted">Each link starts something the moment Plates opens. A workout that is already running is never replaced.</p>
      <h2 className="section">Quick actions</h2>
      <ul className="list flat">{QUICK.map((q) => row(q.title, q.sub, q.action))}</ul>
      <h2 className="section">Routines</h2>
      {routines.length === 0
        ? <p className="muted">Create a routine and its link shows up here.</p>
        : <ul className="list flat">{routines.map((r) => row(r.name, `${r.exercises.length} ${r.exercises.length === 1 ? 'exercise' : 'exercises'}`, { kind: 'routine', id: r.id }))}</ul>}
      <p className="muted s" aria-live="polite">{copied}</p>
      <h2 className="section">Set it up on iPhone</h2>
      <ol className="steps">
        <li>Open Plates in Safari at the link you want, tap Share, then Add to Home Screen. The icon opens Plates and runs that action.</li>
        <li>Or, in the Shortcuts app: New Shortcut, Open URLs, paste a link, then Add to Home Screen. A shortcut can also run from the Action button or a Focus.</li>
        <li>Check it once: iOS can open a link in Safari instead of the installed app, and Safari keeps its own separate copy of your data. If Plates looks empty, your data is in the Home Screen app. Use the link from there.</li>
      </ol>
      <p className="muted s">Plates cannot offer real widgets: iOS only allows them for apps from the App Store. On Android and desktop, long-press the installed app for Start workout and Rest day.</p>
    </>
  )
}
