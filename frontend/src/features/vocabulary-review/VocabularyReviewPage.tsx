import { useLayoutEffect, useRef, useState } from 'react'
import { ArrowRight, BookOpen, CalendarDays, CircleCheck, Clock3, Layers, RefreshCw, Sparkles } from 'lucide-react'
import { Link } from 'react-router'

import LoadingState from '../../shared/ui/LoadingState'
import PageBanner from '../../shared/ui/PageBanner'
import { protectedPaths } from '../auth/protected-routes'
import { useAuth } from '../auth/useAuth'
import LearningLoadError, { LearningRefreshStatus } from '../learning-data/LearningLoadError'
import { useReviewSummary } from './useReviewSummary'
import ReviewSession from './ReviewSession'
import '../learning-data/learning-data.css'
import './review.css'

const calendar = new Intl.DateTimeFormat('vi-VN', { dateStyle: 'full', timeZone: 'UTC' })

function ReviewOverview({ start }: { start: () => void }) {
  const { state, retry } = useReviewSummary()
  const data = state.status === 'ready' ? state.data : null

  if (state.status === 'loading') return <LoadingState>Đang tải lịch ôn…</LoadingState>
  if (state.status === 'error') return <LearningLoadError error={state.error} retry={retry} />

  const summary = state.data
  const metrics = [
    { icon: CalendarDays, label: 'Đến hạn hôm nay', value: summary.due_today, tone: 'blue' },
    { icon: Clock3, label: 'Quá hạn', value: summary.overdue, tone: 'orange' },
    { icon: CircleCheck, label: 'Đã ôn hôm nay', value: summary.reviewed_today, tone: 'green' },
  ]

  return (
    <>
      <LearningRefreshStatus state={state} retry={retry} />
      <div className="learning-panel review-overview tracker-enter">
        <div>
          <time dateTime={summary.date}>{calendar.format(new Date(summary.date))}</time>
          <h2>{summary.due_total ? <>Bạn có <strong>{summary.due_total} từ</strong> cần ôn</> : 'Chưa có từ đến hạn'}</h2>
          <dl className="review-metrics">
            {metrics.map(({ icon: Icon, label, value, tone }) => (
              <div key={tone} data-tone={tone}>
                <dt><span className="tracker-icon"><Icon size={18} aria-hidden="true" /></span>{label}</dt>
                <dd>{value}</dd>
              </div>
            ))}
          </dl>
          {summary.due_total === 0 && <p>Từ mới sẽ đến hạn vào ngày mai theo múi giờ trong hồ sơ.</p>}
          <div className="review-actions">
            {summary.due_total > 0 && (
              <button type="button" className="tracker-button review-start" onClick={start} disabled={!data}>
                Bắt đầu ôn tập <ArrowRight size={18} aria-hidden="true" />
              </button>
            )}
            <button type="button" className="learning-action" onClick={retry} disabled={state.status !== 'ready'}>
              <RefreshCw size={16} aria-hidden="true" /> Cập nhật
            </button>
          </div>
        </div>
        <div className="review-art" aria-hidden="true">
          <span>Aa</span><Sparkles size={32} />
        </div>
      </div>
    </>
  )
}

function ReviewWorkspace({ userId }: { userId: string }) {
  const [active, setActive] = useState(false)
  const heading = useRef<HTMLHeadingElement>(null)
  const returning = useRef(false)

  useLayoutEffect(() => {
    if (!active && returning.current) heading.current?.focus()
  }, [active])

  if (active) return <ReviewSession userId={userId} close={() => { returning.current = true; setActive(false) }} />

  return (
    <>
      <PageBanner id="review-title" title="Ôn tập từ vựng" icon={Layers} headingRef={heading}
        description="Nhớ lại nghĩa, lật thẻ rồi đánh giá mức độ ghi nhớ của bạn.">
        <Link className="tracker-button tracker-button--surface" to={protectedPaths.vocabulary}>
          <BookOpen size={18} aria-hidden="true" /> Sổ từ vựng
        </Link>
      </PageBanner>
      <ReviewOverview start={() => setActive(true)} />
    </>
  )
}

export default function VocabularyReviewPage() {
  const auth = useAuth()
  if (auth.status !== 'authenticated') return null
  return (
    <section className="learning-page review-page" aria-labelledby="review-title">
      <ReviewWorkspace key={auth.user.id} userId={auth.user.id} />
    </section>
  )
}
