import { lazy, Suspense } from 'react'

const Loaded = lazy(() => import('./ExerciseHistory'))

/** Lazy wrapper: the chart library only loads when a history sheet opens. */
export function ExerciseHistorySheet(props: { exerciseId: string; onClose: () => void }) {
  return <Suspense fallback={null}><Loaded {...props} /></Suspense>
}
