import { useRef, useState } from 'react'
import { ChartNoAxesCombined, ClipboardList, Clock3, RefreshCw, Target } from 'lucide-react'
import { Link } from 'react-router'

import LoadingState from '../../shared/ui/LoadingState'
import PageBanner from '../../shared/ui/PageBanner'
import ProgressDisplay from '../../shared/ui/ProgressDisplay'
import { protectedPaths } from '../auth/protected-routes'
import { useAuth } from '../auth/useAuth'
import { fetchDashboard, type DashboardData } from '../dashboard/api'
import LearningLoadError, { LearningRefreshStatus } from '../learning-data/LearningLoadError'
import { useLearningRevision } from '../learning-data/learningChanges'
import { useLearningResource } from '../learning-data/useLearningResource'
import { activityTypes } from '../study-sessions/activity-types'
import { useReviewSummary } from '../vocabulary-review/useReviewSummary'
import BarList from './BarList'
import QuizMetrics from './QuizMetrics'
import QuizTrend from './QuizTrend'
import VocabularyStatistics from './VocabularyStatistics'
import '../learning-data/learning-data.css'
import './statistics.css'

const calendar = new Intl.DateTimeFormat('vi-VN', { dateStyle: 'medium', timeZone: 'UTC' })

function LearningStatistics({ data }: { data: DashboardData }) {
  return (
    <div className="stats-pair">
      <section className="learning-panel stats-today">
        <div className="stats-heading">
          <h2><Target size={21} aria-hidden="true" /> Học tập hôm nay</h2>
          <time dateTime={data.date}>{calendar.format(new Date(data.date))}</time>
        </div>
        <ProgressDisplay id="statistics-goal" label={`${data.studiedMinutes} / ${data.targetMinutes} phút · ${data.sessionCount} buổi`}
          value={data.progressPercent} />
        <p className="stats-note">Từ thứ Hai đến hôm nay <strong>{data.weekMinutes} phút</strong></p>
      </section>
      <section className="learning-panel">
        <div className="stats-heading">
          <h2><Clock3 size={20} aria-hidden="true" /> Kỹ năng hôm nay</h2>
          <Link to={protectedPaths.studySessions}>Ghi buổi học</Link>
        </div>
        {data.activityBreakdown.length ? (
          <BarList total={data.studiedMinutes} rows={data.activityBreakdown.map((row) => ({
            label: activityTypes[row.activity_type], value: row.minutes, caption: `${row.minutes} phút · ${row.sessions} buổi`,
          }))} />
        ) : <p className="stats-note">Bạn chưa ghi buổi học nào hôm nay.</p>}
      </section>
    </div>
  )
}

function LearningAndQuiz({ revision }: { revision: number }) {
  const updates = useLearningRevision('dashboard')
  const { state, retry } = useLearningResource(fetchDashboard, revision + updates)
  if (state.status === 'loading') return <LoadingState>Đang tải thống kê học tập…</LoadingState>
  if (state.status === 'error') return <LearningLoadError error={state.error} retry={retry} />
  const { quiz } = state.data
  return (
    <>
      <LearningRefreshStatus state={state} retry={retry} />
      <LearningStatistics data={state.data} />
      <section className="learning-panel stats-quiz">
        <div className="stats-heading">
          <h2><ClipboardList aria-hidden="true" size={21} /> Kết quả Quiz</h2>
          <Link to={quiz?.total_completed ? protectedPaths.quizHistory : protectedPaths.quiz}>
            {quiz?.total_completed ? 'Lịch sử làm bài' : 'Làm Quiz'}
          </Link>
        </div>
        {quiz ? (
          <>
            <p className="stats-note">Tất cả lượt làm, kể cả làm lại · {state.data.timezone}</p>
            <QuizMetrics quiz={quiz} />
            {quiz.total_completed > 0 && <QuizTrend days={quiz.progress_over_time} />}
          </>
        ) : (
          <div role="alert">Chưa tải được thống kê Quiz. <button type="button" className="learning-action" onClick={retry}>Thử lại</button></div>
        )}
      </section>
    </>
  )
}

export default function StatisticsPage() {
  const auth = useAuth()
  const heading = useRef<HTMLHeadingElement>(null)
  const [revision, setRevision] = useState(0)
  const { retry } = useReviewSummary()
  if (auth.status !== 'authenticated') return null

  function refresh() {
    heading.current?.focus()
    setRevision((value) => value + 1)
    retry()
  }

  return (
    <section className="learning-page stats-page" aria-labelledby="statistics-title">
      <PageBanner id="statistics-title" headingRef={heading} title="Thống kê" icon={ChartNoAxesCombined}
        description="Theo dõi thời gian học, kết quả Quiz và mức độ ghi nhớ từ vựng.">
        <button type="button" className="tracker-button tracker-button--surface" onClick={refresh}>
          <RefreshCw size={17} aria-hidden="true" /> Cập nhật
        </button>
      </PageBanner>
      <div className="stats-sections">
        <LearningAndQuiz revision={revision} />
        <VocabularyStatistics userId={auth.user.id} revision={revision} />
      </div>
    </section>
  )
}
