import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect, useState } from 'react'
import type { FinishSummary as Summary } from './domain/game'
import { db } from './db/schema'
import { ensureSeed } from './db/seed'
import { ensureLibrary } from './db/library'
import { FinishSummary } from './ui/FinishSummary'
import { Home } from './ui/Home'
import { Icon, type IconName } from './ui/icons'
import { Workouts } from './ui/Workouts'
import { Progress } from './ui/Progress'
import { You } from './ui/You'
import { ClearUndoOnChange, UndoProvider } from './ui/undo'
import { WorkoutScreen } from './ui/WorkoutScreen'

const TABS = ['Home', 'Workouts', 'Progress', 'You'] as const
type Tab = (typeof TABS)[number]
const TAB_ICONS: Record<Tab, IconName> = { Home: 'home', Workouts: 'workouts', Progress: 'progress', You: 'you' }

export default function App() {
  const [tab, setTab] = useState<Tab>('Home')
  const [summary, setSummary] = useState<Summary | null>(null)
  // undefined = still loading; null-ish row = no draft
  const draft = useLiveQuery(async () => (await db.draft.get('current')) ?? null)
  useEffect(() => {
    void ensureSeed().then(() => ensureLibrary())
    // Ask the browser not to evict our data. Safe to repeat; iOS may ignore it outside the installed app.
    void navigator.storage?.persist?.()
  }, [])

  if (draft === undefined) return null
  return (
    <UndoProvider>
      <ClearUndoOnChange on={tab} />
      {summary ? (
        <FinishSummary summary={summary} onClose={() => setSummary(null)} />
      ) : draft ? (
        <WorkoutScreen draft={draft} onFinished={setSummary} />
      ) : (
        <div className="app">
          <main className="screen">
            {tab === 'Home' && <Home />}
            {tab === 'Workouts' && <Workouts />}
            {tab === 'Progress' && <Progress />}
            {tab === 'You' && <You />}
          </main>
          <nav className="tabs" aria-label="Main">
            {TABS.map((t) => (
              <button key={t} aria-current={t === tab ? 'page' : undefined} onClick={() => setTab(t)}><Icon name={TAB_ICONS[t]} /><span>{t}</span></button>
            ))}
          </nav>
        </div>
      )}
    </UndoProvider>
  )
}
