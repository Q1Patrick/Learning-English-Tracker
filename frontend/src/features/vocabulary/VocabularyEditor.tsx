import { useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'

import { isApiError } from '../../shared/api/errors'
import { useAuth } from '../auth/useAuth'
import { isRecord } from '../learning-data/api'
import { removeVocabulary, saveVocabulary } from './api'
import type { VocabularyDraft, VocabularyEntry } from './api'
import { mastery, partOfSpeech } from './filters'

export type VocabularyAction = { kind: 'create' } | { kind: 'edit' | 'delete'; entry: VocabularyEntry }

const fields = [
  { name: 'word', label: 'Từ', max: 150, required: true },
  { name: 'meaning', label: 'Nghĩa', multiline: true, required: true },
  { name: 'translation', label: 'Bản dịch', max: 255 },
  { name: 'part_of_speech', label: 'Loại từ', choices: partOfSpeech, defaultValue: 'other' },
  { name: 'example_sentence', label: 'Câu ví dụ', multiline: true },
  { name: 'mastery_level', label: 'Mức ghi nhớ', choices: mastery, defaultValue: 'new' },
  { name: 'notes', label: 'Ghi chú', multiline: true },
] as const

type FieldErrors = Partial<Record<keyof VocabularyDraft, string>>

function draftFrom(form: HTMLFormElement): VocabularyDraft {
  const data = new FormData(form)
  const value = (key: keyof VocabularyDraft) => String(data.get(key) ?? '').trim()
  return {
    word: value('word'), meaning: value('meaning'), translation: value('translation'),
    part_of_speech: value('part_of_speech'), example_sentence: value('example_sentence'),
    mastery_level: value('mastery_level'), notes: value('notes'),
  }
}

export default function VocabularyEditor({ action, userId, onClose, onRefresh, onSuccess }: {
  action: VocabularyAction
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
  const isDelete = action.kind === 'delete'
  const entry = action.kind === 'create' ? undefined : action.entry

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
    const firstInvalid = fields.find(({ name }) => errors[name])
    if (firstInvalid) dialog.current?.querySelector<HTMLElement>(`#vocabulary-edit-${firstInvalid.name}`)?.focus()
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
    const data = isDelete ? undefined : draftFrom(event.currentTarget)
    setMessage('')
    setErrors({})
    if (data && (!data.word || !data.meaning)) {
      setErrors({ word: data.word ? undefined : 'Hãy nhập từ.', meaning: data.meaning ? undefined : 'Hãy nhập nghĩa.' })
      return
    }

    const controller = new AbortController()
    inFlight.current = controller
    setBusy(true)
    try {
      if (isDelete && entry) await removeVocabulary(userId, entry.id, controller.signal)
      else if (data) await saveVocabulary(userId, entry?.id, data, controller.signal)
      if (!controller.signal.aborted) onSuccess()
    } catch (error: unknown) {
      if (controller.signal.aborted) return
      const failure = isApiError(error) ? error : null
      if (failure?.status === 400 && isRecord(failure.details)) {
        const details = failure.details
        const fieldErrors: FieldErrors = {}
        for (const { name } of fields) {
          const messages = details[name]
          if (Array.isArray(messages) && typeof messages[0] === 'string') fieldErrors[name] = messages[0]
        }
        if (failure.code === 'duplicate_record') fieldErrors.word = 'Từ này đã có trong danh sách.'
        setErrors(fieldErrors)
        setMessage('Hãy kiểm tra dữ liệu trước khi lưu.')
      } else if (failure?.status === 401 || failure?.code === 'csrf_failed') {
        setMessage('Phiên cần được kiểm tra lại. Hãy thử lại sau khi kiểm tra phiên.')
        await retrySession({ background: true })
      } else if (failure?.status === 403) {
        setMessage('Bạn không có quyền thực hiện thao tác này.')
      } else if (failure?.status === 404) {
        setMessage('Từ này không còn trong danh sách của bạn.')
        setNeedsRefresh(true)
      } else if (failure?.code === 'write_session_unverified') {
        setMessage('Chưa kết nối được để kiểm tra phiên. Hãy thử lưu lại khi có kết nối.')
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
    <dialog ref={dialog} className="vocabulary-editor" aria-labelledby="vocabulary-editor-title" onCancel={(event) => {
      event.preventDefault()
      cancel()
    }}>
      <h2 id="vocabulary-editor-title">{isDelete ? 'Xóa từ vựng' : entry ? 'Sửa từ vựng' : 'Thêm từ vựng'}</h2>
      <form onSubmit={submit} aria-busy={busy}>
        {isDelete ? <p>Bạn muốn xóa <strong lang="en">{entry?.word}</strong> khỏi danh sách?</p> : (
          <fieldset disabled={busy || needsRefresh}>
            {fields.map((field) => {
              const id = `vocabulary-edit-${field.name}`
              const error = errors[field.name]
              const props = {
                id, name: field.name, defaultValue: entry?.[field.name] ?? ('defaultValue' in field ? field.defaultValue : ''),
                'aria-invalid': Boolean(error), 'aria-describedby': error ? `${id}-error` : undefined,
                'aria-required': 'required' in field || undefined,
              }
              return (
                <div key={id} className="vocabulary-editor__field">
                  <label htmlFor={id}>{field.label}{'required' in field && ' (bắt buộc)'}</label>
                  {'choices' in field ? <select {...props}>
                    {Array.from(field.choices, ([value, label]) => <option key={value} value={value}>{label}</option>)}
                  </select> : 'multiline' in field ? <textarea {...props} rows={2} /> : (
                    <input {...props} maxLength={field.max} autoFocus={field.name === 'word'} />
                  )}
                  {error && <p id={`${id}-error`} role="alert">{error}</p>}
                </div>
              )
            })}
          </fieldset>
        )}
        {message && <p ref={feedback} tabIndex={-1} role="alert">{message}</p>}
        <div className="vocabulary-editor__actions">
          {!needsRefresh && <button className="learning-action" type="button" disabled={busy} onClick={cancel} autoFocus={isDelete}>Hủy</button>}
          {needsRefresh ? <button className="learning-action" type="button" onClick={onRefresh}>Kiểm tra danh sách</button> : (
            <button className={`learning-action ${isDelete ? 'vocabulary-editor__delete' : ''}`} type="submit" disabled={busy}>
              {busy ? (isDelete ? 'Đang xóa…' : 'Đang lưu…') : (isDelete ? 'Xóa từ' : 'Lưu từ')}
            </button>
          )}
        </div>
      </form>
    </dialog>
  )
}
