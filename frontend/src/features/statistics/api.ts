import { ApiError } from '../../shared/api/errors'
import { isCalendarDate, isNonNegativeInteger, isRecord, readLearningData } from '../learning-data/api'
import { mastery } from '../vocabulary/filters'
import type { Rating } from '../vocabulary-review/api'
import { ratings } from '../vocabulary-review/ratings'

interface ReviewEntry {
  id: number
  word: string
  rating: Rating
  reviewed_at: string
  next_review_on: string
}

function invalid() {
  return new ApiError({ kind: 'invalid-response', code: 'invalid_vocabulary_statistics' })
}

function validCounts(value: unknown, keys: string[], total: unknown): value is Record<string, number> {
  if (!isRecord(value) || !isNonNegativeInteger(total)) return false
  let count = 0
  for (const key of keys) {
    const amount = value[key]
    if (!isNonNegativeInteger(amount)) return false
    count += amount
  }
  return count === total
}

export async function fetchVocabularyStatistics(userId: string, signal: AbortSignal) {
  const response = await readLearningData('statistic/vocabulary/', signal)
  if (!isRecord(response) || response.success !== true || !isRecord(response.data)) throw invalid()
  const data = response.data
  const levels = new Map(mastery)
  if (isRecord(data.mastery) && 'unclassified' in data.mastery) levels.set('unclassified', 'Chưa phân loại')
  if (typeof data.user_id !== 'string' || !isNonNegativeInteger(data.total_words)
    || !isNonNegativeInteger(data.total_reviews)
    || !validCounts(data.mastery, [...levels.keys()], data.total_words)
    || !validCounts(data.ratings, ratings.map(({ value }) => value), data.total_reviews)) throw invalid()
  if (data.user_id !== userId) {
    throw new ApiError({ kind: 'http', status: 401, code: 'statistics_session_changed' })
  }
  return { totalWords: data.total_words, levels, mastery: data.mastery, totalReviews: data.total_reviews, ratings: data.ratings }
}

function isEntry(value: unknown): value is ReviewEntry {
  return isRecord(value) && isNonNegativeInteger(value.id) && typeof value.word === 'string'
    && typeof value.reviewed_at === 'string' && Number.isFinite(Date.parse(value.reviewed_at))
    && isCalendarDate(value.next_review_on) && ratings.some((rating) => rating.value === value.rating)
}

export const historyPageSize = 5

export async function fetchReviewHistory(page: number, signal: AbortSignal) {
  const data = await readLearningData(`vocabulary/review/history/?page=${page}&page_size=${historyPageSize}`, signal)
  if (!isRecord(data) || !isNonNegativeInteger(data.count) || !Array.isArray(data.results)
    || !data.results.every(isEntry) || data.results.length > historyPageSize || data.results.length > data.count
    || (data.count > 0 && !data.results.length)
    || (data.next !== null && typeof data.next !== 'string')) throw invalid()
  return { entries: data.results, count: data.count, hasNext: data.next !== null }
}
