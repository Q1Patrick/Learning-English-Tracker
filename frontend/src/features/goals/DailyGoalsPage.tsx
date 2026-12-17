import { useCallback, useRef, useState } from 'react'
import type { MouseEvent } from 'react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router'
import { CircleCheck, Plus, Target } from 'lucide-react'

import LoadingState from '../../shared/ui/LoadingState'
import PageBanner from '../../shared/ui/PageBanner'
import ProgressDisplay from '../../shared/ui/ProgressDisplay'
import { useAuth } from '../auth/useAuth'
import { fetchDashboard } from '../dashboard/api'
import { isCalendarDate } from '../learning-data/api'
import LearningLoadError, { LearningRefreshStatus } from '../learning-data/LearningLoadError'
import { pageAddress, parsePage } from '../learning-data/pagination'
import { useLearningRevision } from '../learning-data/learningChanges'
import { useLearningResource } from '../learning-data/useLearningResource'
import { fetchGoals } from './api'
import GoalEditor from './GoalEditor'
import type { GoalAction } from './GoalEditor'
import '../learning-data/learning-data.css'
import './daily-goals.css'

const calendar = new Intl.DateTimeFormat('vi-VN', { dateStyle: 'long', timeZone: 'UTC' })

function GoalList({ page, from, to, userId, focusTitle, onGoalSaved }: {
  page: number; from: string; to: string; userId: string; focusTitle: () => void; onGoalSaved: () => void
}) {
  const location = useLocation()
  const navigate = useNavigate()
  const [action, setAction] = useState<GoalAction | null>(null)
  const [notice, setNotice] = useState('')
  const load = useCallback((signal: AbortSignal) => fetchGoals(page, from, to, signal), [page, from, to])
  const revision = useLearningRevision('goals')
  const { state, retry, reloadLatest } = useLearningResource(load, revision)

  function focusOnNavigation(event: MouseEvent<HTMLAnchorElement>) {
    if (event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey) focusTitle()
  }

  if (state.status === 'loading') return <LoadingState>Đang tải mục tiêu…</LoadingState>
  if (state.status === 'error') {
    if (page > 1 && state.error?.status === 404 && state.error.code === 'not_found') {
      return <div className="learning-panel learning-state">
        <p role="alert">Trang mục tiêu này không còn tồn tại.</p>
        <Link className="learning-action" to={pageAddress(location, 1)} replace onClick={focusOnNavigation}>Về trang 1</Link>
      </div>
    }
    if (state.error?.status === 400 && (from || to)) {
      return <p className="learning-panel" role="alert">Khoảng ngày không hợp lệ. Hãy sửa hoặc xóa bộ lọc.</p>
    }
    return <LearningLoadError error={state.error} retry={() => { focusTitle(); retry() }} />
  }

  const { count, entries, hasNext, hasPrevious } = state.data
  const readOnly = state.status !== 'ready'

  function open(next: GoalAction) {
    setNotice('')
    setAction(next)
  }

  function refresh() {
    setAction(null)
    reloadLatest()
  }

  function afterWrite() {
    onGoalSaved()
    // Với mục tiêu sửa ngày, bản ghi có thể được sắp lại vào trang khác.
    if (action?.kind === 'delete' && page > 1 && !hasNext && entries.length === 1) {
      setAction(null)
      void navigate(pageAddress(location, page - 1), { replace: true })
      return
    }
    setNotice(action?.kind === 'delete' ? 'Đã xóa mục tiêu.' : 'Đã lưu mục tiêu.')
    refresh()
  }

  return (
    <>
      <LearningRefreshStatus state={state} retry={() => { focusTitle(); retry() }} />
      <div className="goals-actions">
        <button className="learning-action learning-action--primary" type="button" disabled={readOnly}
          onClick={() => open({ kind: 'create' })}><Plus size={18} aria-hidden="true" /> Thêm mục tiêu</button>
        {notice && <p className="learning-notice" role="status">{notice}</p>}
      </div>
      {count === 0 ? <p className="learning-panel" role="status">{from || to
        ? 'Không có mục tiêu trong khoảng ngày đã chọn.' : 'Bạn chưa có mục tiêu nào.'}</p> : (
        <>
          <p className="goals-summary" role="status">{count} mục tiêu · Trang {page}</p>
          <ul className="goals-list" role="list" aria-label="Danh sách mục tiêu">
            {entries.map((goal) => (
              <li className="learning-panel goal-entry" key={goal.id}>
                <h2><time dateTime={goal.target_date}>{calendar.format(new Date(`${goal.target_date}T00:00:00Z`))}</time></h2>
                <p className="goal-entry__minutes">{goal.target_minutes} phút</p>
                {goal.notes && <p className="goal-entry__notes">{goal.notes}</p>}
                <div className="goals-actions">
                  <button className="learning-action" type="button" disabled={readOnly} aria-label={`Sửa mục tiêu ngày ${goal.target_date}`} onClick={() => open({ kind: 'edit', goal })}>Sửa</button>
                  <button className="learning-action" type="button" disabled={readOnly} aria-label={`Xóa mục tiêu ngày ${goal.target_date}`} onClick={() => open({ kind: 'delete', goal })}>Xóa</button>
                </div>
              </li>
            ))}
          </ul>
          {(hasPrevious || hasNext) && (
            <nav className="goals-actions goals-pagination" aria-label="Phân trang mục tiêu">
              {hasPrevious && page > 1 && <Link className="learning-action" to={pageAddress(location, page - 1)} onClick={focusOnNavigation}>Trang trước</Link>}
              {hasNext && <Link className="learning-action" to={pageAddress(location, page + 1)} onClick={focusOnNavigation}>Trang sau</Link>}
            </nav>
          )}
        </>
      )}
      {action && <GoalEditor action={action} userId={userId} onClose={() => setAction(null)} onRefresh={refresh} onSuccess={afterWrite} />}
    </>
  )
}

