import { ApiError } from '../../shared/api/errors'
import { isCalendarDate, isNonNegativeInteger, isRecord, readLearningData } from '../learning-data/api'
import { isActivityType, type ActivityType } from '../study-sessions/activity-types'

interface ActivityBreakdownEntry {
  activity_type: ActivityType
  minutes: number
  sessions: number
}

function isActivityBreakdownEntry(value: unknown): value is ActivityBreakdownEntry {
  return isRecord(value) && isActivityType(value.activity_type)
    && isNonNegativeInteger(value.minutes) && isNonNegativeInteger(value.sessions)
}

function invalidDashboard() {
  return new ApiError({ kind: 'invalid-response', code: 'invalid_dashboard_statistics' })
}

export async function fetchDashboard(signal: AbortSignal) {
  const response = await readLearningData('statistic/dashboard/', signal)
  if (!isRecord(response) || response.success !== true || !isRecord(response.data)) throw invalidDashboard()

  const data = response.data
  if (!isCalendarDate(data.date) || typeof data.timezone !== 'string' || !data.timezone.trim()
    || !isNonNegativeInteger(data.target_minutes) || !isNonNegativeInteger(data.studied_minutes)
    || !isNonNegativeInteger(data.remaining_minutes) || !isNonNegativeInteger(data.sessions_count)
    || !isNonNegativeInteger(data.week_minutes) || typeof data.progress_percent !== 'number'
    || !Number.isFinite(data.progress_percent) || data.progress_percent < 0 || data.progress_percent > 100
    || !Array.isArray(data.activity_breakdown) || !data.activity_breakdown.every(isActivityBreakdownEntry)) {
    throw invalidDashboard()
  }

  return {
    date: data.date,
    timezone: data.timezone,
    targetMinutes: data.target_minutes,
    studiedMinutes: data.studied_minutes,
    remainingMinutes: data.remaining_minutes,
    progressPercent: data.progress_percent,
    sessionCount: data.sessions_count,
    weekMinutes: data.week_minutes,
    activityBreakdown: data.activity_breakdown,
  }
}
