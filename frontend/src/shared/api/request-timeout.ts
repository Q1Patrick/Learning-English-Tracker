import { ApiError } from './errors.ts'

interface RequestTimeoutOptions {
  milliseconds: number
  code: string
  signal?: AbortSignal
}

export async function withRequestTimeout<T>(
  request: (signal: AbortSignal) => Promise<T>,
  { milliseconds, code, signal }: RequestTimeoutOptions,
): Promise<T> {
  const controller = new AbortController()
  const cancel = () => controller.abort()
  if (signal?.aborted) cancel()
  else signal?.addEventListener('abort', cancel, { once: true })

  let timedOut = false
  const timer = setTimeout(() => {
    if (controller.signal.aborted) return
    timedOut = true
    cancel()
  }, milliseconds)
  try {
    return await request(controller.signal)
  } catch (error: unknown) {
    if (timedOut) throw new ApiError({ kind: 'network', code })
    throw error
  } finally {
    clearTimeout(timer)
    signal?.removeEventListener('abort', cancel)
  }
}
