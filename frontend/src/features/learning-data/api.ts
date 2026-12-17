import { apiClient } from '../../shared/api/client'
import { ApiError } from '../../shared/api/errors'
import { withRequestTimeout } from '../../shared/api/request-timeout'
import { getAuthSnapshot } from '../auth/session'

export const learningTimeoutCode = 'learning_read_timeout'

export function readLearningData(endpoint: string, signal: AbortSignal): Promise<unknown> {
  const session = getAuthSnapshot()
  if (session.status !== 'authenticated') {
    return Promise.reject(new ApiError({ kind: 'http', status: 401, code: 'learning_session_changed' }))
  }
  return withRequestTimeout(
    (requestSignal) => apiClient.request(endpoint, {
      session: true,
      expectedUserId: session.user.id,
      cache: 'no-store',
      signal: requestSignal,
    }),
    { milliseconds: 8_000, code: learningTimeoutCode, signal },
  )
}

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

export function isNonNegativeInteger(value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0
}

export function isCalendarDate(value: unknown): value is string {
  if (typeof value !== 'string' || !/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(value) || value.startsWith('0000-')) return false
  const date = new Date(`${value}T00:00:00Z`)
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value
}
