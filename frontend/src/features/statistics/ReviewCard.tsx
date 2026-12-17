import { ArrowRight, Layers } from 'lucide-react'
import { Link } from 'react-router'

import LoadingState from '../../shared/ui/LoadingState'
import { protectedPaths } from '../auth/protected-routes'
import LearningLoadError, { LearningRefreshStatus } from '../learning-data/LearningLoadError'
import { useReviewSummary } from '../vocabulary-review/useReviewSummary'
import './statistics.css'

export default function ReviewCard() {
  const { state, retry } = useReviewSummary()
  if (state.status === 'loading') return <LoadingState>Đang tải số từ cần ôn…</LoadingState>
  if (state.status === 'error') return <LearningLoadError error={state.error} retry={retry} />
  const summary = state.data
  return (
    <section className="learning-panel stats-review" aria-label="Ôn tập từ vựng">
      <LearningRefreshStatus state={state} retry={retry} />
      <div className="stats-heading">
        <h2><Layers size={20} aria-hidden="true" /> Ôn tập từ vựng</h2>
        <span className="stats-chip">{summary.reviewed_today} từ đã ôn hôm nay</span>
      </div>
      <p className="stats-review__total">{summary.due_total ? <><strong>{summary.due_total}</strong> từ cần ôn</> : 'Không còn từ đến hạn'}</p>
      <p className="stats-note">{summary.due_today} đến hạn hôm nay · {summary.overdue} quá hạn</p>
      <Link className="tracker-button" to={summary.due_total ? protectedPaths.review : protectedPaths.vocabulary}>
        {summary.due_total ? 'Ôn tập ngay' : 'Mở sổ từ vựng'} <ArrowRight size={17} aria-hidden="true" />
      </Link>
    </section>
  )
}
