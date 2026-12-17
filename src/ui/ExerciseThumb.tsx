import type { Exercise } from '../domain/types'
import { BodyFigure } from './BodyFigure'

/** Photo thumbnail when we have a licensed one; otherwise our own muscle icon for the exercise. */
export function ExerciseThumb({ exercise }: { exercise: Pick<Exercise, 'image' | 'muscleGroups'> }) {
  return (
    <span className="thumb" aria-hidden="true">
      {exercise.image
        ? <img src={`${import.meta.env.BASE_URL}ex/${exercise.image}`} alt="" width={44} height={44} loading="lazy" />
        : <BodyFigure muscles={exercise.muscleGroups.slice(0, 2)} compact />}
    </span>
  )
}
