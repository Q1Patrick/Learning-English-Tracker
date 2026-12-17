import { ApiError } from '../../shared/api/errors'
import { writeWithSession } from '../auth/session'
import { notifyLearningChange } from '../learning-data/learningChanges'
import { isCalendarDate, isNonNegativeInteger, isRecord, readLearningData } from '../learning-data/api'

export interface GoalDraft {
  target_date: string
  target_minutes: number
  notes: string
}

export interface DailyGoal extends GoalDraft {
  id: string
}

export function isGoalMinutes(value: unknown): value is number {
  return isNonNegativeInteger(value) && value >= 5 && value <= 480
}

function isGoal(value: unknown): value is DailyGoal {
  return isRecord(value) && typeof value.id === 'string' && /^[a-f0-9-]{36}$/i.test(value.id)
    && isCalendarDate(value.target_date) && isGoalMinutes(value.target_minutes) && typeof value.notes === 'string'
}

function isPageLink(value: unknown): value is string | null {
  return value === null || (typeof value === 'string' && value.length > 0)
}

export async function fetchGoals(page: number, from: string, to: string, signal: AbortSignal) {
  const params = new URLSearchParams({ page: String(page) })
  if (from) params.set('date_from', from)
  if (to) params.set('date_to', to)
  const response = await readLearningData(`goals/?${params}`, signal)
  if (!isRecord(response) || !isNonNegativeInteger(response.count)
    || !isPageLink(response.next) || !isPageLink(response.previous)
    || !Array.isArray(response.results) || !response.results.every(isGoal)
    || response.results.length > response.count) {
    throw new ApiError({ kind: 'invalid-response', code: 'invalid_goal_page' })
  }
  return {
    count: response.count, entries: response.results as DailyGoal[],
    hasNext: response.next !== null, hasPrevious: response.previous !== null,
  }
}

export async function saveGoal(userId: string, id: string | undefined, draft: GoalDraft, signal: AbortSignal) {
  const response = await writeWithSession({
    userId, endpoint: id ? `goals/${id}/` : 'goals/',
    method: id ? 'PATCH' : 'POST', body: draft, signal,
  })
  if (!isGoal(response) || (id && response.id !== id)) {
    throw new ApiError({ kind: 'invalid-response', code: 'invalid_goal_save' })
  }
  notifyLearningChange('goal')
}

export async function removeGoal(userId: string, id: string, signal: AbortSignal) {
  const response = await writeWithSession({ userId, endpoint: `goals/${id}/`, method: 'DELETE', signal })
  if (response !== undefined) throw new ApiError({ kind: 'invalid-response', code: 'invalid_goal_delete' })
  notifyLearningChange('goal')
}
