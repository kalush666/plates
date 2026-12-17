import { Icon } from './icons'

/** Placeholder until routines land in Phase 10. */
export function Workouts() {
  return (
    <>
      <h1>Workouts</h1>
      <section className="card card-yellow" aria-label="Routines">
        <Icon name="workouts" size={56} />
        <h2>Your routines</h2>
        <p>Reusable workouts like Push day, with a weekly schedule. Coming in the next update.</p>
      </section>
    </>
  )
}
