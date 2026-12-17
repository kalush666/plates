import { plannedFor } from '../domain/calendar'
import { startDraft } from '../domain/logger'
import type { LinkAction } from '../domain/links'
import { dayKey } from '../domain/streak'
import { getDraft, saveDraft } from './repo'
import { startRoutine } from './routines'
import { setRestDay } from './schedule'
import { db, getSettings, type PlatesDB } from './schema'

export interface LinkResult {
  /** Shown in the status bar, when there is something to say. */
  message?: string
  undo?: () => unknown
}

/**
 * Runs a quick action. Never replaces a workout that is in progress. Rest day only ever marks (it does not toggle),
 * so opening the same link twice is harmless.
 */
export async function runLink(a: LinkAction, d: PlatesDB = db, now = Date.now()): Promise<LinkResult> {
  if (a.kind === 'rest-day') {
    const date = dayKey(now)
    if (!(await setRestDay(date, true, d))) return { message: 'Today is already a rest day' }
    return { message: 'Marked as rest day', undo: () => setRestDay(date, false, d) }
  }
  if (await getDraft(d)) return { message: 'Your workout is already in progress' }
  if (a.kind === 'routine') {
    return (await startRoutine(a.id, d)) ? {} : { message: 'That routine no longer exists' }
  }
  if (a.kind === 'today') {
    const date = dayKey(now)
    const settings = await getSettings(d)
    const plan = await d.plan.get(date)
    const id = plannedFor(date, new Map(plan ? [[date, plan.templateId]] : []), settings.schedule)
    if (id && (await startRoutine(id, d))) return {}
  }
  await saveDraft(startDraft(crypto.randomUUID(), 'Workout', now), d)
  return {}
}
