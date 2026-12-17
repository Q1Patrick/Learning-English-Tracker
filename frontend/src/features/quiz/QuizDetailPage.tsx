import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { ClipboardList } from 'lucide-react'
import { generatePath, Link, useNavigate, useParams } from 'react-router'

import { isApiError } from '../../shared/api/errors'
import type { ApiError } from '../../shared/api/errors'
import LoadingState from '../../shared/ui/LoadingState'
import PageBanner from '../../shared/ui/PageBanner'
import ProgressDisplay from '../../shared/ui/ProgressDisplay'
import { protectedPaths } from '../auth/protected-routes'
import { getAuthSnapshot } from '../auth/session'
import { useAuth } from '../auth/useAuth'
import LearningLoadError, { LearningRefreshStatus } from '../learning-data/LearningLoadError'
import { useLearningResource } from '../learning-data/useLearningResource'
import { difficultyLabels, fetchQuiz, isQuizId, submitQuiz } from './api'
import type { Quiz, QuizSubmission } from './api'
import '../learning-data/learning-data.css'
import './quiz.css'

type SubmitState = { status: 'idle' | 'sending' }
  | { status: 'retry'; submission: QuizSubmission; error: ApiError | null }
  | { status: 'rejected'; error: ApiError }

function canRetrySubmission(error: ApiError | null) {
  return error?.kind !== 'http' || error.status === 401 || error.code === 'csrf_failed'
    || error.status === 429 || (error.status ?? 0) >= 500
}

function submitMessage(error: ApiError | null) {
  if (error?.status === 401 || error?.code === 'csrf_failed') {
    return 'Hãy kiểm tra lại phiên đăng nhập trước khi thử nộp lại.'
  }
  if (error?.status === 403) return 'Bạn không có quyền nộp bài này.'
  if (error?.status === 429) return 'Bạn đã gửi quá nhiều yêu cầu. Hãy đợi rồi thử nộp lại.'
  if (error?.status === 404 || error?.code === 'quiz_unavailable' || error?.code === 'unsupported_question_type') {
    return 'Đề này hiện không thể chấm. Hãy tải lại đề hoặc chọn đề khác.'
  }
  if (error?.code === 'idempotency_conflict') {
    return 'Máy chủ đã ghi nhận yêu cầu khác với mã nộp này. Hãy kiểm tra lịch sử làm bài.'
  }
  if (error?.status === 400) return 'Máy chủ không chấp nhận bộ câu trả lời. Hãy tải lại nội dung đề.'
  return 'Chưa xác nhận được bài đã lưu. Thử nộp lại sẽ dùng cùng mã nộp và bộ câu trả lời.'
}

