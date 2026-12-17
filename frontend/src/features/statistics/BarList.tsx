interface Bar {
  label: string
  value: number
  caption: string
  tone?: string
}

export default function BarList({ rows, total }: { rows: Bar[]; total: number }) {
  return (
    <dl className="stats-bars">
      {rows.map(({ label, value, caption, tone }) => (
        <div key={label} data-tone={tone}>
          <dt>{label}</dt>
          <dd>{caption}</dd>
          <span className="stats-track" aria-hidden="true">
            <span style={{ width: total ? `${100 * value / total}%` : '0%' }} />
          </span>
        </div>
      ))}
    </dl>
  )
}
