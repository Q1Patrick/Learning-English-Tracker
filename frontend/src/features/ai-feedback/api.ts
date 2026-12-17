import { ApiError } from '../../shared/api/errors'
import { writeWithSession } from '../auth/session'
import { notifyLearningChange } from '../learning-data/learningChanges'
import { isNonNegativeInteger, isRecord, readLearningData } from '../learning-data/api'

export type FeedbackStatus = 'pending' | 'completed' | 'failed'

export interface FeedbackSummary {
  id: string
  original_text: string
  corrected_text: string
  grammar_score: number | null
  vocabulary_score: number | null
  clarity_score: number | null
  status: FeedbackStatus
  created_at: string
  error_code: string
}

interface Mistake {
  original: string
  correction: string
  explanation: string
}

export interface FeedbackDetail extends FeedbackSummary {
  overall_feedback: string
  mistakes: Mistake[]
  suggestions: string[]
  model_name: string
}

export function isFeedbackId(value: unknown): value is string {
  return typeof value === 'string' && /^[a-f\d]{8}-[a-f\d]{4}-[a-f\d]{4}-[a-f\d]{4}-[a-f\d]{12}$/i.test(value)
}

function invalidResponse() {
  return new ApiError({ kind: 'invalid-response', code: 'invalid_feedback_response' })
}

function isScore(value: unknown) {
  return value === null || (isNonNegativeInteger(value) && value <= 100)
}

function isFeedbackSummary(value: unknown): value is FeedbackSummary & Record<string, unknown> {
  return isRecord(value) && isFeedbackId(value.id) && typeof value.original_text === 'string'
    && typeof value.corrected_text === 'string' && typeof value.error_code === 'string'
    && (value.status === 'pending' || value.status === 'completed' || value.status === 'failed')
    && isScore(value.grammar_score) && isScore(value.vocabulary_score) && isScore(value.clarity_score)
    && typeof value.created_at === 'string' && Number.isFinite(Date.parse(value.created_at))
}

function isMistake(value: unknown): value is Mistake {
  return isRecord(value) && typeof value.original === 'string'
    && typeof value.correction === 'string' && typeof value.explanation === 'string'
}

function isFeedbackDetail(value: unknown): value is FeedbackDetail {
  return isFeedbackSummary(value) && typeof value.overall_feedback === 'string' && typeof value.model_name === 'string'
    && Array.isArray(value.mistakes) && value.mistakes.every(isMistake)
    && Array.isArray(value.suggestions) && value.suggestions.every((item) => typeof item === 'string')
}

export async function fetchFeedbackHistory(page: number, signal: AbortSignal) {
  const response = await readLearningData(`ai-feedback/history/?page=${page}`, signal)
  if (!isRecord(response) || !isNonNegativeInteger(response.count) || !Array.isArray(response.results)
    || !response.results.every(isFeedbackSummary)
    || (response.next !== null && typeof response.next !== 'string')
    || (response.previous !== null && typeof response.previous !== 'string')) throw invalidResponse()

  return { items: response.results, hasNext: response.next !== null, hasPrevious: response.previous !== null }
}

export async function fetchFeedback(id: string, signal: AbortSignal) {
  const response = await readLearningData(`ai-feedback/${id.toLowerCase()}/`, signal)
  if (!isFeedbackDetail(response) || response.id.toLowerCase() !== id.toLowerCase()) throw invalidResponse()
  return response
}

export async function submitFeedback(userId: string, text: string, key: string, signal: AbortSignal) {
  const response = await writeWithSession({
    userId,
    endpoint: 'ai-feedback/',
    method: 'POST',
    body: { text },
    idempotencyKey: key,
    independentResponse: { milliseconds: 45_000, code: 'feedback_write_timeout' },
    signal,
  }).finally(() => notifyLearningChange('feedback'))
  if (!isRecord(response) || response.success !== true || !isFeedbackDetail(response.data)
    || response.data.status !== 'completed') throw invalidResponse()
  return response.data.id
}
