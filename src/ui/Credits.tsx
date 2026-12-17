import { useLiveQuery } from 'dexie-react-hooks'
import { photoCredits } from '../db/library'

export function Credits() {
  const credits = useLiveQuery(() => photoCredits(), [], [])
  return (
    <>
      <p>Exercise names, muscles and how-to steps come from <a href="https://github.com/yuhonas/free-exercise-db">free-exercise-db</a> (public domain, The Unlicense).</p>
      <p>Most exercise photos are from free-exercise-db too, used with the maintainers' permission. A few come from <a href="https://wger.de">wger</a> and its contributors, under the Creative Commons licences below. Exercises without a photo show a muscle icon drawn for this app.</p>
      <h2 className="section">Photos</h2>
      <ul className="list flat">
        {credits.map((c) => (
          <li key={c.exerciseId} className="row static">
            <span className="stack"><span className="t">{c.name}</span><span className="muted s">{c.author}</span></span>
            <a className="credit-link" href={c.url}>{c.license}</a>
          </li>
        ))}
      </ul>
    </>
  )
}
