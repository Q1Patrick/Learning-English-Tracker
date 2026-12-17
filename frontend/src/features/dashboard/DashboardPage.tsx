import { useRef } from 'react'
import { CalendarDays, ChartNoAxesColumnIncreasing, ClipboardList, Clock3, Hourglass, Target } from 'lucide-react'
import { Link } from 'react-router'

import LoadingState from '../../shared/ui/LoadingState'
import PageBanner from '../../shared/ui/PageBanner'
import ProgressDisplay from '../../shared/ui/ProgressDisplay'
import { protectedPaths } from '../auth/protected-routes'
import { useAuth } from '../auth/useAuth'
import LearningLoadError, { LearningRefreshStatus } from '../learning-data/LearningLoadError'
import { useLearningRevision } from '../learning-data/learningChanges'
import { useLearningResource } from '../learning-data/useLearningResource'
import QuizMetrics from '../statistics/QuizMetrics'
import ReviewCard from '../statistics/ReviewCard'
import { activityTypes } from '../study-sessions/activity-types'
import { fetchDashboard } from './api'
import MetricValue from './MetricValue'
import '../learning-data/learning-data.css'
import './dashboard.css'

const number = new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 1 })
// API đã chọn ngày theo múi giờ hồ sơ. UTC giữ nguyên ngày lịch khi định dạng.
const calendar = new Intl.DateTimeFormat('vi-VN', { dateStyle: 'full', timeZone: 'UTC' })
const minutes = (value: number) => `${number.format(value)} phút`

function DashboardOverview({ focusTitle }: { focusTitle: () => void }) {
  const revision = useLearningRevision('dashboard')
  const { state, retry } = useLearningResource(fetchDashboard, revision)

  if (state.status === 'loading') return <LoadingState>Đang tải tiến độ học…</LoadingState>
  if (state.status === 'error') return <LearningLoadError error={state.error} retry={() => { focusTitle(); retry() }} />

  const data = state.data
  const dailyMetrics = [
    { label: 'Đã học', value: data.studiedMinutes, unit: ' phút', icon: Clock3, tone: 'blue' },
    { label: 'Mục tiêu', value: data.targetMinutes, unit: ' phút', icon: Target, tone: 'purple' },
    { label: 'Còn lại', value: data.remainingMinutes, unit: ' phút', icon: Hourglass, tone: 'orange' },
    { label: 'Số phiên học', value: data.sessionCount, icon: CalendarDays, tone: 'green' },
  ]

  return (
    <div className="dashboard-overview">
      <LearningRefreshStatus state={state} retry={() => { focusTitle(); retry() }} />
      <section className="learning-panel dashboard-today" aria-labelledby="dashboard-today-title">
        <h2 id="dashboard-today-title">Tiến độ hôm nay</h2>
        <p className="dashboard-today__date">
          <time dateTime={data.date}>{calendar.format(new Date(`${data.date}T00:00:00Z`))}</time>
          {' · '}{data.timezone}
        </p>
        <dl className="dashboard-metrics">
          {dailyMetrics.map(({ label, value, unit, icon: Icon, tone }) => (
            <div key={label} className="tracker-enter" data-tone={tone}>
              <dt><span className="tracker-icon" aria-hidden="true"><Icon size={20} /></span>{label}</dt>
              <MetricValue key={value} value={value} unit={unit} />
            </div>
          ))}
        </dl>
        <ProgressDisplay id="dashboard-progress" label="Hoàn thành mục tiêu" value={data.progressPercent} />
      </section>
      <div className="stats-pair dashboard-practice">
        <ReviewCard />
        <section className="learning-panel stats-quiz" aria-label="Kết quả Quiz">
          <div className="stats-heading">
            <h2><ClipboardList size={20} aria-hidden="true" /> Kết quả Quiz</h2>
            <Link to={protectedPaths.statistics}>Xem thống kê</Link>
          </div>
          {data.quiz ? <QuizMetrics quiz={data.quiz} /> : (
            <p className="stats-note">Chưa tải được thống kê Quiz. <button type="button" className="learning-action" onClick={retry}>Thử lại</button></p>
          )}
          <Link className="learning-action" to={protectedPaths.quiz}>Làm Quiz</Link>
        </section>
      </div>
      <div className="dashboard-summaries">
        <section className="learning-panel dashboard-week" aria-labelledby="dashboard-week-title">
          <h2 id="dashboard-week-title">Tổng thời gian tuần này</h2>
          <p className="dashboard-week__total">{minutes(data.weekMinutes)}</p>
          <p className="dashboard-caption">Từ thứ Hai đến hôm nay</p>
        </section>
        <section className="learning-panel dashboard-activity" aria-labelledby="dashboard-activity-title">
          <h2 id="dashboard-activity-title">Hoạt động hôm nay</h2>
          {data.activityBreakdown.length === 0 ? (
            <p className="dashboard-caption" role="status">Bạn chưa có buổi học nào hôm nay.</p>
          ) : (
            <table aria-labelledby="dashboard-activity-title">
              <thead>
                <tr><th scope="col">Kỹ năng</th><th scope="col">Thời lượng</th><th scope="col">Buổi học</th></tr>
              </thead>
              <tbody>
                {data.activityBreakdown.map((activity) => (
                  <tr key={activity.activity_type}>
                    <th scope="row">{activityTypes[activity.activity_type]}</th>
                    <td>{minutes(activity.minutes)}</td>
                    <td>{number.format(activity.sessions)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>
      </div>
    </div>
  )
}

export default function DashboardPage() {
  const auth = useAuth()
  const heading = useRef<HTMLHeadingElement>(null)

  return (
    <section className="learning-page" aria-labelledby="dashboard-title">
      <PageBanner id="dashboard-title" title="Bảng điều khiển" icon={ChartNoAxesColumnIncreasing}
        description="Xem tiến độ hôm nay, thời gian học trong tuần và các kỹ năng bạn đã luyện."
        headingRef={heading}>
        <Link className="tracker-button tracker-button--surface" to="/study-sessions">Ghi buổi học</Link>
      </PageBanner>
      {auth.status === 'authenticated' && (
        <DashboardOverview key={auth.user.id} focusTitle={() => heading.current?.focus()} />
      )}
    </section>
  )
}
