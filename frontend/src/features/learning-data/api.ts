import { apiClient } from '../../shared/api/client'
import { withRequestTimeout } from '../../shared/api/request-timeout'

export const learningTimeoutCode = 'learning_read_timeout'

export function readLearningData(endpoint: string, signal: AbortSignal): Promise<unknown> {
  return withRequestTimeout(
    (requestSignal) => apiClient.request(endpoint, {
      session: true,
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
