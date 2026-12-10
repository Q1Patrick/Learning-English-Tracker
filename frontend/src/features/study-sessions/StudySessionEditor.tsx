import { useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { isApiError } from '../../shared/api/errors'
import { reportSessionActivity } from '../auth/session'
import { useAuth } from '../auth/useAuth'
import { isCalendarDate, isRecord } from '../learning-data/api'
import { activityTypes, isActivityType } from './activity-types'
import { isDuration, isScore, removeStudySession, saveStudySession } from './api'
import type { StudySession, StudySessionDraft } from './api'
import { toLocalMinute } from './study-time'

export type StudySessionAction = { kind: 'create' } | { kind: 'edit' | 'delete'; entry: StudySession }
type Field = keyof StudySessionDraft
type FieldErrors = Partial<Record<Field, string>>
const fields = ['activity_type', 'duration_minutes', 'score', 'studied_at_local', 'notes'] as const

export default function StudySessionEditor({ action, userId, timezone, onClose, onRefresh, onSuccess }: {
  action: StudySessionAction
  userId: string
  timezone: string
  onClose: () => void
  onRefresh: () => void
  onSuccess: () => void
}) {
  const { retrySession } = useAuth()
  const dialog = useRef<HTMLDialogElement>(null)
  const feedback = useRef<HTMLParagraphElement>(null)
  const request = useRef<AbortController | null>(null)
  const [busy, setBusy] = useState(false)
  const [errors, setErrors] = useState<FieldErrors>({})
  const [message, setMessage] = useState('')
  const [needsRefresh, setNeedsRefresh] = useState(false)
  const isDelete = action.kind === 'delete'
  const entry = action.kind === 'create' ? undefined : action.entry
  const [initialTime] = useState(() => toLocalMinute(entry ? new Date(entry.studied_at) : new Date(), timezone))

  useEffect(() => {
    const element = dialog.current
    element?.showModal()
    return () => {
      request.current?.abort()
      element?.close()
    }
  }, [])

  useEffect(() => {
    if (busy) return
    const field = fields.find((name) => errors[name])
    if (field) dialog.current?.querySelector<HTMLElement>(`#study-${field}`)?.focus()
    else if (message) feedback.current?.focus()
  }, [busy, errors, message])

  function cancel() {
    if (request.current || needsRefresh) return
    dialog.current?.close()
    onClose()
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (request.current || needsRefresh) return
    setMessage('')
    setErrors({})

    let draft: StudySessionDraft | undefined
    if (!isDelete) {
      const form = new FormData(event.currentTarget)
      const activity = form.get('activity_type')
      const durationText = String(form.get('duration_minutes') ?? '')
      const scoreText = String(form.get('score') ?? '')
      const duration = Number(durationText)
      const score = scoreText === '' ? null : Number(scoreText)
      const studiedAt = String(form.get('studied_at_local') ?? '')
      const changedTime = !entry || studiedAt !== initialTime
      const validation: FieldErrors = {}
      if (!isActivityType(activity)) validation.activity_type = 'Hãy chọn kỹ năng.'
      if (!/^\d+$/.test(durationText) || !isDuration(duration)) validation.duration_minutes = 'Nhập số phút nguyên từ 1 đến 720.'
      const scoreField = event.currentTarget.elements.namedItem('score') as HTMLInputElement
      if (scoreField.validity.badInput || (score !== null && (!/^\d+$/.test(scoreText) || !isScore(score)))) {
        validation.score = 'Nhập điểm nguyên từ 0 đến 100 hoặc để trống.'
      }
      if (changedTime && (!isCalendarDate(studiedAt.slice(0, 10)) || !/T(?:[01]\d|2[0-3]):[0-5]\d$/.test(studiedAt) || studiedAt.length !== 16)) {
        validation.studied_at_local = 'Hãy chọn ngày giờ hợp lệ.'
      }
      if (Object.keys(validation).length || !isActivityType(activity)) {
        setErrors(validation)
        return
      }
      // Khi không sửa ngày giờ, giữ nguyên timestamp đầy đủ, kể cả giây và lần lặp giờ DST.
      draft = { activity_type: activity, duration_minutes: duration, score, notes: String(form.get('notes') ?? '').trim() }
      if (changedTime) draft.studied_at_local = studiedAt
    }

    const controller = new AbortController()
    request.current = controller
    setBusy(true)
    try {
      if (isDelete && entry) await removeStudySession(userId, entry.id, controller.signal)
      else if (draft) await saveStudySession(userId, entry?.id, draft, controller.signal)
      if (!controller.signal.aborted) onSuccess()
    } catch (error: unknown) {
      if (controller.signal.aborted) return
      const failure = isApiError(error) ? error : null
      if (failure?.status === 400 && isRecord(failure.details)) {
        const validation: FieldErrors = {}
        for (const name of fields) {
          const messages = failure.details[name]
          if (Array.isArray(messages) && typeof messages[0] === 'string') validation[name] = messages[0]
        }
        if (failure.code === 'invalid_local_time') {
          validation.studied_at_local = 'Giờ này không tồn tại hoặc bị lặp khi đổi giờ theo mùa. Hãy chọn giờ khác.'
        }
        setErrors(validation)
        setMessage('Hãy kiểm tra dữ liệu trước khi lưu.')
      } else if (failure?.status === 401 || failure?.code === 'csrf_failed') {
        setMessage('Phiên cần được kiểm tra lại. Hãy thử lại sau khi kiểm tra phiên.')
        await retrySession({ background: true })
      } else if (failure?.status === 404) {
        setMessage('Buổi học không còn trong lịch sử của bạn.')
        setNeedsRefresh(true)
      } else if (failure?.status === 403) {
        setMessage('Bạn không có quyền thực hiện thao tác này.')
      } else if (failure?.code === 'write_session_unverified') {
        setMessage('Chưa kết nối được để kiểm tra phiên. Hãy thử lại khi có kết nối.')
      } else if (failure?.kind === 'network' || failure?.kind === 'invalid-response' || (failure?.status ?? 0) >= 500) {
        setMessage('Chưa rõ thay đổi đã được lưu hay chưa. Hãy kiểm tra lịch sử trước khi thử lại.')
        setNeedsRefresh(true)
      } else {
        setMessage('Không thể hoàn tất thao tác. Vui lòng thử lại.')
      }
    } finally {
      request.current = null
      if (!controller.signal.aborted) setBusy(false)
    }
  }

  function field(name: Field) {
    const id = `study-${name}`
    return { id, name, 'aria-invalid': Boolean(errors[name]), 'aria-describedby': errors[name] ? `${id}-error` : undefined }
  }

  return (
    <dialog ref={dialog} className="study-editor learning-panel" aria-labelledby="study-editor-title" onCancel={(event) => {
      event.preventDefault()
      cancel()
    }}>
      <h2 id="study-editor-title">{isDelete ? 'Xóa buổi học' : entry ? 'Sửa buổi học' : 'Ghi buổi học'}</h2>
      <form noValidate aria-busy={busy} onSubmit={submit} onInput={(event) => {
        if (event.nativeEvent.isTrusted) reportSessionActivity(userId)
      }}>
        {isDelete && entry ? <p>Xóa buổi học <strong>{activityTypes[entry.activity_type]}</strong> ({entry.duration_minutes} phút, {initialTime.replace('T', ' ')})?</p> : (
          <fieldset disabled={busy || needsRefresh}>
            <div className="study-field"><label htmlFor="study-activity_type">Kỹ năng</label>
              <select {...field('activity_type')} defaultValue={entry?.activity_type ?? ''} required autoFocus>
                <option value="">Chọn kỹ năng</option>
                {Object.entries(activityTypes).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
              </select>
              {errors.activity_type && <p id="study-activity_type-error" role="alert">{errors.activity_type}</p>}
            </div>
            <div className="study-numbers">
              <div className="study-field"><label htmlFor="study-duration_minutes">Thời lượng (1–720 phút)</label>
                <input {...field('duration_minutes')} type="number" min={1} max={720} step={1} defaultValue={entry?.duration_minutes} required />
                {errors.duration_minutes && <p id="study-duration_minutes-error" role="alert">{errors.duration_minutes}</p>}
              </div>
              <div className="study-field"><label htmlFor="study-score">Điểm (không bắt buộc)</label>
                <input {...field('score')} type="number" min={0} max={100} step={1} defaultValue={entry?.score ?? ''} />
                {errors.score && <p id="study-score-error" role="alert">{errors.score}</p>}
              </div>
            </div>
            <div className="study-field"><label htmlFor="study-studied_at_local">Ngày giờ học ({timezone})</label>
              <input {...field('studied_at_local')} type="datetime-local" defaultValue={initialTime} required />
              {errors.studied_at_local && <p id="study-studied_at_local-error" role="alert">{errors.studied_at_local}</p>}
            </div>
            <div className="study-field"><label htmlFor="study-notes">Ghi chú</label>
              <textarea {...field('notes')} rows={3} defaultValue={entry?.notes} />
              {errors.notes && <p id="study-notes-error" role="alert">{errors.notes}</p>}
            </div>
          </fieldset>
        )}
        {message && <p ref={feedback} tabIndex={-1} role="alert">{message}</p>}
        <div className="study-actions study-editor__actions">
          {!needsRefresh && <button className="learning-action" type="button" disabled={busy} onClick={cancel} autoFocus={isDelete}>Hủy</button>}
          {needsRefresh ? <button className="learning-action" type="button" onClick={onRefresh}>Kiểm tra lịch sử</button> : (
            <button className="learning-action" type="submit" disabled={busy}>{busy ? 'Đang xử lý…' : isDelete ? 'Xóa buổi học' : 'Lưu buổi học'}</button>
          )}
        </div>
      </form>
    </dialog>
  )
}
