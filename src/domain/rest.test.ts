import { describe, expect, it } from 'vitest'
import { REST_MAX_SEC, restSecFor } from './rest'

describe('restSecFor', () => {
  it('uses the exercise time, else the default', () => {
    expect(restSecFor({ restSec: 180 }, 90)).toBe(180)
    expect(restSecFor({}, 90)).toBe(90)
    expect(restSecFor(undefined, 60)).toBe(60)
  })
  it('ignores nonsense values', () => {
    expect(restSecFor({ restSec: 0 }, 90)).toBe(90)
    expect(restSecFor({ restSec: -5 }, 90)).toBe(90)
    expect(restSecFor({ restSec: NaN }, 90)).toBe(90)
    expect(restSecFor({ restSec: REST_MAX_SEC + 1 }, 90)).toBe(90)
  })
})
