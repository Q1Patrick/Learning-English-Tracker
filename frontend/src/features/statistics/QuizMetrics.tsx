import type { QuizStatistics } from '../dashboard/api'

import { formatScore, number } from './format'

export default function QuizMetrics({ quiz }: { quiz: QuizStatistics }) {
  const items = [
    ['Lượt làm', number.format(quiz.total_completed)],
    ['Trung bình', quiz.average_score === null ? '—' : formatScore(quiz.average_score)],
    ['Cao nhất', quiz.best_score === null ? '—' : formatScore(quiz.best_score)],
    ['Gần nhất', quiz.recent_score === null ? '—' : formatScore(quiz.recent_score)],
  ]
  return (
    <>
      <dl className="stats-scores">
        {items.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}
      </dl>
      {quiz.total_completed === 0 && <p className="stats-note">Bạn chưa nộp bài Quiz nào.</p>}
    </>
  )
}
