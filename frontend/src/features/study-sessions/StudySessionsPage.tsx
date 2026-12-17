import { useCallback, useMemo, useRef, useState } from 'react'
import type { MouseEvent } from 'react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router'
import { CalendarDays, Plus } from 'lucide-react'

import LoadingState from '../../shared/ui/LoadingState'
import PageBanner from '../../shared/ui/PageBanner'
import { useAuth } from '../auth/useAuth'
import { isCalendarDate } from '../learning-data/api'
import LearningLoadError, { LearningRefreshStatus } from '../learning-data/LearningLoadError'
import { pageAddress, parsePage } from '../learning-data/pagination'
import { useLearningRevision } from '../learning-data/learningChanges'
import { useLearningResource } from '../learning-data/useLearningResource'
import { activityTypes, isActivityType } from './activity-types'
import { fetchStudySessions, filterQueryKeys, writeSessionFilters } from './api'
import type { SessionFilters } from './api'
import StudySessionEditor from './StudySessionEditor'
import type { StudySessionAction } from './StudySessionEditor'
import '../learning-data/learning-data.css'
import './study-sessions.css'

const emptyFilters: SessionFilters = { activity: '', from: '', to: '', search: '' }
const number = new Intl.NumberFormat('vi-VN')

function SessionFilterForm({ filters, onApply }: { filters: SessionFilters; onApply: (filters: SessionFilters) => void }) {
  const [draft, setDraft] = useState(filters)
  const [error, setError] = useState('')
  function update(key: keyof SessionFilters, value: string) {
    setDraft((current) => ({ ...current, [key]: value }))
    setError('')
  }

  return (
    <form className="learning-panel study-filters" aria-label="Lọc lịch sử học" onSubmit={(event) => {
      event.preventDefault()
      if ((draft.from && !isCalendarDate(draft.from)) || (draft.to && !isCalendarDate(draft.to))) {
        setError('Hãy nhập ngày hợp lệ.')
      } else if (draft.from && draft.to && draft.from > draft.to) {
        setError('Đến ngày phải bằng hoặc sau Từ ngày.')
      } else onApply({ ...draft, search: draft.search.trim() })
    }}>
      <label className="study-field">Tìm trong ghi chú
        <input name="search" type="search" value={draft.search} placeholder="Ví dụ: luyện nghe"
          onChange={(event) => update('search', event.target.value)} />
      </label>
      <label className="study-field">Kỹ năng
        <select name="activity_type" value={draft.activity} onChange={(event) => update('activity', event.target.value)}>
          <option value="">Tất cả</option>
          {Object.entries(activityTypes).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select>
      </label>
      <label className="study-field">Từ ngày
        <input name="date_from" type="date" value={draft.from} onChange={(event) => update('from', event.target.value)} />
      </label>
      <label className="study-field">Đến ngày
        <input name="date_to" type="date" value={draft.to} aria-invalid={Boolean(error)} aria-describedby={error ? 'study-filter-error' : undefined}
          onChange={(event) => update('to', event.target.value)} />
      </label>
      <div className="study-actions">
        <button type="submit" className="learning-action">Áp dụng</button>
        {(draft.activity || draft.from || draft.to || draft.search || filters.activity || filters.from || filters.to || filters.search) && (
          <button type="button" className="learning-action" onClick={() => {
            setDraft(emptyFilters)
            setError('')
            onApply(emptyFilters)
          }}>Xóa bộ lọc</button>
        )}
      </div>
      {error && <p id="study-filter-error" role="alert">{error}</p>}
    </form>
  )
}

function StudySessionList({ page, filters, userId, focusTitle }: {
  page: number; filters: SessionFilters; userId: string; focusTitle: () => void
}) {
  const location = useLocation()
  const navigate = useNavigate()
  const [action, setAction] = useState<StudySessionAction | null>(null)
  const [notice, setNotice] = useState('')
  const load = useCallback((signal: AbortSignal) => fetchStudySessions(page, filters, signal), [page, filters])
  const revision = useLearningRevision('sessions')
  const { state, retry, reloadLatest } = useLearningResource(load, revision)

  function focusOnNavigation(event: MouseEvent<HTMLAnchorElement>) {
    if (event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey) focusTitle()
  }

  if (state.status === 'loading') return <LoadingState>Đang tải buổi học…</LoadingState>
  if (state.status === 'error') {
    if (page > 1 && state.error?.status === 404 && state.error.code === 'not_found') {
      return <div className="learning-panel learning-state">
        <p role="alert">Trang lịch sử này không còn tồn tại.</p>
        <Link className="learning-action" to={pageAddress(location, 1)} replace onClick={focusOnNavigation}>Về trang 1</Link>
      </div>
    }
    if (state.error?.status === 400) return <p className="learning-panel" role="alert">Khoảng ngày không hợp lệ. Hãy sửa hoặc xóa bộ lọc.</p>
    return <LearningLoadError error={state.error} retry={() => { focusTitle(); retry() }} />
  }

  const { count, entries, timezone, supportsLocalTime, hasNext, hasPrevious } = state.data
  const readOnly = state.status !== 'ready'
  const localTime = new Intl.DateTimeFormat('vi-VN', { dateStyle: 'short', timeStyle: 'short', timeZone: timezone })
  function open(next: StudySessionAction) {
    setNotice('')
    setAction(next)
  }
  function refresh() {
    setAction(null)
    reloadLatest()
  }
  function afterWrite() {
    if (action?.kind === 'create' && page > 1) {
      setAction(null)
      void navigate(pageAddress(location, 1))
      return
    }
    if (action?.kind === 'delete' && page > 1 && !hasNext && entries.length === 1) {
      setAction(null)
      void navigate(pageAddress(location, page - 1), { replace: true })
      return
    }
    setNotice(action?.kind === 'delete' ? 'Đã xóa buổi học.' : 'Đã lưu buổi học.')
    refresh()
  }

  return (
    <>
      <LearningRefreshStatus state={state} retry={() => { focusTitle(); retry() }} />
      <div className="study-actions">
        <button className="learning-action learning-action--primary" type="button"
          disabled={readOnly || !supportsLocalTime} onClick={() => open({ kind: 'create' })}>
          <Plus size={18} aria-hidden="true" /> Ghi buổi học
        </button>
        {notice && <p className="learning-notice" role="status">{notice}</p>}
      </div>
      {!supportsLocalTime && <p className="study-summary">Hãy khởi động lại Django để ghi hoặc sửa buổi học theo múi giờ hồ sơ.</p>}
      <p className="study-summary">Múi giờ hồ sơ: <strong>{timezone}</strong></p>
      <p className="study-summary" role="status">{number.format(count)} buổi học{count > 0 && ` · Trang ${number.format(page)}`}</p>
      {count === 0 ? (
        <p className="learning-panel" role="status">{filters.activity || filters.from || filters.to || filters.search
          ? 'Không có buổi học phù hợp với bộ lọc.' : 'Bạn chưa ghi buổi học nào.'}</p>
      ) : (
        <>
          <ul className="study-list" role="list" aria-label="Lịch sử buổi học">
            {entries.map((entry) => (
              <li className="learning-panel study-entry" key={entry.id}>
                <h2><span className="study-entry__type" data-activity={entry.activity_type}>{activityTypes[entry.activity_type]}</span></h2>
                <p><time dateTime={entry.studied_at}>{localTime.format(new Date(entry.studied_at))}</time></p>
                <dl className="study-entry__details">
                  <div><dt>Thời lượng</dt><dd>{number.format(entry.duration_minutes)} phút</dd></div>
                  <div><dt>Điểm</dt><dd>{entry.score === null ? 'Chưa nhập' : `${entry.score}/100`}</dd></div>
                </dl>
                {entry.notes && <p className="study-entry__notes">{entry.notes}</p>}
                <div className="study-actions">
                  <button type="button" className="learning-action" disabled={readOnly || !supportsLocalTime} onClick={() => open({ kind: 'edit', entry })}
                    aria-label={`Sửa buổi học ${activityTypes[entry.activity_type]} lúc ${localTime.format(new Date(entry.studied_at))}`}>Sửa</button>
                  <button type="button" className="learning-action" disabled={readOnly} onClick={() => open({ kind: 'delete', entry })}
                    aria-label={`Xóa buổi học ${activityTypes[entry.activity_type]} lúc ${localTime.format(new Date(entry.studied_at))}`}>Xóa</button>
                </div>
              </li>
            ))}
          </ul>
          {(hasPrevious || hasNext) && <nav className="study-actions study-pagination" aria-label="Phân trang lịch sử học">
            {hasPrevious && page > 1 && <Link className="learning-action" to={pageAddress(location, page - 1)} onClick={focusOnNavigation}>Trang trước</Link>}
            {hasNext && <Link className="learning-action" to={pageAddress(location, page + 1)} onClick={focusOnNavigation}>Trang sau</Link>}
          </nav>}
        </>
      )}
      {action && <StudySessionEditor action={action} userId={userId} timezone={timezone}
        onClose={() => setAction(null)} onRefresh={refresh} onSuccess={afterWrite} />}
    </>
  )
}

function StudyWorkspace({ userId, focusTitle }: { userId: string; focusTitle: () => void }) {
  const location = useLocation()
  const navigate = useNavigate()
  const page = parsePage(location.search)
  const filters = useMemo(() => {
    const params = new URLSearchParams(location.search)
    const activity = params.get(filterQueryKeys.activity)
    return {
      activity: isActivityType(activity) ? activity : '',
      from: params.get(filterQueryKeys.from) ?? '', to: params.get(filterQueryKeys.to) ?? '',
      search: params.get(filterQueryKeys.search)?.trim() ?? '',
    }
  }, [location.search])
  if (page === null) return <Navigate replace to={pageAddress(location, 1)} />

  function apply(next: SessionFilters) {
    if (next.activity === filters.activity && next.from === filters.from && next.to === filters.to && next.search === filters.search) return
    const params = new URLSearchParams(location.search)
    writeSessionFilters(params, next)
    params.delete('page')
    void navigate({ pathname: location.pathname, search: params.toString(), hash: location.hash })
  }

  return (
    <>
      <SessionFilterForm key={JSON.stringify(filters)} filters={filters} onApply={apply} />
      <StudySessionList key={JSON.stringify([page, filters])} page={page} filters={filters} userId={userId} focusTitle={focusTitle} />
    </>
  )
}

export default function StudySessionsPage() {
  const auth = useAuth()
  const heading = useRef<HTMLHeadingElement>(null)
  return (
    <section className="learning-page" aria-labelledby="study-sessions-title">
      <PageBanner id="study-sessions-title" title="Buổi học" icon={CalendarDays} headingRef={heading}
        description="Ghi lại từng buổi học và tìm lại các hoạt động bạn đã luyện." />
      {auth.status === 'authenticated' && <StudyWorkspace key={auth.user.id} userId={auth.user.id} focusTitle={() => heading.current?.focus()} />}
    </section>
  )
}
