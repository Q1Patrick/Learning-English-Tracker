import type { CSSProperties } from 'react'
import './tracker-ui.css'

export default function ProgressDisplay({ id, label, value }: { id: string; label: string; value: number }) {
  const percent = `${new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 1 }).format(value)}%`
  return (
    <div className="dashboard-progress tracker-progress">
      <div className="tracker-progress__ring" aria-hidden="true">
        <svg viewBox="0 0 44 44" focusable="false">
          <circle className="tracker-progress__track" cx="22" cy="22" r="18" />
          <circle className="tracker-progress__value" cx="22" cy="22" r="18" pathLength="100"
            strokeDasharray="100" style={{ '--progress-offset': 100 - value } as CSSProperties} />
        </svg>
        <strong>{percent}</strong>
      </div>
      <div className="tracker-progress__detail">
        <label htmlFor={id}>{label}</label>
        <progress id={id} max={100} value={value} aria-valuetext={percent} />
      </div>
    </div>
  )
}
