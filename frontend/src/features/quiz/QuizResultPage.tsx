import { useCallback } from 'react'
import { CheckCircle2, ClipboardCheck, XCircle } from 'lucide-react'
import { Link, useParams } from 'react-router'

import LoadingState from '../../shared/ui/LoadingState'
import PageBanner from '../../shared/ui/PageBanner'
import { protectedPaths } from '../auth/protected-routes'
import { useAuth } from '../auth/useAuth'
import LearningLoadError, { LearningRefreshStatus } from '../learning-data/LearningLoadError'
import { useLearningResource } from '../learning-data/useLearningResource'
import { fetchQuizResult, isQuizId } from './api'
import QuizCompletionTime from './QuizCompletionTime'
import '../learning-data/learning-data.css'
import './quiz.css'

function QuizResult({ attemptId }: { attemptId: string }) {
  const load = useCallback((signal: AbortSignal) => fetchQuizResult(attemptId, signal), [attemptId])
  const { state, retry } = useLearningResource(load)
  if (state.status === 'loading') return <LoadingState>Đang tải kết quả Quiz…</LoadingState>
  if (state.status === 'error') {
    if (state.error?.status === 404) return <p className="learning-panel" role="status">Không tìm thấy kết quả Quiz.</p>
    return <LearningLoadError error={state.error} retry={retry} />
  }

  const result = state.data
  return (
    <>
      <LearningRefreshStatus state={state} retry={retry} />
      <section className="learning-panel quiz-result tracker-enter" aria-labelledby="quiz-result-name">
        <div className="quiz-result__heading">
          <CheckCircle2 size={26} aria-hidden="true" />
          <div>
            <h2 id="quiz-result-name" lang="en">{result.quiz_title}</h2>
            <QuizCompletionTime value={result.completed_at} />
          </div>
        </div>
        <dl className="quiz-metrics">
          <div><dt>Điểm</dt><dd>{result.score}%</dd></div>
          <div><dt>Câu đúng</dt><dd>{result.correct_answers}/{result.total_questions}</dd></div>
          <div><dt>Câu sai</dt><dd>{result.total_questions - result.correct_answers}</dd></div>
        </dl>
      </section>
      <section className="learning-panel quiz-review" aria-labelledby="quiz-review-title">
        <h2 id="quiz-review-title">Đáp án và giải thích</h2>
        {result.answers.length === 0 ? (
          <p>Lượt làm này lưu điểm và số câu. Chi tiết từng đáp án chưa có.</p>
        ) : (
          <ol className="quiz-review__list">
            {result.answers.map((answer, index) => {
              const Icon = answer.is_correct ? CheckCircle2 : XCircle
              return (
                <li key={answer.question_id}>
                  <h3>Câu {index + 1}. <span lang="en">{answer.question_text}</span></h3>
                  <span className="quiz-badge quiz-review__badge" data-correct={answer.is_correct}>
                    <Icon size={16} aria-hidden="true" />{answer.is_correct ? 'Đúng' : 'Sai'}
                  </span>
                  <dl>
                    <div><dt>Bạn chọn</dt><dd lang="en">{answer.choice_text}</dd></div>
                    <div><dt>Đáp án đúng</dt><dd lang="en">{answer.correct_choice_text}</dd></div>
                    {answer.explanation && <div><dt>Giải thích</dt><dd lang="en">{answer.explanation}</dd></div>}
                  </dl>
                </li>
              )
            })}
          </ol>
        )}
      </section>
    </>
  )
}

export default function QuizResultPage() {
  const auth = useAuth()
  const { attemptId } = useParams()
  return (
    <section className="learning-page quiz-page" aria-labelledby="quiz-result-title">
      <PageBanner id="quiz-result-title" title="Kết quả Quiz" icon={ClipboardCheck}
        description="Xem điểm và đối chiếu lựa chọn của bạn với đáp án.">
        <Link className="tracker-button tracker-button--surface" to={protectedPaths.quizHistory}>Lịch sử làm bài</Link>
      </PageBanner>
      {isQuizId(attemptId) ? (
        auth.status === 'authenticated' && <QuizResult key={`${auth.user.id}:${attemptId}`} attemptId={attemptId} />
      ) : <p className="learning-panel" role="status">Không tìm thấy kết quả Quiz.</p>}
    </section>
  )
}
