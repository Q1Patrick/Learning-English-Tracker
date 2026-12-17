import { useCallback, useEffect, useRef, useState } from 'react'

import { isApiError } from '../../shared/api/errors'
import { useAuth } from '../auth/useAuth'
import { notifyLearningChange } from '../learning-data/learningChanges'
import { acknowledgeNotice, isEvening } from './api'
import { useReviewSummary } from './useReviewSummary'

export function useReviewNotice(open: boolean, reviewing: boolean) {
  const { state, retry } = useReviewSummary()
  const { retrySession } = useAuth()
  const summary = 'data' in state ? state.data : null
  const evening = summary && isEvening(summary)
  const period = summary ? `${summary.date}-${evening}` : ''
  const [announced, setAnnounced] = useState('')
  const [read, setRead] = useState('')
  const [unsynced, setUnsynced] = useState('')
  const pending = useRef(new Map<string, AbortController>())
  const unread = Boolean(summary?.due_total && summary.notice_state !== 'read' && read !== period)

  useEffect(() => {
    const requests = pending.current
    return () => {
      requests.forEach((request) => request.abort())
      requests.clear()
    }
  }, [])

  const acknowledge = useCallback((action: 'read' | 'claim') => {
    if (!summary || !unread) return
    const key = period + action
    if (pending.current.has(key)) return
    const controller = new AbortController()
    pending.current.set(key, controller)
    void acknowledgeNotice(summary, action, controller.signal).then((result) => {
      if (controller.signal.aborted) return
      if (result.read) setRead(period)
      if (action === 'read') notifyLearningChange('notice')
      else if (result.show && document.visibilityState === 'visible') setAnnounced(period)
    }).catch((error: unknown) => {
      if (controller.signal.aborted) return
      if (isApiError(error) && (error.status === 401 || error.code === 'csrf_failed')) {
        void retrySession({ background: true })
      } else if (isApiError(error) && error.status === 409) {
        retry()
      } else if (action === 'read') {
        setRead(period)
        setUnsynced(period)
      }
      // Failed claims stay silent. A new, valid summary can try again on focus.
    }).finally(() => pending.current.delete(key))
  }, [period, summary, unread, retry, retrySession])

  useEffect(() => {
    if (!unread || state.status !== 'ready' || document.visibilityState !== 'visible') return
    if (open || (reviewing && announced === period)) acknowledge('read')
    else if (!reviewing && evening && summary?.notice_state === 'unread' && announced !== period) {
      acknowledge('claim')
    }
  }, [open, unread, reviewing, evening, announced, period, summary, state.status, acknowledge])

  return {
    unread,
    unsynced: Boolean(period && unsynced === period),
    show: unread && !open && !reviewing && announced === period && state.status !== 'stale',
    dismiss() {
      setRead(period)
      acknowledge('read')
    },
  }
}
