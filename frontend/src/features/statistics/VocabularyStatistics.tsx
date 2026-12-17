import { useCallback, useRef, useState } from 'react'
import { BookOpen, Brain, History } from 'lucide-react'
import { Link } from 'react-router'

import LoadingState from '../../shared/ui/LoadingState'
import { protectedPaths } from '../auth/protected-routes'
import LearningLoadError, { LearningRefreshStatus } from '../learning-data/LearningLoadError'
import { useLearningRevision } from '../learning-data/learningChanges'
import { useLearningResource } from '../learning-data/useLearningResource'
import { ratings } from '../vocabulary-review/ratings'
import { useReviewSummary } from '../vocabulary-review/useReviewSummary'
import { fetchReviewHistory, fetchVocabularyStatistics, historyPageSize } from './api'
import BarList from './BarList'
import { localReviewTime } from './format'
import ReviewCard from './ReviewCard'

const calendar = new Intl.DateTimeFormat('vi-VN', { timeZone: 'UTC', dateStyle: 'short' })
const labels = new Map(ratings.map(({ value, label }) => [value, label]))
const tones = ['orange', 'purple', 'blue', 'green']

function HistoryPage({ page, changePage, revision }: {
  page: number
  changePage: (value: number) => void
  revision: number
}) {
  const summary = useReviewSummary()
  const load = useCallback((signal: AbortSignal) => fetchReviewHistory(page, signal), [page])
  const { state, retry } = useLearningResource(load, revision)
  if (state.status === 'loading') return <LoadingState>Đang tải lịch sử ôn…</LoadingState>
  if (state.status === 'error') {
    if (state.error?.status === 404 && page > 1) {
      return <button type="button" className="learning-action" onClick={() => changePage(1)}>Quay lại trang đầu</button>
    }
    return <LearningLoadError error={state.error} retry={retry} />
  }
  const { entries, count, hasNext } = state.data
  const { time, zone } = localReviewTime('data' in summary.state ? summary.state.data.timezone : 'UTC')
  return (
    <>
      <LearningRefreshStatus state={state} retry={retry} />
      {entries.length ? (
        <>
          <p className="stats-note">Mới nhất trước · {zone}</p>
          <ul className="stats-history__entries">
            {entries.map((entry) => (
              <li key={entry.id}>
                <div>
                  <strong lang="en">{entry.word}</strong>
                  <time dateTime={entry.reviewed_at}>{time.format(new Date(entry.reviewed_at))}</time>
                </div>
                <div>
                  <span lang="en" className="stats-chip" data-rating={entry.rating}>{labels.get(entry.rating)}</span>
                  <span>Hẹn ôn <time dateTime={entry.next_review_on}>{calendar.format(new Date(entry.next_review_on))}</time></span>
                </div>
              </li>
            ))}
          </ul>
          {(page > 1 || hasNext) && (
            <nav aria-label="Phân trang lịch sử ôn" className="stats-pagination">
              <button type="button" className="learning-action" disabled={page === 1} onClick={() => changePage(page - 1)}>Trước</button>
              <span aria-live="polite">Trang {page}/{Math.ceil(count / historyPageSize)}</span>
              <button type="button" className="learning-action" disabled={!hasNext} onClick={() => changePage(page + 1)}>Sau</button>
            </nav>
          )}
        </>
      ) : <p className="stats-note">Lịch sử sẽ xuất hiện sau khi bạn chấm thẻ đầu tiên.</p>}
    </>
  )
}

function ReviewHistory({ revision }: { revision: number }) {
  const [page, setPage] = useState(1)
  const title = useRef<HTMLHeadingElement>(null)
  return (
    <section className="learning-panel stats-history">
      <h2 ref={title} tabIndex={-1}><History size={20} aria-hidden="true" /> Lịch sử ôn tập</h2>
      <HistoryPage key={page} page={page} revision={revision} changePage={(value) => {
        title.current?.focus()
        setPage(value)
      }} />
    </section>
  )
}

export default function VocabularyStatistics({ userId, revision }: { userId: string; revision: number }) {
  const changes = useLearningRevision('vocabularyStats')
  const load = useCallback((signal: AbortSignal) => fetchVocabularyStatistics(userId, signal), [userId])
  const { state, retry } = useLearningResource(load, revision + changes)
  return (
    <>
      <ReviewCard />
      {state.status === 'loading' && <LoadingState>Đang tải thống kê từ vựng…</LoadingState>}
      {state.status === 'error' && <LearningLoadError error={state.error} retry={retry} />}
      {'data' in state && (
        <>
          <LearningRefreshStatus state={state} retry={retry} />
          <div className="stats-pair">
            <section className="learning-panel stats-mastery">
              <div className="stats-heading">
                <h2><BookOpen size={20} aria-hidden="true" /> Sổ từ vựng</h2>
                <Link to={protectedPaths.vocabulary}>{state.data.totalWords} từ</Link>
              </div>
              {state.data.totalWords ? (
                <BarList total={state.data.totalWords} rows={[...state.data.levels].map(([level, label], index) => ({
                  label, value: state.data.mastery[level], caption: `${state.data.mastery[level]} từ`, tone: tones[index],
                }))} />
              ) : <p className="stats-note">Bạn chưa thêm từ vựng nào.</p>}
            </section>
            <section className="learning-panel stats-ratings">
              <div className="stats-heading">
                <h2><Brain size={20} aria-hidden="true" /> Tự đánh giá</h2>
                <span>{state.data.totalReviews} lượt ôn</span>
              </div>
              {state.data.totalReviews ? (
                <BarList total={state.data.totalReviews} rows={ratings.map(({ value, label, hint }, index) => ({
                  label: `${label} · ${hint}`, value: state.data.ratings[value], caption: `${state.data.ratings[value]} lượt`, tone: tones[index],
                }))} />
              ) : <p className="stats-note">Bạn chưa đánh giá thẻ nào.</p>}
            </section>
          </div>
        </>
      )}
      <ReviewHistory revision={revision + changes} />
    </>
  )
}
