import { useEffect, useState } from 'react'

const formatter = new Intl.NumberFormat('vi-VN')

export default function MetricValue({ value, unit = '' }: { value: number; unit?: string }) {
  const [frameValue, setFrameValue] = useState<number | null>(() =>
    window.matchMedia('(prefers-reduced-motion: reduce)').matches ? null : 0,
  )
  useEffect(() => {
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)')
    if (motion.matches || value === 0) return

    let frame: number
    let start: number | undefined
    function tick(now: number) {
      start ??= now
      const fraction = Math.min((now - start) / 550, 1)
      setFrameValue(fraction < 1 && !motion.matches
        ? Math.round(value * (1 - (1 - fraction) ** 3))
        : null)
      if (fraction < 1 && !motion.matches) frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [value])

  const text = `${formatter.format(value)}${unit}`
  return (
    <dd className="dashboard-metric-value">
      <span className="visually-hidden">{text}</span>
      <span aria-hidden="true" className="dashboard-metric-value__number"
        data-value={`${formatter.format(frameValue ?? value)}${unit}`} />
    </dd>
  )
}
