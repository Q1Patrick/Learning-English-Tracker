import { useLayoutEffect, useRef, useState } from 'react'
import type { KeyboardEvent } from 'react'

import { isApiError } from '../../shared/api/errors'
import type { ApiError } from '../../shared/api/errors'
import { getAuthSnapshot } from '../auth/session'
import { useAuth } from '../auth/useAuth'
import { submitReview } from './api'
import type { Rating, ReviewCard, ReviewSubmission } from './api'
import Flashcard from './Flashcard'
import { ratings } from './ratings'

interface ReviewTurnProps {
  userId: string
  card: ReviewCard
  saving: boolean
  setSaving: (saving: boolean) => void
  onSaved: (rating: Rating, nextDate: string) => void
  reload: () => void
}

function RatingControls({ onRate }: { onRate: (rating: Rating) => void }) {
  return (
    <fieldset className="review-choices">
      <legend>Bạn nhớ từ này đến mức nào?</legend>
      <div className="review-ratings">
        {ratings.map(({ value, label, hint, icon: Icon }, index) => (
          <button type="button" key={value} data-rating={value} aria-keyshortcuts={String(index + 1)}
            onClick={() => onRate(value)}>
            <strong><Icon size={18} aria-hidden="true" /><span lang="en">{label}</span></strong>
            <span>{hint}</span>
            <kbd aria-hidden="true">{index + 1}</kbd>
          </button>
        ))}
      </div>
    </fieldset>
  )
}

function saveMessage(error: ApiError | null) {
  if (error?.status === 401 || error?.code === 'csrf_failed') return 'Hãy kiểm tra lại phiên đăng nhập rồi thử lưu lại.'
  if (error?.status === 404) return 'Từ này đã bị xóa hoặc không còn trong sổ từ của bạn.'
  if (error?.code === 'review_not_due') return 'Từ này chưa đến hạn theo múi giờ hiện tại.'
  if (error?.code === 'review_schedule_missing') return 'Từ này đang thiếu lịch ôn.'
  if (error?.status === 409) return 'Lịch ôn đã thay đổi. Tải lại để tiếp tục với các từ còn đến hạn.'
  if (error?.status === 400 || error?.status === 403) return 'Máy chủ đã từ chối lượt ôn. Hãy tải lại danh sách.'
  return 'Chưa xác nhận được kết quả. Hãy thử lưu lại với cùng mức đánh giá.'
}

export default function ReviewTurn({ userId, card, onSaved, saving, setSaving, reload }: ReviewTurnProps) {
  const { retrySession } = useAuth()
  const [revealed, setRevealed] = useState(false)
  const [failure, setFailure] = useState<{ error: ApiError | null; submission: ReviewSubmission } | null>(null)
  const pending = useRef<AbortController | null>(null)
  const recovery = useRef<HTMLButtonElement>(null)
  const turn = useRef<HTMLDivElement>(null)

  useLayoutEffect(() => () => pending.current?.abort(), [])
  useLayoutEffect(() => {
    if (failure) recovery.current?.focus()
  }, [failure])
  useLayoutEffect(() => {
    if (!revealed || !turn.current) return
    const fits = turn.current.offsetHeight + 32 <= window.innerHeight
    turn.current.scrollIntoView({ block: fits ? 'nearest' : 'start' })
  }, [revealed])

  async function send(submission: ReviewSubmission) {
    if (pending.current) return
    const controller = new AbortController()
    pending.current = controller
    setSaving(true)
    setFailure(null)
    try {
      const nextDate = await submitReview(userId, card, submission, controller.signal)
      const session = getAuthSnapshot()
      if (!controller.signal.aborted && session.status === 'authenticated' && session.user.id === userId) {
        onSaved(submission.rating, nextDate)
      }
    } catch (cause) {
      if (controller.signal.aborted) return
      const error = isApiError(cause) ? cause : null
      setFailure({ submission, error })
      if (error?.status === 401 || error?.code === 'csrf_failed') void retrySession({ background: true })
    } finally {
      pending.current = null
      if (!controller.signal.aborted) setSaving(false)
    }
  }

  function rate(rating: Rating) {
    if (revealed && !saving && !failure) void send({ rating, key: crypto.randomUUID() })
  }

  function onKeyDown(event: KeyboardEvent) {
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey || event.nativeEvent.isComposing) return
    if (event.repeat && (event.key === ' ' || event.key === 'Enter')) event.preventDefault()
    if (event.repeat || !revealed || !/^[1-4]$/.test(event.key)) return
    event.preventDefault()
    rate(ratings[Number(event.key) - 1].value)
  }

  const needsReload = failure?.error?.code !== 'csrf_failed'
    && [400, 403, 404, 409].includes(failure?.error?.status ?? 0)

  return (
    <div ref={turn} className="review-turn" onKeyDown={onKeyDown} aria-busy={saving}>
      <Flashcard card={card} revealed={revealed} locked={saving || Boolean(failure)}
        onFlip={() => setRevealed((value) => !value)} />
      {!saving && !failure && (revealed ? <RatingControls onRate={rate} /> : (
        <p className="review-prompt">
          Hãy nhớ lại nghĩa trước khi lật thẻ.
          <span className="review-key-tip">Nhấn <kbd>Space</kbd> để lật</span>
        </p>
      ))}
      {saving && <p className="review-prompt" role="status">Đang lưu đánh giá…</p>}
      {failure && (
        <div className="learning-panel learning-state review-failure">
          <p role="alert">{saveMessage(failure.error)}</p>
          {failure.error?.requestId && <p className="learning-state__reference">Mã hỗ trợ: {failure.error.requestId}</p>}
          <button type="button" className="learning-action learning-action--primary" ref={recovery}
            onClick={needsReload ? reload : () => { void send(failure.submission) }}>
            {needsReload ? 'Tải lại danh sách' : 'Thử lưu lại'}
          </button>
        </div>
      )}
    </div>
  )
}
