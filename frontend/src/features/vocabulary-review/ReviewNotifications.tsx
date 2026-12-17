import { ArrowRight, BellRing, CalendarDays, CircleCheck, Clock3, X } from 'lucide-react'
import { useEffect, useId, useRef, useState } from 'react'
import type { MouseEvent } from 'react'
import { Link, useLocation, useMatch } from 'react-router'

import LayoutIcon from '../../app/layouts/LayoutIcon'
import { isSameTabNavigation } from '../../app/layouts/navigationEvents'
import { protectedPaths } from '../auth/protected-routes'
import type { ReviewSummary } from './api'
import { useReviewNotice } from './useReviewNotice'
import { useReviewSummary } from './useReviewSummary'
import './notifications.css'

function reminderTime(summary: ReviewSummary) {
  try {
    return new Intl.DateTimeFormat('vi-VN', {
      hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone: summary.timezone,
    }).format(new Date(summary.reminder_at))
  } catch {
    // Older browsers can lack a time zone supported by the server.
    return '21:00'
  }
}

function NoticeDetails({ summary }: { summary: ReviewSummary }) {
  const { due_total: total, reviewed_today: completed } = summary
  if (!total) {
    return (
      <div className="review-notice__empty">
        <CircleCheck size={32} aria-hidden="true" />
        <strong>{completed ? 'Đã ôn hết từ đến hạn!' : 'Chưa có từ đến hạn'}</strong>
        <p>{completed ? `Hôm nay bạn đã ôn ${completed} từ.` : 'Từ mới sẽ đến hạn vào ngày mai.'}</p>
      </div>
    )
  }

  return (
    <>
      <h3>Bạn có <strong>{total} từ</strong> cần ôn</h3>
      <dl className="review-notice__counts">
        <div><dt><CalendarDays aria-hidden="true" /> Đến hạn hôm nay</dt><dd>{summary.due_today}</dd></div>
        <div><dt>Trong đó, học hôm qua</dt><dd>{summary.yesterday_due_today}</dd></div>
        <div><dt><Clock3 aria-hidden="true" /> Quá hạn</dt><dd>{summary.overdue}</dd></div>
      </dl>
    </>
  )
}

export default function ReviewNotifications({ onNavigate }: { onNavigate: () => void }) {
  const { state, retry } = useReviewSummary()
  const summary = 'data' in state ? state.data : null
  const total = summary?.due_total
  const panelId = useId()
  const root = useRef<HTMLDivElement>(null)
  const bell = useRef<HTMLButtonElement>(null)
  const { key } = useLocation()
  const [openedAt, setOpenedAt] = useState<string | null>(null)
  const open = openedAt === key
  const reviewing = Boolean(useMatch(protectedPaths.review))
  const notice = useReviewNotice(open, reviewing)
  const label = total === undefined ? 'Thông báo ôn tập'
    : `Thông báo ôn tập, ${total} từ cần ôn${total ? notice.unread ? ', chưa đọc' : ', đã đọc' : ''}`

  useEffect(() => {
    if (!open) return
    const closeOutside = (event: Event) => {
      if (event.target instanceof Node && !root.current?.contains(event.target)) setOpenedAt(null)
    }
    document.addEventListener('pointerdown', closeOutside)
    document.addEventListener('focusin', closeOutside)
    return () => {
      document.removeEventListener('pointerdown', closeOutside)
      document.removeEventListener('focusin', closeOutside)
    }
  }, [open])

  function navigate(event: MouseEvent<HTMLAnchorElement>) {
    if (!isSameTabNavigation(event)) return
    if (notice.show) notice.dismiss()
    setOpenedAt(null)
    onNavigate()
  }

  const reviewLink = (
    <Link className="tracker-button review-notice__link" to={protectedPaths.review} onClick={navigate}>
      Ôn tập ngay <ArrowRight size={17} aria-hidden="true" />
    </Link>
  )

  return (
    <div className="review-notice" ref={root} onKeyDown={(event) => {
      if (event.key !== 'Escape' || (!open && !notice.show)) return
      event.preventDefault()
      event.stopPropagation()
      if (notice.show) notice.dismiss()
      setOpenedAt(null)
      bell.current?.focus()
    }}>
      <button type="button" ref={bell} className="app-header__icon-button review-notice__bell"
        aria-label={label} title={label} aria-expanded={open} aria-controls={open ? panelId : undefined}
        data-unread={notice.unread} onClick={() => setOpenedAt(open ? null : key)}>
        <LayoutIcon name="notification" />
        {Boolean(total) && <span className="review-notice__badge" aria-hidden="true" key={total}>
          {total && total > 99 ? '99+' : total}
        </span>}
      </button>
      {open && (
        <section className="review-notice__panel" id={panelId} aria-label="Thông báo ôn tập">
          <div className="review-notice__heading">
            <h2>Nhắc ôn tập</h2>
            {Boolean(total) && <span>{notice.unread ? 'Chưa đọc' : 'Đã đọc'}</span>}
          </div>
          {state.status === 'loading' && <p role="status">Đang tải lịch ôn…</p>}
          {(state.status === 'error' || state.status === 'stale') && (
            <div className="review-notice__error">
              <p role="alert">{summary ? 'Số từ có thể đã thay đổi.' : 'Chưa tải được lịch ôn.'}</p>
              <button className="learning-action" type="button" onClick={retry}>Thử lại</button>
            </div>
          )}
          {summary && (
            <>
              <NoticeDetails summary={summary} />
              {notice.unsynced && <p role="status">Trạng thái đã đọc chỉ có trên tab này.</p>}
              <p className="review-notice__time">Nhắc lúc <time dateTime={summary.reminder_at}>{reminderTime(summary)}</time> · {summary.timezone}</p>
              {Boolean(total) && reviewLink}
            </>
          )}
        </section>
      )}
      {notice.show && (
        <aside className="review-notice__toast" aria-label="Đến giờ ôn tập">
          <div role="status">
            <strong><BellRing size={20} aria-hidden="true" /> Đến giờ ôn tập từ vựng!</strong>
            <p>Bạn còn {total} từ cần ôn.</p>
          </div>
          <button type="button" className="review-notice__close" aria-label="Đóng lời nhắc"
            onClick={() => { notice.dismiss(); bell.current?.focus({ preventScroll: true }) }}>
            <X size={18} aria-hidden="true" />
          </button>
          {reviewLink}
        </aside>
      )}
    </div>
  )
}
