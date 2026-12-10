import { useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'

import { isApiError } from '../../shared/api/errors'
import { reportSessionActivity } from '../auth/session'
import { useAuth } from '../auth/useAuth'
import { isCalendarDate, isRecord } from '../learning-data/api'
import { isGoalMinutes, removeGoal, saveGoal } from './api'
import type { DailyGoal, GoalDraft } from './api'

export type GoalAction = { kind: 'create' } | { kind: 'edit' | 'delete'; goal: DailyGoal }
type FieldErrors = Partial<Record<keyof GoalDraft, string>>
const labels = { target_date: 'Ngày', target_minutes: 'Số phút', notes: 'Ghi chú' } as const
const fields = ['target_date', 'target_minutes', 'notes'] as const

export default function GoalEditor({ action, userId, onClose, onRefresh, onSuccess }: {
  action: GoalAction
  userId: string
  onClose: () => void
  onRefresh: () => void
  onSuccess: () => void
}) {
  const { retrySession } = useAuth()
  const dialog = useRef<HTMLDialogElement>(null)
  const feedback = useRef<HTMLParagraphElement>(null)
  const inFlight = useRef<AbortController | null>(null)
  const [busy, setBusy] = useState(false)
  const [errors, setErrors] = useState<FieldErrors>({})
  const [message, setMessage] = useState('')
  const [needsRefresh, setNeedsRefresh] = useState(false)
  const goal = action.kind === 'create' ? undefined : action.goal
  const isDelete = action.kind === 'delete'

  useEffect(() => {
    const element = dialog.current
    element?.showModal()
    return () => {
      inFlight.current?.abort()
      element?.close()
    }
  }, [])

  useEffect(() => {
    if (busy) return
    const firstInvalid = fields.find((name) => errors[name])
    if (firstInvalid) dialog.current?.querySelector<HTMLElement>(`#goal-${firstInvalid}`)?.focus()
    else if (message) feedback.current?.focus()
  }, [errors, message, busy])

  function cancel() {
    if (inFlight.current || needsRefresh) return
    dialog.current?.close()
    onClose()
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (inFlight.current || needsRefresh) return
    setMessage('')
    setErrors({})

    const form = new FormData(event.currentTarget)
    const rawMinutes = String(form.get('target_minutes') ?? '')
    const draft = {
      target_date: String(form.get('target_date') ?? ''),
      target_minutes: Number(rawMinutes),
      notes: String(form.get('notes') ?? '').trim(),
    }
    if (!isDelete) {
      const validation: FieldErrors = {}
      if (!isCalendarDate(draft.target_date)) validation.target_date = 'Hãy chọn ngày hợp lệ.'
      if (!/^\d+$/.test(rawMinutes) || !isGoalMinutes(draft.target_minutes)) {
        validation.target_minutes = 'Nhập số phút nguyên từ 5 đến 480.'
      }
      if (draft.notes.length > 255) validation.notes = 'Ghi chú tối đa 255 ký tự.'
      if (Object.keys(validation).length) {
        setErrors(validation)
        return
      }
    }

    const controller = new AbortController()
    inFlight.current = controller
    setBusy(true)
    try {
      if (isDelete && goal) await removeGoal(userId, goal.id, controller.signal)
      else await saveGoal(userId, goal?.id, draft, controller.signal)
      if (!controller.signal.aborted) onSuccess()
    } catch (error: unknown) {
      if (controller.signal.aborted) return
      const failure = isApiError(error) ? error : null
      if (failure?.status === 400 && isRecord(failure.details)) {
        const fieldErrors: FieldErrors = {}
        for (const name of fields) {
          const messages = failure.details[name]
          if (Array.isArray(messages) && typeof messages[0] === 'string') fieldErrors[name] = messages[0]
        }
        if (failure.code === 'duplicate_record') fieldErrors.target_date = 'Bạn đã có mục tiêu cho ngày này.'
        setErrors(fieldErrors)
        setMessage('Hãy kiểm tra dữ liệu trước khi lưu.')
      } else if (failure?.status === 401 || failure?.code === 'csrf_failed') {
        setMessage('Phiên cần được kiểm tra lại. Hãy thử lại sau khi kiểm tra phiên.')
        await retrySession({ background: true })
      } else if (failure?.status === 403) {
        setMessage('Bạn không có quyền thực hiện thao tác này.')
      } else if (failure?.status === 404) {
        setMessage('Mục tiêu không còn trong danh sách của bạn.')
        setNeedsRefresh(true)
      } else if (failure?.code === 'write_session_unverified') {
        setMessage('Chưa kết nối được để kiểm tra phiên. Hãy thử lại khi có kết nối.')
      } else if (failure?.kind === 'network' || failure?.kind === 'invalid-response' || (failure?.status ?? 0) >= 500) {
        setMessage('Chưa rõ thay đổi đã được lưu hay chưa. Hãy kiểm tra danh sách trước khi thao tác lại.')
        setNeedsRefresh(true)
      } else {
        setMessage('Không thể hoàn tất thao tác. Vui lòng thử lại.')
      }
    } finally {
      inFlight.current = null
      if (!controller.signal.aborted) setBusy(false)
    }
  }

  return (
    <dialog ref={dialog} className="goal-editor learning-panel" aria-labelledby="goal-editor-title" onCancel={(event) => {
      event.preventDefault()
      cancel()
    }}>
      <h2 id="goal-editor-title">{isDelete ? 'Xóa mục tiêu' : goal ? 'Sửa mục tiêu' : 'Thêm mục tiêu'}</h2>
      <form onSubmit={submit} onInput={(event) => {
        if (event.nativeEvent.isTrusted) reportSessionActivity(userId)
      }} aria-busy={busy} noValidate>
        {isDelete ? <p>Bạn muốn xóa mục tiêu ngày <strong>{goal?.target_date}</strong>?</p> : (
          <fieldset disabled={busy || needsRefresh}>
            {fields.map((name) => {
              const id = `goal-${name}`
              const props = {
                id, name, defaultValue: goal?.[name] ?? '', 'aria-invalid': Boolean(errors[name]),
                'aria-describedby': errors[name] ? `${id}-error` : undefined,
              }
              return (
                <div className="goal-editor__field" key={name}>
                  <label htmlFor={id}>{labels[name]}{name === 'target_minutes' && ' (5–480)'}</label>
                  {name === 'notes' ? <textarea {...props} maxLength={255} rows={3} /> : (
                    <input {...props} type={name === 'target_date' ? 'date' : 'number'} required
                      {...(name === 'target_minutes' ? { min: 5, max: 480, step: 1 } : { autoFocus: true })} />
                  )}
                  {errors[name] && <p id={`${id}-error`} role="alert">{errors[name]}</p>}
                </div>
              )
            })}
          </fieldset>
        )}
        {message && <p ref={feedback} tabIndex={-1} role="alert">{message}</p>}
        <div className="goal-editor__actions">
          {!needsRefresh && <button className="learning-action" type="button" disabled={busy} onClick={cancel} autoFocus={isDelete}>Hủy</button>}
          {needsRefresh ? <button className="learning-action" type="button" onClick={onRefresh}>Kiểm tra danh sách</button> : (
            <button className="learning-action" type="submit" disabled={busy}>
              {busy ? (isDelete ? 'Đang xóa…' : 'Đang lưu…') : (isDelete ? 'Xóa mục tiêu' : 'Lưu mục tiêu')}
            </button>
          )}
        </div>
      </form>
    </dialog>
  )
}
