import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect, useState } from 'react'
import type { FinishSummary as Summary } from './domain/game'
import { db } from './db/schema'
import { ensureSeed } from './db/seed'
import { FinishSummary } from './ui/FinishSummary'
import { History } from './ui/History'
import { Today } from './ui/Today'
import { Progress } from './ui/Progress'
import { You } from './ui/You'
import { UndoProvider } from './ui/undo'
import { WorkoutScreen } from './ui/WorkoutScreen'

const TABS = ['Today', 'History', 'Progress', 'You'] as const
type Tab = (typeof TABS)[number]

export default function App() {
  const [tab, setTab] = useState<Tab>('Today')
  const [summary, setSummary] = useState<Summary | null>(null)
  // undefined = still loading; null-ish row = no draft
  const draft = useLiveQuery(async () => (await db.draft.get('current')) ?? null)
  useEffect(() => {
    void ensureSeed()
    // Ask the browser not to evict our data. Safe to repeat; iOS may ignore it outside the installed app.
    void navigator.storage?.persist?.()
  }, [])

  if (draft === undefined) return null
  return (
    <UndoProvider>
      {summary ? (
        <FinishSummary summary={summary} onClose={() => setSummary(null)} />
      ) : draft ? (
        <WorkoutScreen draft={draft} onFinished={setSummary} />
      ) : (
        <div className="app">
          <main className="screen">
            {tab === 'Today' && <Today />}
            {tab === 'History' && <History />}
            {tab === 'Progress' && <Progress />}
            {tab === 'You' && <You />}
          </main>
          <nav className="tabs" aria-label="Main">
            {TABS.map((t) => (
              <button key={t} aria-current={t === tab ? 'page' : undefined} onClick={() => setTab(t)}>{t}</button>
            ))}
          </nav>
        </div>
      )}
    </UndoProvider>
  )
}
