import { useState } from 'react'
import { Copy } from 'lucide-react'

import type { FeedbackDetail } from './api'

export default function CorrectionResult({ feedback }: { feedback: FeedbackDetail }) {
  const [copyStatus, setCopyStatus] = useState('')
  const scores = [
    { label: 'Ngữ pháp', value: feedback.grammar_score },
    { label: 'Từ vựng', value: feedback.vocabulary_score },
    { label: 'Độ rõ ràng', value: feedback.clarity_score },
  ].filter(({ value }) => value !== null)

  async function copyCorrection() {
    try {
      await navigator.clipboard.writeText(feedback.corrected_text)
      setCopyStatus('Đã sao chép bản sửa.')
    } catch {
      setCopyStatus('Chưa thể sao chép tự động. Bạn có thể chọn văn bản trong bản sửa để sao chép.')
    }
  }

  return (
    <>
      {feedback.model_name === 'browser-qa-fixture' && (
        <p className="learning-panel feedback-note" role="status">Phản hồi mẫu được lưu từ chế độ kiểm thử.</p>
      )}
      <div className="feedback-comparison tracker-enter">
        <section className="learning-panel" aria-labelledby="feedback-original-title">
          <h2 id="feedback-original-title">Bài viết gốc</h2>
          <p className="feedback-text" lang="en">{feedback.original_text}</p>
        </section>
        <section className="learning-panel" aria-labelledby="feedback-corrected-title">
          <h2 id="feedback-corrected-title">Bản sửa</h2>
          <p className="feedback-text feedback-correction" lang={feedback.corrected_text ? 'en' : undefined}>
            {feedback.corrected_text || 'Chưa có bản sửa.'}
          </p>
          {feedback.corrected_text && (
            <>
              <button className="learning-action feedback-copy" type="button" onClick={() => { void copyCorrection() }}>
                <Copy size={17} aria-hidden="true" /> Sao chép bản sửa
              </button>
              <p className="feedback-note" role="status">{copyStatus}</p>
            </>
          )}
        </section>
      </div>
      {(feedback.overall_feedback || scores.length > 0) && (
        <section className="learning-panel feedback-assessment" aria-labelledby="feedback-assessment-title">
          <h2 id="feedback-assessment-title">Nhận xét chung</h2>
          {feedback.overall_feedback && <p className="feedback-text" lang="en">{feedback.overall_feedback}</p>}
          {scores.length > 0 && (
            <dl className="feedback-scores">
              {scores.map(({ label, value }) => <div key={label}><dt>{label}</dt><dd>{value}/100</dd></div>)}
            </dl>
          )}
        </section>
      )}
      {feedback.mistakes.length > 0 && (
        <section className="learning-panel" aria-labelledby="feedback-mistakes-title">
          <h2 id="feedback-mistakes-title">Lỗi và cách sửa</h2>
          <ol className="feedback-mistakes">
            {feedback.mistakes.map((mistake, index) => (
              <li key={index}>
                <dl>
                  <div><dt>Cụm từ gốc</dt><dd lang="en">{mistake.original}</dd></div>
                  <div><dt>Sửa thành</dt><dd lang="en">{mistake.correction}</dd></div>
                  {mistake.explanation && <div><dt>Giải thích</dt><dd lang="en">{mistake.explanation}</dd></div>}
                </dl>
              </li>
            ))}
          </ol>
        </section>
      )}
      {feedback.suggestions.length > 0 && (
        <section className="learning-panel" aria-labelledby="feedback-suggestions-title">
          <h2 id="feedback-suggestions-title">Gợi ý luyện viết</h2>
          <ul className="feedback-suggestions" lang="en">
            {feedback.suggestions.map((suggestion, index) => <li key={index}>{suggestion}</li>)}
          </ul>
        </section>
      )}
    </>
  )
}
