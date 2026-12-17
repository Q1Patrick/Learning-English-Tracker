import { useCallback, useEffect, useRef, useState } from 'react'

import { isApiError } from '../../shared/api/errors'
import type { ApiError } from '../../shared/api/errors'
import { useAuth } from '../auth/useAuth'

export type LearningSnapshot<T> = { status: 'ready' | 'refreshing'; data: T }
  | { status: 'stale'; data: T; error: ApiError }

type LearningState<T> = { status: 'loading' }
  | { status: 'error'; error: ApiError | null }
  | LearningSnapshot<T>

function canRetainSnapshot(error: ApiError | null): error is ApiError {
  return error !== null && (error.kind === 'network' || error.kind === 'invalid-response' || (error.status ?? 0) >= 500)
}

// Mỗi instance ứng với một tài khoản và một truy vấn. Đổi key bỏ cả bản đọc lẫn yêu cầu cũ.
export function useLearningResource<T>(load: (signal: AbortSignal) => Promise<T>, refreshKey = 0) {
  const { retrySession } = useAuth()
  const [state, setState] = useState<LearningState<T>>({ status: 'loading' })
  const activeRead = useRef<AbortController | null>(null)

  const retry = useCallback(() => {
    if (activeRead.current) return
    const controller = new AbortController()
    activeRead.current = controller
    setState((current) => 'data' in current ? { status: 'refreshing', data: current.data } : { status: 'loading' })
    void load(controller.signal).then((data) => {
      if (!controller.signal.aborted) setState({ status: 'ready', data })
    }).catch((failure: unknown) => {
      if (controller.signal.aborted) return
      const error = isApiError(failure) ? failure : null
      setState((current) => 'data' in current && canRetainSnapshot(error)
        ? { status: 'stale', data: current.data, error }
        : { status: 'error', error })
      if (error?.status === 401) void retrySession({ background: true })
    }).finally(() => {
      if (activeRead.current === controller) activeRead.current = null
    })
  }, [load, retrySession])

  useEffect(() => {
    retry()
    return () => {
      activeRead.current?.abort()
      activeRead.current = null
    }
  }, [retry, refreshKey])

  // On write or return to the tab an earlier read can predate a confirmed change.
  const reloadLatest = useCallback(() => {
    activeRead.current?.abort()
    activeRead.current = null
    retry()
  }, [retry])

  return { state, retry, reloadLatest }
}
