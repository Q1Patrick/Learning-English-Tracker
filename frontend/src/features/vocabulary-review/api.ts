import { ApiError } from '../../shared/api/errors'
import { writeWithSession } from '../auth/session'
import { isCalendarDate, isNonNegativeInteger, isRecord, readLearningData } from '../learning-data/api'
import { notifyLearningChange } from '../learning-data/learningChanges'
import type { VocabularyEntry } from '../vocabulary/api'

export type Rating = 'again' | 'hard' | 'good' | 'easy'

export interface ReviewCard extends Omit<VocabularyEntry, 'mastery_level'> {
  next_review_on: string
  schedule_version: number
}

export interface ReviewSubmission {
  rating: Rating
  key: string
}

export interface ReviewSummary {
  user_id: string
  reminder_at: string
  notice_state: 'unread' | 'shown' | 'read'
  date: string
  timezone: string
  server_now: string
  next_local_midnight_at: string
  due_today: number
  overdue: number
  due_total: number
  reviewed_today: number
  yesterday_due_today: number
}

function invalidResponse() {
  return new ApiError({ kind: 'invalid-response', code: 'invalid_review_response' })
}

function isInstant(value: unknown): value is string {
  return typeof value === 'string' && Number.isFinite(Date.parse(value))
}

function isSummary(value: unknown): value is ReviewSummary {
  return isRecord(value) && isCalendarDate(value.date) && typeof value.timezone === 'string'
    && typeof value.user_id === 'string' && isInstant(value.reminder_at)
    && (value.notice_state === 'unread' || value.notice_state === 'shown' || value.notice_state === 'read')
    && isInstant(value.server_now) && isInstant(value.next_local_midnight_at)
    && Date.parse(value.reminder_at) < Date.parse(value.next_local_midnight_at)
    && Date.parse(value.next_local_midnight_at) > Date.parse(value.server_now)
    && isNonNegativeInteger(value.due_today) && isNonNegativeInteger(value.overdue)
    && isNonNegativeInteger(value.due_total) && value.due_total === value.due_today + value.overdue
    && isNonNegativeInteger(value.reviewed_today) && isNonNegativeInteger(value.yesterday_due_today)
    && value.yesterday_due_today <= value.due_today
}

function isCard(value: unknown): value is ReviewCard {
  return isRecord(value) && typeof value.id === 'string'
    && /^[a-f\d]{8}-[a-f\d]{4}-[a-f\d]{4}-[a-f\d]{4}-[a-f\d]{12}$/i.test(value.id)
    && typeof value.word === 'string' && typeof value.meaning === 'string'
    && typeof value.part_of_speech === 'string' && typeof value.translation === 'string'
    && typeof value.example_sentence === 'string' && typeof value.notes === 'string'
    && isCalendarDate(value.next_review_on) && isNonNegativeInteger(value.schedule_version)
}

export async function fetchReviewSummary(userId: string, signal: AbortSignal) {
  const response = await readLearningData('vocabulary/review/summary/', signal)
  if (!isRecord(response) || response.success !== true || !isSummary(response.data)) throw invalidResponse()
  if (response.data.user_id !== userId) {
    throw new ApiError({ kind: 'http', status: 401, code: 'review_session_changed' })
  }
  return response.data
}

export function isEvening(summary: ReviewSummary) {
  return Date.parse(summary.server_now) >= Date.parse(summary.reminder_at)
}

export async function acknowledgeNotice(summary: ReviewSummary, action: 'read' | 'claim', signal: AbortSignal) {
  const response = await writeWithSession({
    userId: summary.user_id,
    endpoint: 'vocabulary/review/reminder/',
    method: 'POST',
    body: { user_id: summary.user_id, date: summary.date, evening: isEvening(summary), action },
    signal,
    independentResponse: { milliseconds: 8000, code: 'review_notice_timeout' },
  })
  if (!isRecord(response) || response.success !== true || !isRecord(response.data)
    || typeof response.data.show !== 'boolean' || typeof response.data.read !== 'boolean') throw invalidResponse()
  return { show: response.data.show, read: response.data.read }
}

// Reviewed cards leave the queue. The next batch always starts on page one.
export async function fetchDueCards(signal: AbortSignal) {
  const page = await readLearningData('vocabulary/review/due/?page_size=20', signal)
  if (!isRecord(page) || !isNonNegativeInteger(page.count)
    || !Array.isArray(page.results) || !page.results.every(isCard)
    || page.results.length > page.count || (page.count > 0 && !page.results.length)
    || new Set(page.results.map((card) => card.id)).size !== page.results.length) throw invalidResponse()
  return { count: page.count, cards: page.results }
}

export async function submitReview(userId: string, card: ReviewCard, submission: ReviewSubmission, signal: AbortSignal) {
  const response = await writeWithSession({
    userId,
    endpoint: `vocabulary/${card.id}/review/`,
    method: 'POST',
    body: { rating: submission.rating, schedule_version: card.schedule_version },
    idempotencyKey: submission.key,
    signal,
  }).finally(() => notifyLearningChange('review'))
  if (!isRecord(response) || response.success !== true || !isRecord(response.data)) throw invalidResponse()
  const result = response.data
  if (!isNonNegativeInteger(result.id) || result.vocabulary_id !== card.id || result.rating !== submission.rating
    || result.schedule_version !== card.schedule_version + 1 || !isInstant(result.reviewed_at)
    || !isCalendarDate(result.next_review_on)) throw invalidResponse()
  return result.next_review_on
}
