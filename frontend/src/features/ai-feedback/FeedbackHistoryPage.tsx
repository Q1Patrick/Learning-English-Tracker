import { useCallback } from 'react'
import { History } from 'lucide-react'
import { generatePath, Link, Navigate, useLocation } from 'react-router'

import LoadingState from '../../shared/ui/LoadingState'
import PageBanner from '../../shared/ui/PageBanner'
import { protectedPaths } from '../auth/protected-routes'
import { useAuth } from '../auth/useAuth'
import LearningLoadError, { LearningRefreshStatus } from '../learning-data/LearningLoadError'
import { pageAddress, parsePage } from '../learning-data/pagination'
import { useLearningRevision } from '../learning-data/learningChanges'
import { useLearningResource } from '../learning-data/useLearningResource'
import { fetchFeedbackHistory } from './api'
import { feedbackStatusLabels } from './feedback-messages'
import '../learning-data/learning-data.css'
import './ai-feedback.css'

const date = new Intl.DateTimeFormat('vi-VN', { dateStyle: 'medium', timeStyle: 'short' })

function FeedbackHistory({ page }: { page: number }) {
  const location = useLocation()
  const load = useCallback((signal: AbortSignal) => fetchFeedbackHistory(page, signal), [page])
  const revision = useLearningRevision('feedbackHistory')
  const { state, retry } = useLearningResource(load, revision)

  if (state.status === 'loading') return <LoadingState>Đang tải lịch sử phản hồi…</LoadingState>
  if (state.status === 'error') {
    if (page > 1 && state.error?.status === 404) return <Navigate replace to={pageAddress(location, 1)} />
    return <LearningLoadError error={state.error} retry={retry} />
  }

  const { items, hasNext, hasPrevious } = state.data
  return (
    <>
      <LearningRefreshStatus state={state} retry={retry} />
      {items.length === 0 ? (
        <p className="learning-panel" role="status">Bạn chưa gửi bài viết nào.</p>
      ) : (
        <ul className="feedback-history">
          {items.map((item) => (
            <li key={item.id} className="learning-panel feedback-history__item">
              <div className="feedback-history__meta">
                <span className="feedback-badge" data-status={item.status}>{feedbackStatusLabels[item.status]}</span>
                <time dateTime={item.created_at}>{date.format(new Date(item.created_at))}</time>
              </div>
              <p className="feedback-history__excerpt" lang="en">{item.original_text}</p>
              <Link className="learning-action" to={generatePath(protectedPaths.aiFeedbackDetail, { feedbackId: item.id })}>
                Xem chi tiết
              </Link>
            </li>
          ))}
        </ul>
      )}
      {(hasNext || hasPrevious) && (
        <nav className="feedback-pagination" aria-label="Phân trang lịch sử phản hồi">
          {hasPrevious && <Link className="learning-action" to={pageAddress(location, page - 1)}>Trang trước</Link>}
          <span>Trang {page}</span>
          {hasNext && <Link className="learning-action" to={pageAddress(location, page + 1)}>Trang sau</Link>}
        </nav>
      )}
    </>
  )
}

export default function FeedbackHistoryPage() {
  const auth = useAuth()
  const location = useLocation()
  const page = parsePage(location.search)
  if (page === null) return <Navigate replace to={pageAddress(location, 1)} />

  return (
    <section className="learning-page feedback-page" aria-labelledby="feedback-history-title">
      <PageBanner id="feedback-history-title" title="Lịch sử phản hồi AI" icon={History}
        description="Xem lại bài viết và phản hồi của bạn.">
        <Link className="tracker-button tracker-button--surface" to={protectedPaths.aiFeedback}>Viết bài mới</Link>
      </PageBanner>
      {auth.status === 'authenticated' && <FeedbackHistory key={`${auth.user.id}:${page}`} page={page} />}
    </section>
  )
}
