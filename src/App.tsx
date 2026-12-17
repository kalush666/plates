import { useState } from 'react'

const TABS = ['Today', 'History', 'Progress', 'You'] as const
type Tab = (typeof TABS)[number]

export default function App() {
  const [tab, setTab] = useState<Tab>('Today')
  return (
    <div className="app">
      <main className="screen">
        <h1>{tab}</h1>
        <p className="muted">Nothing here yet.</p>
      </main>
      <nav className="tabs" aria-label="Main">
        {TABS.map((t) => (
          <button key={t} aria-current={t === tab ? 'page' : undefined} onClick={() => setTab(t)}>
            {t}
          </button>
        ))}
      </nav>
    </div>
  )
}
