import { useCallback, useRef, useState } from 'react'
import type { MouseEvent } from 'react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router'

import { useAuth } from '../auth/useAuth'
import LearningLoadError, { LearningRefreshStatus } from '../learning-data/LearningLoadError'
import { pageAddress, parsePage } from '../learning-data/pagination'
import { useLearningResource } from '../learning-data/useLearningResource'
import { fetchGoals } from './api'
import GoalEditor from './GoalEditor'
import type { GoalAction } from './GoalEditor'
import '../learning-data/learning-data.css'
import './daily-goals.css'

const calendar = new Intl.DateTimeFormat('vi-VN', { dateStyle: 'long', timeZone: 'UTC' })

function GoalList({ page, userId, focusTitle }: { page: number; userId: string; focusTitle: () => void }) {
  const location = useLocation()
  const navigate = useNavigate()
  const [action, setAction] = useState<GoalAction | null>(null)
  const [notice, setNotice] = useState('')
  const load = useCallback((signal: AbortSignal) => fetchGoals(page, signal), [page])
  const { state, retry } = useLearningResource(load)

  function focusOnNavigation(event: MouseEvent<HTMLAnchorElement>) {
    if (event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey) focusTitle()
  }

  if (state.status === 'loading') return <p className="learning-panel" role="status">Đang tải mục tiêu…</p>
  if (state.status === 'error') {
    if (page > 1 && state.error?.status === 404 && state.error.code === 'not_found') {
      return <div className="learning-panel learning-state">
        <p role="alert">Trang mục tiêu này không còn tồn tại.</p>
        <Link className="learning-action" to={pageAddress(location, 1)} replace onClick={focusOnNavigation}>Về trang 1</Link>
      </div>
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
    retry()
  }

  function afterWrite() {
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
        <button className="learning-action" type="button" disabled={readOnly} onClick={() => open({ kind: 'create' })}>Thêm mục tiêu</button>
        {notice && <p role="status">{notice}</p>}
      </div>
      {count === 0 ? <p className="learning-panel" role="status">Bạn chưa có mục tiêu nào.</p> : (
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

export default function DailyGoalsPage() {
  const auth = useAuth()
  const location = useLocation()
  const heading = useRef<HTMLHeadingElement>(null)
  const page = parsePage(location.search)
  if (page === null) return <Navigate replace to={pageAddress(location, 1)} />

  return (
    <section className="learning-page" aria-labelledby="daily-goals-title">
      <h1 id="daily-goals-title" ref={heading} tabIndex={-1}>Mục tiêu hằng ngày</h1>
      {auth.status === 'authenticated' && (
        <GoalList key={`${auth.user.id}:${page}`} page={page} userId={auth.user.id} focusTitle={() => heading.current?.focus()} />
      )}
    </section>
  )
}
