import { useCallback } from 'react'
import { Sparkles } from 'lucide-react'
import { Link, useParams } from 'react-router'

import LoadingState from '../../shared/ui/LoadingState'
import PageBanner from '../../shared/ui/PageBanner'
import { protectedPaths } from '../auth/protected-routes'
import { useAuth } from '../auth/useAuth'
import LearningLoadError, { LearningRefreshStatus } from '../learning-data/LearningLoadError'
import { useLearningResource } from '../learning-data/useLearningResource'
import { fetchFeedback, isFeedbackId } from './api'
import CorrectionResult from './CorrectionResult'
import { feedbackFailureMessage } from './feedback-messages'
import '../learning-data/learning-data.css'
import './ai-feedback.css'

function FeedbackDetail({ id }: { id: string }) {
  const load = useCallback((signal: AbortSignal) => fetchFeedback(id, signal), [id])
  const { state, retry } = useLearningResource(load)
  if (state.status === 'loading') return <LoadingState>Đang tải phản hồi AI…</LoadingState>
  if (state.status === 'error') {
    if (state.error?.status === 404) return <p className="learning-panel" role="status">Không tìm thấy phản hồi.</p>
    return <LearningLoadError error={state.error} retry={retry} />
  }

  const feedback = state.data
  return (
    <>
      <LearningRefreshStatus state={state} retry={retry} />
      {feedback.status === 'completed' ? <CorrectionResult feedback={feedback} /> : (
        <section className="learning-panel feedback-state" aria-labelledby="feedback-status-title">
          <h2 id="feedback-status-title">{feedback.status === 'pending' ? 'Đang xử lý' : 'Xử lý thất bại'}</h2>
          <p className="feedback-text" lang="en">{feedback.original_text}</p>
          {feedback.status === 'pending' ? (
            <>
              <p role="status">Yêu cầu đã được lưu và đang chờ kết quả.</p>
              <button className="learning-action" type="button" disabled={state.status === 'refreshing'} onClick={retry}>
                Kiểm tra trạng thái
              </button>
            </>
          ) : <p className="feedback-error" role="status">{feedbackFailureMessage(feedback.error_code)}</p>}
        </section>
      )}
    </>
  )
}

export default function FeedbackDetailPage() {
  const auth = useAuth()
  const { feedbackId } = useParams()
  return (
    <section className="learning-page feedback-page" aria-labelledby="feedback-detail-title">
      <PageBanner id="feedback-detail-title" title="Chi tiết phản hồi AI" icon={Sparkles}
        description="Đối chiếu bài viết của bạn với bản sửa và các gợi ý luyện viết.">
        <Link className="tracker-button tracker-button--surface" to={protectedPaths.aiFeedbackHistory}>Lịch sử phản hồi</Link>
      </PageBanner>
      {isFeedbackId(feedbackId) ? (
        auth.status === 'authenticated' && <FeedbackDetail key={`${auth.user.id}:${feedbackId}`} id={feedbackId} />
      ) : <p className="learning-panel" role="status">Không tìm thấy phản hồi.</p>}
    </section>
  )
}
