import { useCallback, useEffect, useRef } from 'react'
import type { ReactNode } from 'react'

import { useLearningRevision } from '../learning-data/learningChanges'
import { useLearningResource } from '../learning-data/useLearningResource'
import { fetchReviewSummary, isEvening } from './api'
import { ReviewSummaryContext } from './useReviewSummary'

export default function ReviewSummaryProvider({ userId, children }: { userId: string; children: ReactNode }) {
  const revision = useLearningRevision('summary')
  const retried = useRef(false)
  const load = useCallback((signal: AbortSignal) => fetchReviewSummary(userId, signal), [userId])
  const resource = useLearningResource(load, revision)
  const { state, retry, reloadLatest } = resource

  const refreshVisible = useCallback(() => {
    if (document.visibilityState === 'visible') retry()
  }, [retry])

  useEffect(() => {
    const resume = () => {
      if (document.visibilityState === 'visible') reloadLatest()
    }
    document.addEventListener('visibilitychange', resume)
    window.addEventListener('focus', refreshVisible)
    window.addEventListener('online', refreshVisible)
    return () => {
      document.removeEventListener('visibilitychange', resume)
      window.removeEventListener('focus', refreshVisible)
      window.removeEventListener('online', refreshVisible)
    }
  }, [refreshVisible, reloadLatest])

  useEffect(() => {
    // Allow one automatic recovery if the connection failed at the reminder boundary.
    if (state.status === 'stale' || state.status === 'error') {
      const transient = state.error?.kind === 'network' || (state.error?.status ?? 0) >= 500
      if (!transient || retried.current) return
      const timer = window.setTimeout(() => {
        retried.current = true
        refreshVisible()
      }, 15_000)
      return () => window.clearTimeout(timer)
    }
    if (state.status !== 'ready') return
    retried.current = false
    const summary = state.data
    const next = isEvening(summary) ? summary.next_local_midnight_at : summary.reminder_at
    const delay = Date.parse(next) - Date.parse(summary.server_now)
    const timer = window.setTimeout(refreshVisible, Math.max(250, delay))
    return () => window.clearTimeout(timer)
  }, [state, refreshVisible])

  return <ReviewSummaryContext.Provider value={resource}>{children}</ReviewSummaryContext.Provider>
}
