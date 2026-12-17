import { useCallback } from 'react'
import type { Key, ReactNode } from 'react'
import { ClipboardList, History } from 'lucide-react'
import { generatePath, Link, Navigate, useLocation } from 'react-router'

import LoadingState from '../../shared/ui/LoadingState'
import PageBanner from '../../shared/ui/PageBanner'
import { protectedPaths } from '../auth/protected-routes'
import { useAuth } from '../auth/useAuth'
import LearningLoadError, { LearningRefreshStatus } from '../learning-data/LearningLoadError'
import { pageAddress, parsePage } from '../learning-data/pagination'
import { useLearningRevision } from '../learning-data/learningChanges'
import { useLearningResource } from '../learning-data/useLearningResource'
import { difficultyLabels, fetchQuizHistory, fetchQuizzes } from './api'
import type { QuizPage } from './api'
import QuizCompletionTime from './QuizCompletionTime'
import '../learning-data/learning-data.css'
import './quiz.css'

interface ListProps<T> {
  revision?: number
  loadPage: (page: number, signal: AbortSignal) => Promise<QuizPage<T>>
  loading: string
  empty: ReactNode
  describe: (item: T) => ReactNode
}

function QuizListContent<T extends { id: Key }>({ page, loadPage, loading, empty, describe, revision }: ListProps<T> & { page: number }) {
  const location = useLocation()
  const load = useCallback((signal: AbortSignal) => loadPage(page, signal), [loadPage, page])
  const { state, retry } = useLearningResource(load, revision)

  if (state.status === 'loading') return <LoadingState>{loading}</LoadingState>
  if (state.status === 'error') {
    if (page > 1 && state.error?.status === 404) return <Navigate to={pageAddress(location, 1)} replace />
    return <LearningLoadError error={state.error} retry={retry} />
  }

  const { results, hasNext, hasPrevious } = state.data
  return (
    <>
      <LearningRefreshStatus state={state} retry={retry} />
      {results.length === 0 ? (
        <div className="learning-panel quiz-empty" role="status">{empty}</div>
      ) : (
        <ul className="quiz-card-list">
          {results.map((item) => (
            <li key={item.id} className="learning-panel quiz-card tracker-enter">{describe(item)}</li>
          ))}
        </ul>
      )}
      {(hasNext || hasPrevious) && (
        <nav className="quiz-pagination" aria-label="Phân trang Quiz">
          {hasPrevious && <Link className="learning-action" to={pageAddress(location, page - 1)}>Trang trước</Link>}
          <span>Trang {page}</span>
          {hasNext && <Link className="learning-action" to={pageAddress(location, page + 1)}>Trang sau</Link>}
        </nav>
      )}
    </>
  )
}

function QuizListResource<T extends { id: Key }>(props: ListProps<T>) {
  const auth = useAuth()
  const location = useLocation()
  const page = parsePage(location.search)
  if (page === null) return <Navigate to={pageAddress(location, 1)} replace />
  if (auth.status !== 'authenticated') return null
  return <QuizListContent key={`${auth.user.id}:${page}`} page={page} {...props} />
}

export function QuizListPage() {
  return (
    <section className="learning-page quiz-page" aria-labelledby="quiz-list-title">
      <PageBanner id="quiz-list-title" title="Quiz" icon={ClipboardList}
        description="Chọn một bài trắc nghiệm để luyện tiếng Anh và xem giải thích sau khi nộp.">
        <Link className="tracker-button tracker-button--surface" to={protectedPaths.quizHistory}>Lịch sử làm bài</Link>
      </PageBanner>
      <QuizListResource loadPage={fetchQuizzes} loading="Đang tải danh sách đề…"
        empty={<p>Hiện chưa có đề Quiz nào.</p>}
        describe={(quiz) => (
          <>
            <div className="quiz-card__meta">
              <span className="quiz-badge">{difficultyLabels[quiz.difficulty]}</span>
              <span>{quiz.question_count} câu hỏi</span>
            </div>
            <h2 lang="en">{quiz.title}</h2>
            {quiz.description && <p lang="en">{quiz.description}</p>}
            <Link className="learning-action learning-action--primary quiz-card__link"
              to={generatePath(protectedPaths.quizDetail, { quizId: quiz.id })}
              aria-label={`Mở đề: ${quiz.title}`}>Mở đề</Link>
          </>
        )}
      />
    </section>
  )
}

export function QuizHistoryPage() {
  const revision = useLearningRevision('quizHistory')
  return (
    <section className="learning-page quiz-page" aria-labelledby="quiz-history-title">
      <PageBanner id="quiz-history-title" title="Lịch sử làm bài" icon={History}
        description="Xem điểm và đáp án của các bài bạn đã nộp.">
        <Link className="tracker-button tracker-button--surface" to={protectedPaths.quiz}>Danh sách đề</Link>
      </PageBanner>
      <QuizListResource loadPage={fetchQuizHistory} revision={revision} loading="Đang tải lịch sử Quiz…"
        empty={<p>Bạn chưa nộp bài Quiz nào.</p>}
        describe={(attempt) => (
          <>
            <div className="quiz-card__meta">
              <strong className="quiz-badge">{attempt.score}%</strong>
              <QuizCompletionTime value={attempt.completed_at} />
            </div>
            <h2 lang="en">{attempt.quiz_title}</h2>
            <p>{attempt.correct_answers}/{attempt.total_questions} câu đúng</p>
            <Link className="learning-action quiz-card__link"
              to={generatePath(protectedPaths.quizResult, { attemptId: attempt.id })}
              aria-label={`Xem kết quả: ${attempt.quiz_title}, ${attempt.score}%`}>Xem kết quả</Link>
          </>
        )}
      />
    </section>
  )
}
