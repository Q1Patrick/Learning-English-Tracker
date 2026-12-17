import { useLayoutEffect, useRef, useState } from 'react'
import type { KeyboardEvent } from 'react'

import type { QuizDay } from '../dashboard/api'
import { formatScore } from './format'

const calendar = new Intl.DateTimeFormat('vi-VN', { day: '2-digit', month: '2-digit', timeZone: 'UTC' })
const dayLabel = (day: QuizDay) => calendar.format(new Date(day.date))

function describe(day: QuizDay) {
  return day.average_score === null ? `${dayLabel(day)} · Chưa làm bài`
    : `${dayLabel(day)} · ${day.total_completed} lượt · Trung bình ${formatScore(day.average_score)}`
}

export default function QuizTrend({ days }: { days: QuizDay[] }) {
  const [range, setRange] = useState(7)
  const [selection, setSelection] = useState<string | null>(null)
  const buttons = useRef<Array<HTMLButtonElement | null>>([])
  const scroller = useRef<HTMLDivElement>(null)
  const visible = days.slice(-range)
  const lastAttempt = visible.findLast((day) => day.total_completed > 0)
  const selected = visible.find((day) => day.date === selection) ?? lastAttempt ?? visible[visible.length - 1]
  const selectedIndex = visible.indexOf(selected)

  useLayoutEffect(() => {
    const container = scroller.current
    const point = buttons.current[selectedIndex]
    if (!container || !point) return
    // Keep the active date in view without scrolling the whole page.
    if (point.offsetLeft < container.scrollLeft || point.offsetLeft + point.offsetWidth > container.scrollLeft + container.clientWidth) {
      container.scrollLeft = point.offsetLeft - (container.clientWidth - point.offsetWidth) / 2
    }
  }, [selectedIndex, range, lastAttempt])

  function focusDay(event: KeyboardEvent, index: number) {
    let next = index
    if (event.key === 'ArrowLeft') next--
    else if (event.key === 'ArrowRight') next++
    else if (event.key === 'Home') next = 0
    else if (event.key === 'End') next = visible.length - 1
    else return
    event.preventDefault()
    buttons.current[next]?.focus()
  }

  return (
    <div className="stats-chart">
      <div className="stats-heading">
        <h3>Điểm trung bình theo ngày</h3>
        <div className="stats-range" role="group" aria-label="Khoảng thời gian biểu đồ Quiz">
          {[7, 30].map((size) => (
            <button type="button" key={size} aria-pressed={range === size}
              onClick={() => { setSelection(null); setRange(size) }}>{size} ngày</button>
          ))}
        </div>
      </div>
      {lastAttempt ? (
        <>
          <div className="stats-plot" role="group" aria-label="Điểm từng ngày, dùng phím mũi tên trái và phải để xem">
            <div className="stats-axis" aria-hidden="true"><span>100%</span><span>50%</span><span>0%</span></div>
            <div className="stats-chart__scroll" ref={scroller}>
              <div className="stats-columns" key={range}>
                {visible.map((day, index) => (
                  <button type="button" key={day.date} className="stats-day" ref={(node) => { buttons.current[index] = node }}
                    tabIndex={day === selected ? 0 : -1} aria-pressed={day === selected}
                    data-date={day.date} data-score={day.average_score ?? 'empty'} aria-label={describe(day)} title={describe(day)}
                    onClick={() => setSelection(day.date)} onFocus={() => setSelection(day.date)}
                    onKeyDown={(event) => focusDay(event, index)}>
                    <span className="stats-day__track" aria-hidden="true">
                      {day.average_score !== null && <span style={{ height: `${day.average_score}%` }} />}
                    </span>
                    <span aria-hidden="true">{range === 7 || index % 4 === 1 ? dayLabel(day) : ''}</span>
                  </button>
                ))}
              </div>
            </div>
          </div>
          <p className="stats-detail" aria-live="polite">{describe(selected)}</p>
          <p className="stats-note">Chọn ngày để xem số lượt làm. Vạch cam là 0 điểm. Ngày để trống chưa có lượt làm.</p>
        </>
      ) : <p className="stats-note">Chưa có bài Quiz trong {range} ngày qua.</p>}
    </div>
  )
}
