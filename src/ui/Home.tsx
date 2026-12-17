import { History } from './History'
import { LevelBadge } from './LevelBadge'
import { Today } from './Today'

/** Phase 9 shell: level badge, today, history. The week calendar replaces the middle in Phase 11. */
export function Home() {
  return (
    <>
      <LevelBadge />
      <Today />
      <History />
    </>
  )
}