function QuizTaking({ quiz, userId, reloadQuiz }: { quiz: Quiz; userId: string; reloadQuiz: () => void }) {
  const { retrySession } = useAuth()
  const navigate = useNavigate()
  const [index, setIndex] = useState(0)
  const [answers, setAnswers] = useState<Record<string, string>>({})
  const [missingAnswer, setMissingAnswer] = useState(false)
  const [submissionState, setSubmissionState] = useState<SubmitState>({ status: 'idle' })
  const dialog = useRef<HTMLDialogElement>(null)
  const cancelButton = useRef<HTMLButtonElement>(null)
  const submitButton = useRef<HTMLButtonElement>(null)
  const questionHeading = useRef<HTMLLegendElement>(null)
  const focusQuestion = useRef(false)
  const quizFeedback = useRef<HTMLDivElement>(null)
  const submissionInFlight = useRef<AbortController | null>(null)
  const question = quiz.questions[index]
  const total = quiz.questions.length
  const answered = Object.keys(answers).length
  const locked = submissionState.status !== 'idle'

  useLayoutEffect(() => () => submissionInFlight.current?.abort(), [])

  useLayoutEffect(() => {
    if (focusQuestion.current) {
      focusQuestion.current = false
      questionHeading.current?.focus()
    }
  }, [index])

  useEffect(() => {
    if (locked) quizFeedback.current?.focus()
  }, [submissionState, locked])

  function moveToQuestion(nextIndex: number) {
    if (nextIndex === index) {
      questionHeading.current?.focus()
      return
    }
    focusQuestion.current = true
    setIndex(nextIndex)
  }

  function openConfirmation() {
    const firstMissing = quiz.questions.findIndex(({ id }) => !answers[id])
    if (firstMissing !== -1) {
      setMissingAnswer(true)
      moveToQuestion(firstMissing)
      return
    }
    dialog.current?.showModal()
    cancelButton.current?.focus()
  }

  async function send(submission: QuizSubmission) {
    if (submissionInFlight.current) return
    const controller = new AbortController()
    submissionInFlight.current = controller
    dialog.current?.close()
    setSubmissionState({ status: 'sending' })

    try {
      const id = await submitQuiz(userId, quiz.id, submission, controller.signal)
      const auth = getAuthSnapshot()
      if (!controller.signal.aborted && auth.status === 'authenticated' && auth.user.id === userId) {
        void navigate(generatePath(protectedPaths.quizResult, { attemptId: id }), { replace: true })
      }
    } catch (failure) {
      if (controller.signal.aborted) return
      const error = isApiError(failure) ? failure : null
      if (error && !canRetrySubmission(error)) setSubmissionState({ status: 'rejected', error })
      else setSubmissionState({ status: 'retry', submission, error })
      if (error?.status === 401 || error?.code === 'csrf_failed') void retrySession({ background: true })
    } finally {
      submissionInFlight.current = null
    }
  }

  function confirmSubmission() {
    if (submissionInFlight.current || !dialog.current?.open) return
    void send({
      key: crypto.randomUUID(),
      answers: quiz.questions.map(({ id }) => ({ question_id: id, choice_id: answers[id] })),
    })
  }

  return (
    <>
      <section className="learning-panel quiz-taking" aria-label="Làm bài Quiz" aria-busy={submissionState.status === 'sending'}>
        <div className="quiz-taking__top">
          <ProgressDisplay id="quiz-progress" label={`Đã trả lời ${answered}/${total} câu`}
            value={Math.round(answered / total * 1000) / 10} />
          <label className="quiz-jump">
            Chuyển tới câu
            <select value={index} onChange={(event) => { setIndex(Number(event.target.value)); setMissingAnswer(false) }}>
              {quiz.questions.map(({ id }, position) => (
                <option key={id} value={position}>Câu {position + 1} · {answers[id] ? 'Đã trả lời' : 'Chưa trả lời'}</option>
              ))}
            </select>
          </label>
        </div>

        <fieldset className="quiz-question" disabled={locked}>
          <legend ref={questionHeading} tabIndex={-1}>
            <span className="quiz-question__position">Câu {index + 1} / {total}</span>
            <span className="quiz-question__text" lang="en">{question.text}</span>
          </legend>
          <div key={question.id} className="quiz-options tracker-enter">
            {question.choices.map((choice) => (
              <label key={choice.id} className="quiz-choice" data-selected={answers[question.id] === choice.id}>
                <input type="radio" name={`question-${question.id}`} checked={answers[question.id] === choice.id}
                  onChange={() => {
                    setAnswers((current) => ({ ...current, [question.id]: choice.id }))
                    setMissingAnswer(false)
                  }} />
                <span lang="en">{choice.text}</span>
              </label>
            ))}
          </div>
        </fieldset>

        {missingAnswer && <p className="quiz-error" role="alert">Hãy trả lời các câu còn thiếu trước khi nộp bài.</p>}
        <div className="quiz-actions">
          <button className="learning-action" type="button" disabled={index === 0}
            onClick={() => { setMissingAnswer(false); moveToQuestion(index - 1) }}>Câu trước</button>
          <button className="learning-action" type="button" disabled={index === total - 1}
            onClick={() => { setMissingAnswer(false); moveToQuestion(index + 1) }}>Câu sau</button>
          <button ref={submitButton} className="learning-action learning-action--primary" type="button" disabled={locked}
            onClick={openConfirmation}>Nộp bài</button>
        </div>
      </section>

      {locked && (
        <div ref={quizFeedback} tabIndex={-1} className="learning-panel quiz-submit-status">
          {submissionState.status === 'sending' && <p role="status">Đang nộp bài và chờ điểm…</p>}
          {(submissionState.status === 'retry' || submissionState.status === 'rejected') && (
            <>
              <p className="quiz-error" role="alert">{submitMessage(submissionState.error)}</p>
              {submissionState.error?.requestId && <p className="learning-state__reference">Mã hỗ trợ: {submissionState.error.requestId}</p>}
              <div className="quiz-actions">
                {submissionState.status === 'retry' ? (
                  <button className="learning-action learning-action--primary" type="button"
                    onClick={() => { void send(submissionState.submission) }}>Thử nộp lại</button>
                ) : (
                  <button className="learning-action" type="button" onClick={reloadQuiz}>Tải lại đề</button>
                )}
                <Link className="learning-action" to={protectedPaths.quizHistory}>Kiểm tra lịch sử</Link>
              </div>
            </>
          )}
        </div>
      )}

      <dialog ref={dialog} className="quiz-confirm" aria-labelledby="quiz-confirm-title" aria-describedby="quiz-confirm-description"
        onClose={() => { if (!submissionInFlight.current) submitButton.current?.focus() }}>
        <h2 id="quiz-confirm-title">Nộp bài Quiz?</h2>
        <p id="quiz-confirm-description">Bạn đã trả lời {total}/{total} câu. Sau khi nộp, bạn có thể xem điểm và giải thích.</p>
        <div className="quiz-actions">
          <button ref={cancelButton} className="learning-action" type="button" onClick={() => dialog.current?.close()}>
            Tiếp tục làm bài
          </button>
          <button className="learning-action learning-action--primary" type="button" onClick={confirmSubmission}>
            Xác nhận nộp bài
          </button>
        </div>
      </dialog>
    </>
  )
}

