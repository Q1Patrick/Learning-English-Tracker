import { useRef } from 'react'

import { useAuth } from '../auth/useAuth'
import LearningLoadError, { LearningRefreshStatus } from '../learning-data/LearningLoadError'
import { useLearningResource } from '../learning-data/useLearningResource'
import { activityTypes } from '../study-sessions/activity-types'
import { fetchDashboard } from './api'
import '../learning-data/learning-data.css'
import './dashboard.css'

const number = new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 1 })
// API đã chọn ngày theo múi giờ hồ sơ. UTC giữ nguyên ngày lịch khi định dạng.
const calendar = new Intl.DateTimeFormat('vi-VN', { dateStyle: 'full', timeZone: 'UTC' })
const minutes = (value: number) => `${number.format(value)} phút`

function DashboardOverview({ focusTitle }: { focusTitle: () => void }) {
  const { state, retry } = useLearningResource(fetchDashboard)

  if (state.status === 'loading') return <p className="learning-panel" role="status">Đang tải tiến độ học…</p>
  if (state.status === 'error') return <LearningLoadError error={state.error} retry={() => { focusTitle(); retry() }} />

  const data = state.data
  const progress = `${number.format(data.progressPercent)}%`
  const dailyMetrics = [
    ['Đã học', minutes(data.studiedMinutes)],
    ['Mục tiêu', minutes(data.targetMinutes)],
    ['Còn lại', minutes(data.remainingMinutes)],
    ['Số phiên học', number.format(data.sessionCount)],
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
          {dailyMetrics.map(([label, value]) => (
            <div key={label}><dt>{label}</dt><dd>{value}</dd></div>
          ))}
        </dl>
        <div className="dashboard-progress">
          <label htmlFor="dashboard-progress">Hoàn thành mục tiêu</label>
          <strong aria-hidden="true">{progress}</strong>
          <progress id="dashboard-progress" max={100} value={data.progressPercent} aria-valuetext={progress} />
        </div>
      </section>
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
      <h1 id="dashboard-title" ref={heading} tabIndex={-1}>Bảng điều khiển</h1>
      {auth.status === 'authenticated' && (
        <DashboardOverview key={auth.user.id} focusTitle={() => heading.current?.focus()} />
      )}
    </section>
  )
}
