import { useLayoutEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { Sparkles } from 'lucide-react'
import { generatePath, Link, useNavigate } from 'react-router'

import { isApiError } from '../../shared/api/errors'
import type { ApiError } from '../../shared/api/errors'
import PageBanner from '../../shared/ui/PageBanner'
import { protectedPaths } from '../auth/protected-routes'
import { getAuthSnapshot } from '../auth/session'
import { useAuth } from '../auth/useAuth'
import { submitFeedback } from './api'
import { describeSubmissionError, isKnownFeedbackFailure } from './feedback-messages'
import '../learning-data/learning-data.css'
import './ai-feedback.css'

const minLength = 3
const maxLength = 5000
const number = new Intl.NumberFormat('vi-VN')

interface Submission {
  key: string
  text: string
}

interface Failure {
  error: ApiError | null
  repeat: Submission | null
}

function repeatWithSameKey(error: ApiError | null) {
  if (error?.kind !== 'http') return true
  if (error.status === 401 || error.code === 'csrf_failed' || error.status === 429) return true
  if (error.status === 409) return error.code === 'request_in_progress'
  return (error.status ?? 0) >= 500 && !isKnownFeedbackFailure(error.code)
}

function WritingForm({ userId }: { userId: string }) {
  const { retrySession } = useAuth()
  const navigate = useNavigate()
  const textarea = useRef<HTMLTextAreaElement>(null)
  const active = useRef<AbortController | null>(null)
  const [draft, setDraft] = useState('')
  const [busy, setBusy] = useState(false)
  const [validation, setValidation] = useState('')
  const [failure, setFailure] = useState<Failure | null>(null)
  const trimmedText = draft.trim()
  const length = Array.from(trimmedText).length
  const repeating = failure?.repeat ?? null

  useLayoutEffect(() => () => active.current?.abort(), [])

  async function send(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (active.current) return
    if (length < minLength || length > maxLength) {
      setValidation('Nhập bài viết tiếng Anh từ 3 đến 5.000 ký tự.')
      textarea.current?.focus()
      return
    }

    const submission = repeating ?? { key: crypto.randomUUID(), text: trimmedText }
    const controller = new AbortController()
    active.current = controller
    setBusy(true)
    setValidation('')
    setFailure(null)
    try {
      const id = await submitFeedback(userId, submission.text, submission.key, controller.signal)
      const auth = getAuthSnapshot()
      if (!controller.signal.aborted && auth.status === 'authenticated' && auth.user.id === userId) {
        void navigate(generatePath(protectedPaths.aiFeedbackDetail, { feedbackId: id }), { replace: true })
      }
    } catch (error) {
      if (controller.signal.aborted) return
      const apiError = isApiError(error) ? error : null
      setFailure({ error: apiError, repeat: repeatWithSameKey(apiError) ? submission : null })
      if (apiError?.status === 401 || apiError?.code === 'csrf_failed') void retrySession({ background: true })
    } finally {
      active.current = null
      if (!controller.signal.aborted) setBusy(false)
    }
  }

  const disableSend = busy || failure?.error?.code === 'ai_not_configured'
    || failure?.error?.code === 'ai_configuration_error' || failure?.error?.code === 'ai_refused'
    || failure?.error?.code === 'ai_qa_fixture_only'

  return (
    <form className="learning-panel writing-form" onSubmit={(event) => { void send(event) }} noValidate>
      <label htmlFor="feedback-writing">Bài viết tiếng Anh của bạn</label>
      <textarea id="feedback-writing" ref={textarea} value={draft} rows={8} lang="en" required
        readOnly={busy || repeating !== null}
        aria-invalid={Boolean(validation) || length > maxLength}
        aria-describedby={validation ? 'feedback-count feedback-validation' : 'feedback-count'}
        onChange={(event) => {
          setDraft(event.target.value)
          setValidation('')
          setFailure(null)
        }} />
      <p id="feedback-count" className="feedback-count" data-over-limit={length > maxLength}>
        {number.format(length)}/{number.format(maxLength)} ký tự
      </p>
      {validation && <p id="feedback-validation" className="feedback-error" role="alert">{validation}</p>}
      <p className="feedback-note">Khi gửi, nội dung sẽ được xử lý bởi dịch vụ AI và lưu trong lịch sử của bạn.</p>
      {failure && (
        <div className="feedback-state">
          <p className="feedback-error" role="alert">{describeSubmissionError(failure.error)}</p>
          {failure.error?.requestId && <p className="learning-state__reference">Mã hỗ trợ: {failure.error.requestId}</p>}
        </div>
      )}
      {busy && <p role="status">Đang chờ phản hồi AI…</p>}
      <div className="feedback-actions">
        <button type="submit" className="learning-action learning-action--primary" disabled={disableSend}>
          {busy ? 'Đang gửi…' : repeating ? 'Thử lại bằng cùng mã gửi' : failure ? 'Gửi yêu cầu mới' : 'Nhận phản hồi'}
        </button>
        {repeating && <Link className="learning-action" to={protectedPaths.aiFeedbackHistory}>Kiểm tra lịch sử</Link>}
      </div>
    </form>
  )
}

export default function WritingFeedbackPage() {
  const auth = useAuth()
  return (
    <section className="learning-page feedback-page" aria-labelledby="writing-title">
      <PageBanner id="writing-title" title="AI Writing Feedback" icon={Sparkles}
        description="Gửi một câu hoặc đoạn văn tiếng Anh để nhận bản sửa và gợi ý luyện viết.">
        <Link className="tracker-button tracker-button--surface" to={protectedPaths.aiFeedbackHistory}>Lịch sử phản hồi</Link>
      </PageBanner>
      {auth.status === 'authenticated' && <WritingForm key={auth.user.id} userId={auth.user.id} />}
    </section>
  )
}
