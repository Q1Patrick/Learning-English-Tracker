import { ApiError } from '../../shared/api/errors'
import { writeWithSession } from '../auth/session'
import { notifyLearningChange } from '../learning-data/learningChanges'
import { fetchDashboard } from '../dashboard/api'
import { isNonNegativeInteger, isRecord, readLearningData } from '../learning-data/api'
import { isActivityType, type ActivityType } from './activity-types'

export interface SessionFilters {
  activity: string
  from: string
  to: string
  search: string
}

export interface StudySessionDraft {
  activity_type: ActivityType
  duration_minutes: number
  score: number | null
  notes: string
  studied_at_local?: string
}

export interface StudySession extends Omit<StudySessionDraft, 'studied_at_local'> {
  id: string
  studied_at: string
}

export function isDuration(value: unknown): value is number {
  return isNonNegativeInteger(value) && value >= 1 && value <= 720
}

export function isScore(value: unknown): value is number {
  return isNonNegativeInteger(value) && value <= 100
}

function isStudySession(value: unknown): value is StudySession {
  return isRecord(value) && typeof value.id === 'string'
    && /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(value.id)
    && isActivityType(value.activity_type) && isDuration(value.duration_minutes)
    && (value.score === null || isScore(value.score)) && typeof value.notes === 'string'
    && typeof value.studied_at === 'string' && /(?:Z|[+-]\d{2}:\d{2})$/.test(value.studied_at)
    && Number.isFinite(Date.parse(value.studied_at))
}

function isPageLink(value: unknown): value is string | null {
  return value === null || (typeof value === 'string' && value.length > 0)
}

function isTimeZone(value: unknown): value is string {
  if (typeof value !== 'string' || !value) return false
  try {
    new Intl.DateTimeFormat('vi-VN', { timeZone: value })
    return true
  } catch {
    return false
  }
}

export const filterQueryKeys = { activity: 'activity_type', from: 'date_from', to: 'date_to', search: 'search' } as const

export function writeSessionFilters(params: URLSearchParams, filters: SessionFilters): void {
  for (const [key, query] of Object.entries(filterQueryKeys)) {
    const value = filters[key as keyof SessionFilters]
    if (value) params.set(query, value)
    else params.delete(query)
  }
}

export async function fetchStudySessions(page: number, filters: SessionFilters, signal: AbortSignal) {
  const params = new URLSearchParams({ page: String(page), page_size: '20' })
  writeSessionFilters(params, filters)
  const response = await readLearningData(`study-sessions/?${params}`, signal)
  if (!isRecord(response) || !isNonNegativeInteger(response.count)
    || !isPageLink(response.next) || !isPageLink(response.previous)
    || !Array.isArray(response.results) || !response.results.every(isStudySession)
    || response.results.length > response.count) {
    throw new ApiError({ kind: 'invalid-response', code: 'invalid_study_session_page' })
  }
  // Django cũ trả cùng danh sách nhưng thiếu timezone. Dashboard vẫn cung cấp
  // múi giờ hồ sơ hiệu lực, kể cả khi đã dùng giá trị mặc định phía server.
  const supportsLocalTime = response.timezone !== undefined
  const timezone = supportsLocalTime ? response.timezone : (await fetchDashboard(signal)).timezone
  if (!isTimeZone(timezone)) throw new ApiError({ kind: 'invalid-response', code: 'invalid_study_session_timezone' })
  return {
    count: response.count, timezone, supportsLocalTime, entries: response.results as StudySession[],
    hasNext: response.next !== null, hasPrevious: response.previous !== null,
  }
}

export async function saveStudySession(userId: string, id: string | undefined, draft: StudySessionDraft, signal: AbortSignal) {
  const response = await writeWithSession({
    userId, endpoint: id ? `study-sessions/${id}/` : 'study-sessions/',
    method: id ? 'PATCH' : 'POST', body: draft, signal,
  })
  if (!isStudySession(response) || (id && response.id !== id)) {
    throw new ApiError({ kind: 'invalid-response', code: 'invalid_study_session_save' })
  }
  notifyLearningChange('study')
}

export async function removeStudySession(userId: string, id: string, signal: AbortSignal) {
  const response = await writeWithSession({ userId, endpoint: `study-sessions/${id}/`, method: 'DELETE', signal })
  if (response !== undefined) throw new ApiError({ kind: 'invalid-response', code: 'invalid_study_session_delete' })
  notifyLearningChange('study')
}