function QuizDetail({ quizId, userId, reloadQuiz }: { quizId: string; userId: string; reloadQuiz: () => void }) {
  const load = useCallback((signal: AbortSignal) => fetchQuiz(quizId, signal), [quizId])
  const { state, retry } = useLearningResource(load)

  if (state.status === 'loading') return <LoadingState>Đang tải đề Quiz…</LoadingState>
  if (state.status === 'error') {
    if (state.error?.status === 404) return <p className="learning-panel" role="status">Đề Quiz không còn khả dụng.</p>
    return <LearningLoadError error={state.error} retry={retry} />
  }

  const quiz = state.data
  const unsupported = quiz.questions.length === 0 || quiz.questions.length > 1000
    || quiz.questions.some((question) => question.question_type !== 'multiple_choice' || question.choices.length < 2)
  return (
    <>
      <LearningRefreshStatus state={state} retry={retry} />
      <header className="learning-panel quiz-detail-title">
        <span className="quiz-badge">{difficultyLabels[quiz.difficulty]}</span>
        <h2 lang="en">{quiz.title}</h2>
        {quiz.description && <p lang="en">{quiz.description}</p>}
      </header>
      {unsupported ? (
        <p className="learning-panel" role="status">Đề này hiện chưa thể làm. Hãy chọn đề khác trong danh sách.</p>
      ) : <QuizTaking quiz={quiz} userId={userId} reloadQuiz={reloadQuiz} />}
    </>
  )
}

export default function QuizDetailPage() {
  const auth = useAuth()
  const { quizId } = useParams()
  const [revision, setRevision] = useState(0)
  return (
    <section className="learning-page quiz-page" aria-labelledby="quiz-detail-title">
      <PageBanner id="quiz-detail-title" title="Làm bài Quiz" icon={ClipboardList}
        description="Chọn một đáp án cho mỗi câu. Bạn có thể quay lại để đổi lựa chọn trước khi nộp.">
        <Link className="tracker-button tracker-button--surface" to={protectedPaths.quiz}>Danh sách đề</Link>
      </PageBanner>
      {isQuizId(quizId) ? (
        auth.status === 'authenticated' && <QuizDetail key={`${auth.user.id}:${quizId}:${revision}`}
          quizId={quizId} userId={auth.user.id} reloadQuiz={() => setRevision((current) => current + 1)} />
      ) : <p className="learning-panel" role="status">Không tìm thấy đề Quiz.</p>}
    </section>
  )
}
