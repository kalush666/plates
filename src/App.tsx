import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect, useState } from 'react'
import { db } from './db/schema'
import { seedIfEmpty } from './db/seed'
import { History } from './ui/History'
import { Today } from './ui/Today'
import { UndoProvider } from './ui/undo'
import { WorkoutScreen } from './ui/WorkoutScreen'

const TABS = ['Today', 'History', 'Progress', 'You'] as const
type Tab = (typeof TABS)[number]

export default function App() {
  const [tab, setTab] = useState<Tab>('Today')
  // undefined = still loading; null-ish row = no draft
  const draft = useLiveQuery(async () => (await db.draft.get('current')) ?? null)
  useEffect(() => { void seedIfEmpty() }, [])

  if (draft === undefined) return null
  return (
    <UndoProvider>
      {draft ? (
        <WorkoutScreen draft={draft} />
      ) : (
        <div className="app">
          <main className="screen">
            {tab === 'Today' && <Today />}
            {tab === 'History' && <History />}
            {(tab === 'Progress' || tab === 'You') && (<><h1>{tab}</h1><p className="muted">Coming soon.</p></>)}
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
