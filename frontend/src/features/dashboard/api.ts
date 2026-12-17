import { ApiError } from '../../shared/api/errors'
import { isCalendarDate, isNonNegativeInteger, isRecord, readLearningData } from '../learning-data/api'
import { isActivityType, type ActivityType } from '../study-sessions/activity-types'

interface ActivityBreakdownEntry {
  activity_type: ActivityType
  minutes: number
  sessions: number
}

export interface QuizDay {
  date: string
  total_completed: number
  average_score: number | null
}

export interface QuizStatistics {
  total_completed: number
  average_score: number | null
  best_score: number | null
  recent_score: number | null
  progress_over_time: QuizDay[]
}

export type DashboardData = Awaited<ReturnType<typeof fetchDashboard>>

function isScore(value: unknown, attempts: number) {
  return attempts === 0 ? value === null : typeof value === 'number' && value >= 0 && value <= 100
}

function isQuizStatistics(value: unknown, today: string): value is QuizStatistics {
  if (!isRecord(value) || !isNonNegativeInteger(value.total_completed)
    || !isScore(value.average_score, value.total_completed)
    || !isScore(value.best_score, value.total_completed)
    || !isScore(value.recent_score, value.total_completed)
    || !Array.isArray(value.progress_over_time) || value.progress_over_time.length !== 30) return false
  const days = value.progress_over_time
  let count = 0
  for (const [index, day] of days.entries()) {
    if (!isRecord(day) || !isCalendarDate(day.date) || !isNonNegativeInteger(day.total_completed)
      || !isScore(day.average_score, day.total_completed)
      || Date.parse(today) - Date.parse(day.date) !== (days.length - index - 1) * 86_400_000) return false
    count += day.total_completed
  }
  return count <= value.total_completed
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
    // A malformed or missing quiz block must not erase the existing learning statistics.
    quiz: isQuizStatistics(data.quiz_statistics, data.date) ? data.quiz_statistics : null,
  }
}
