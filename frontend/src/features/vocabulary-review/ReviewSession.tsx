import { useLayoutEffect, useRef, useState } from 'react'
import { Check, Layers, Pause } from 'lucide-react'
import { Link } from 'react-router'

import LoadingState from '../../shared/ui/LoadingState'
import ProgressDisplay from '../../shared/ui/ProgressDisplay'
import { protectedPaths } from '../auth/protected-routes'
import LearningLoadError from '../learning-data/LearningLoadError'
import { useLearningResource } from '../learning-data/useLearningResource'
import { fetchDueCards } from './api'
import type { Rating } from './api'
import { ratings } from './ratings'
import ReviewTurn from './ReviewTurn'

type Totals = Record<Rating, number>
const calendar = new Intl.DateTimeFormat('vi-VN', { dateStyle: 'long', timeZone: 'UTC' })

function ReviewCompletion({ counts, nextDate, close }: { counts: Totals; nextDate: string | null; close: () => void }) {
  const title = useRef<HTMLHeadingElement>(null)
  useLayoutEffect(() => { title.current?.focus() }, [])

  return (
    <div className="learning-panel review-finish tracker-enter">
      <span className="review-check" aria-hidden="true"><Check size={38} strokeWidth={3} /></span>
      <h2 ref={title} tabIndex={-1}>{nextDate ? 'Đã ôn hết thẻ!' : 'Không còn từ đến hạn'}</h2>
      {nextDate && (
        <>
          <p>Các thẻ vừa ôn sẽ đến hạn lại từ ngày <time dateTime={nextDate}>{calendar.format(new Date(nextDate))}</time>.</p>
          <dl className="review-ratings">
            {ratings.map(({ value, label }) => (
              <div key={value} data-rating={value}>
                <dt lang="en">{label}</dt><dd>{counts[value]}</dd>
              </div>
            ))}
          </dl>
        </>
      )}
      <div className="review-actions">
        <button className="learning-action learning-action--primary" type="button" onClick={close}>Về trang ôn tập</button>
        <Link className="learning-action" to={protectedPaths.vocabulary}>Xem từ vựng</Link>
      </div>
    </div>
  )
}

export default function ReviewSession({ userId, close }: { userId: string; close: () => void }) {
  const { state, retry } = useLearningResource(fetchDueCards)
  const [index, setIndex] = useState(0)
  const [saving, setSaving] = useState(false)
  const [counts, setCounts] = useState<Totals>({ again: 0, hard: 0, good: 0, easy: 0 })
  const [nextDate, setNextDate] = useState<string | null>(null)
  const done = Object.values(counts).reduce((sum, count) => sum + count, 0)
  const batch = state.status === 'ready' ? state.data : null
  const remaining = batch ? batch.count - index : 0
  const total = done + remaining

  function reload() {
    setIndex(0)
    retry()
  }

  function onSaved(rating: Rating, date: string) {
    setCounts((current) => ({ ...current, [rating]: current[rating] + 1 }))
    setNextDate((current) => current && current < date ? current : date)
    if (batch && index + 1 < batch.cards.length) setIndex(index + 1)
    else reload()
  }

  return (
    <div className="review-session">
      <header className="review-heading">
        <h1 id="review-title"><Layers aria-hidden="true" /> Ôn tập từ vựng</h1>
        {batch?.count !== 0 && (
          <button type="button" className="learning-action" onClick={close} disabled={saving}>
            <Pause size={16} aria-hidden="true" /> Tạm dừng
          </button>
        )}
      </header>
      {(state.status === 'loading' || state.status === 'refreshing') && <LoadingState>Đang tải thẻ đến hạn…</LoadingState>}
      {(state.status === 'error' || state.status === 'stale') && <LearningLoadError error={state.error} retry={reload} />}
      {batch && total > 0 && (
        <div aria-live="polite" aria-atomic="true">
          <ProgressDisplay id="review-progress" label={`Đã ôn ${done}/${total} thẻ · Còn ${remaining} từ`}
            value={remaining === 0 ? 100 : Math.min(99.9, Math.round(done / total * 1000) / 10)} />
        </div>
      )}
      {batch && (batch.count === 0 ? (
        <ReviewCompletion counts={counts} nextDate={nextDate} close={close} />
      ) : (
        <ReviewTurn key={batch.cards[index].id} userId={userId} card={batch.cards[index]} onSaved={onSaved}
          saving={saving} setSaving={setSaving} reload={reload} />
      ))}
    </div>
  )
}