function GoalProgress({ revision }: { revision: number }) {
  const changes = useLearningRevision('goalProgress')
  const { state, retry } = useLearningResource(fetchDashboard, revision + changes)
  const [lastReady, setLastReady] = useState<{ date: string; percent: number; celebrate: boolean } | null>(null)
  if (state.status === 'ready') {
    const { date, progressPercent } = state.data
    if (lastReady?.date !== date || lastReady.percent !== progressPercent) {
      setLastReady({
        date,
        percent: progressPercent,
        celebrate: lastReady?.date === date && lastReady.percent < 100 && progressPercent >= 100,
      })
    }
  }

  return (
    <div className="goals-progress">
      {state.status === 'loading' && <LoadingState>Đang tải tiến độ hôm nay…</LoadingState>}
      {state.status === 'error' && <LearningLoadError error={state.error} retry={retry} />}
      {'data' in state && (
        <section className="learning-panel" aria-labelledby="goal-progress-title">
          <h2 id="goal-progress-title">Tiến độ hôm nay</h2>
          <LearningRefreshStatus state={state} retry={retry} />
          <p className="goals-summary">
            <time dateTime={state.data.date}>{calendar.format(new Date(`${state.data.date}T00:00:00Z`))}</time>
            {' · '}{state.data.timezone}
          </p>
          <ProgressDisplay id="goal-progress" label="Hoàn thành mục tiêu hôm nay" value={state.data.progressPercent} />
          <p>{state.data.studiedMinutes} / {state.data.targetMinutes} phút</p>
          {state.data.progressPercent >= 100 && (
            <p className={`goals-complete${lastReady?.celebrate ? ' goals-complete--celebrate' : ''}`} role="status">
              <CircleCheck size={19} aria-hidden="true" /> Đã đạt mục tiêu hôm nay
            </p>
          )}
        </section>
      )}
    </div>
  )
}

function GoalDateFilter({ from, to, onApply }: { from: string; to: string; onApply: (from: string, to: string) => void }) {
  const [error, setError] = useState('')
  return (
    <form className="learning-panel goals-filter" aria-label="Lọc lịch sử mục tiêu" onSubmit={(event) => {
      event.preventDefault()
      const fields = new FormData(event.currentTarget)
      const start = String(fields.get('date_from') ?? '')
      const end = String(fields.get('date_to') ?? '')
      if ((start && !isCalendarDate(start)) || (end && !isCalendarDate(end)) || (start && end && start > end)) {
        setError('Hãy chọn khoảng ngày hợp lệ. Đến ngày phải bằng hoặc sau Từ ngày.')
        return
      }
      setError('')
      onApply(start, end)
    }}>
      <label>Từ ngày<input type="date" name="date_from" defaultValue={from} /></label>
      <label>Đến ngày<input type="date" name="date_to" defaultValue={to} aria-describedby={error ? 'goal-date-error' : undefined} /></label>
      <div className="goals-filter__actions">
        <button className="learning-action" type="submit">Áp dụng</button>
        {(from || to) && <button className="learning-action" type="button" onClick={() => onApply('', '')}>Xóa bộ lọc</button>}
      </div>
      {error && <p id="goal-date-error" role="alert">{error}</p>}
    </form>
  )
}

function GoalWorkspace({ userId, page, focusTitle }: { userId: string; page: number; focusTitle: () => void }) {
  const location = useLocation()
  const navigate = useNavigate()
  const params = new URLSearchParams(location.search)
  const from = params.get('date_from') ?? ''
  const to = params.get('date_to') ?? ''
  const [revision, setRevision] = useState(0)
  const historyTitle = useRef<HTMLHeadingElement>(null)
  function applyFilter(start: string, end: string) {
    if (start === from && end === to) return
    if (start) params.set('date_from', start)
    else params.delete('date_from')
    if (end) params.set('date_to', end)
    else params.delete('date_to')
    params.delete('page')
    historyTitle.current?.focus()
    void navigate({ pathname: location.pathname, search: params.toString(), hash: location.hash })
  }
  return (
    <>
      <GoalProgress revision={revision} />
      <h2 className="goals-history-title" ref={historyTitle} tabIndex={-1}>Lịch sử mục tiêu đã đặt</h2>
      <GoalDateFilter key={JSON.stringify([from, to])} from={from} to={to} onApply={applyFilter} />
      <GoalList key={JSON.stringify([page, from, to])} page={page} from={from} to={to} userId={userId}
        focusTitle={focusTitle} onGoalSaved={() => setRevision((value) => value + 1)} />
    </>
  )
}

export default function DailyGoalsPage() {
  const auth = useAuth()
  const location = useLocation()
  const heading = useRef<HTMLHeadingElement>(null)
  const page = parsePage(location.search)
  if (page === null) return <Navigate replace to={pageAddress(location, 1)} />

  return (
    <section className="learning-page" aria-labelledby="daily-goals-title">
      <PageBanner id="daily-goals-title" title="Mục tiêu hằng ngày" icon={Target} headingRef={heading}
        description="Đặt mục tiêu theo số phút học và theo dõi tiến độ hôm nay." />
      {auth.status === 'authenticated' && (
        <GoalWorkspace key={auth.user.id} page={page} userId={auth.user.id} focusTitle={() => heading.current?.focus()} />
      )}
    </section>
  )
}
