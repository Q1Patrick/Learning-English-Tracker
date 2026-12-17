import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { MouseEvent } from 'react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router'
import { BookOpen, Layers, Plus } from 'lucide-react'

import LoadingState from '../../shared/ui/LoadingState'
import PageBanner from '../../shared/ui/PageBanner'
import { protectedPaths } from '../auth/protected-routes'
import { useAuth } from '../auth/useAuth'
import LearningLoadError, { LearningRefreshStatus } from '../learning-data/LearningLoadError'
import { pageAddress, parsePage } from '../learning-data/pagination'
import { useLearningRevision } from '../learning-data/learningChanges'
import { useLearningResource } from '../learning-data/useLearningResource'
import { fetchVocabularyPage } from './api'
import type { VocabularyEntry } from './api'
import { emptyVocabularyFilters, mastery, partOfSpeech, readVocabularyFilters, setVocabularyFilters } from './filters'
import type { VocabularyFilters } from './filters'
import VocabularyEditor from './VocabularyEditor'
import type { VocabularyAction } from './VocabularyEditor'
import '../learning-data/learning-data.css'
import './vocabulary.css'

const number = new Intl.NumberFormat('vi-VN')

function VocabularyCard({ entry, openEditor, readOnly }: { entry: VocabularyEntry; openEditor: (action: VocabularyAction) => void; readOnly: boolean }) {
  return (
    <li className="learning-panel vocabulary-entry">
      <div className="vocabulary-entry__header">
        <div>
          <h2 lang="en">{entry.word}</h2>
          <p>{partOfSpeech.get(entry.part_of_speech) ?? entry.part_of_speech}</p>
        </div>
        <span className="vocabulary-entry__mastery" data-mastery={entry.mastery_level}>
          {mastery.get(entry.mastery_level) ?? entry.mastery_level}
        </span>
      </div>
      <dl>
        <div><dt>Nghĩa</dt><dd>{entry.meaning}</dd></div>
        {entry.translation.trim() && <div><dt>Bản dịch</dt><dd>{entry.translation}</dd></div>}
        {entry.example_sentence.trim() && <div><dt>Ví dụ</dt><dd lang="en">{entry.example_sentence}</dd></div>}
        {entry.notes.trim() && <div><dt>Ghi chú</dt><dd>{entry.notes}</dd></div>}
      </dl>
      <div className="vocabulary-entry__actions">
        <button type="button" className="learning-action" disabled={readOnly} aria-label={`Sửa ${entry.word}`} onClick={() => openEditor({ kind: 'edit', entry })}>Sửa</button>
        <button type="button" className="learning-action" disabled={readOnly} aria-label={`Xóa ${entry.word}`} onClick={() => openEditor({ kind: 'delete', entry })}>Xóa</button>
      </div>
    </li>
  )
}

function VocabularyList({ page, filters, userId, focusTitle }: {
  page: number
  filters: VocabularyFilters
  userId: string
  focusTitle: () => void
}) {
  const location = useLocation()
  const navigate = useNavigate()
  const [action, setAction] = useState<VocabularyAction | null>(null)
  const [notice, setNotice] = useState('')
  const load = useCallback((signal: AbortSignal) => fetchVocabularyPage(page, filters, signal), [page, filters])
  const revision = useLearningRevision('words')
  const { state, retry, reloadLatest } = useLearningResource(load, revision)

  function focusOnNavigation(event: MouseEvent<HTMLAnchorElement>) {
    if (event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey) focusTitle()
  }

  if (state.status === 'loading') return <LoadingState>Đang tải từ vựng…</LoadingState>
  if (state.status === 'error') {
    if (page > 1 && state.error?.status === 404 && state.error.code === 'not_found') {
      return (
        <div className="learning-panel learning-state">
          <p role="alert">Trang từ vựng này không còn tồn tại.</p>
          <Link className="learning-action" to={pageAddress(location, 1)} replace onClick={focusOnNavigation}>Về trang 1</Link>
        </div>
      )
    }
    return <LearningLoadError error={state.error} retry={() => { focusTitle(); retry() }} />
  }

  const { entries, count, hasNext, hasPrevious } = state.data
  const readOnly = state.status !== 'ready'
  const filtered = Boolean(filters.search || filters.masteryLevel || filters.partOfSpeech)

  function afterWrite() {
    setAction(null)
    if (action?.kind === 'create' && page > 1) {
      void navigate(pageAddress(location, 1))
      return
    }
    if (action?.kind === 'delete' && page > 1 && !hasNext && entries.length === 1) {
      void navigate(pageAddress(location, page - 1), { replace: true })
      return
    }
    setNotice(action?.kind === 'delete' ? 'Đã xóa từ.' : 'Đã lưu từ.')
    reloadLatest()
  }

  return (
    <>
      <LearningRefreshStatus state={state} retry={() => { focusTitle(); retry() }} />
      <div className="vocabulary-toolbar">
        <button type="button" className="learning-action learning-action--primary" disabled={readOnly}
          onClick={() => { setNotice(''); setAction({ kind: 'create' }) }}>
          <Plus size={18} aria-hidden="true" /> Thêm từ
        </button>
        <span className="learning-notice" role="status">{notice}</span>
      </div>
      <p className="vocabulary-summary" role="status">
        {number.format(count)} {filtered ? 'kết quả' : 'từ vựng'}{count > 0 && ` · Trang ${number.format(page)}`}
      </p>
      {count === 0 ? (
        <p className="learning-panel" role="status">
          {filtered ? 'Không tìm thấy từ vựng phù hợp. Hãy đổi từ khóa hoặc bộ lọc.' : 'Bạn chưa có từ vựng nào.'}
        </p>
      ) : (
        <>
          <ul className="vocabulary-list" role="list" aria-label="Danh sách từ vựng">
            {entries.map((entry) => <VocabularyCard key={entry.id} entry={entry} readOnly={readOnly} openEditor={(next) => { setNotice(''); setAction(next) }} />)}
          </ul>
          {(hasPrevious || hasNext) && (
            <nav className="vocabulary-pagination" aria-label="Phân trang từ vựng">
              {hasPrevious && page > 1 && (
                <Link className="learning-action" to={pageAddress(location, page - 1)} onClick={focusOnNavigation}>Trang trước</Link>
              )}
              {hasNext && (
                <Link className="learning-action" to={pageAddress(location, page + 1)} onClick={focusOnNavigation}>Trang sau</Link>
              )}
            </nav>
          )}
        </>
      )}
      {action && <VocabularyEditor action={action} userId={userId} onClose={() => setAction(null)}
        onSuccess={afterWrite} onRefresh={() => { setAction(null); reloadLatest() }} />}
    </>
  )
}

function VocabularyWorkspace({ userId, focusTitle }: { userId: string; focusTitle: () => void }) {
  const location = useLocation()
  const navigate = useNavigate()
  const filters = useMemo(() => readVocabularyFilters(location.search), [location.search])
  const [draft, setDraft] = useState<{ locationKey: string; value: string } | null>(null)
  const search = draft?.locationKey === location.key ? draft.value : filters.search
  const pending = search.trim() !== filters.search
  const { pathname, hash } = location

  const apply = useCallback((next: VocabularyFilters) => {
    if (next.search === filters.search && next.masteryLevel === filters.masteryLevel
      && next.partOfSpeech === filters.partOfSpeech) return
    const params = new URLSearchParams(location.search)
    setVocabularyFilters(params, next)
    params.delete('page')
    void navigate({ pathname, search: params.toString(), hash })
  }, [filters, pathname, location.search, hash, navigate])

  useEffect(() => {
    if (!pending) return
    const timer = window.setTimeout(() => apply({ ...filters, search: search.trim() }), 300)
    return () => window.clearTimeout(timer)
  }, [apply, filters, pending, search])

  const page = parsePage(location.search)
  if (page === null) return <Navigate replace to={pageAddress(location, 1)} />

  // Các request cũ bị hủy khi danh sách rời cây, cả khi đang đợi debounce.
  const resultKey = JSON.stringify([page, filters.search, filters.masteryLevel, filters.partOfSpeech])
  return (
    <>
      <form className="learning-panel vocabulary-filters" role="search" aria-label="Tìm từ vựng" onSubmit={(event) => {
        event.preventDefault()
        apply({ ...filters, search: search.trim() })
      }}>
        <label>
          Tìm kiếm
          <input type="search" name="search" value={search} placeholder="Từ, nghĩa hoặc ví dụ"
            onChange={(event) => setDraft({ locationKey: location.key, value: event.target.value })} />
        </label>
        <label>
          Mức ghi nhớ
          <select name="mastery_level" value={filters.masteryLevel} onChange={(event) => {
            apply({ ...filters, search: search.trim(), masteryLevel: event.target.value })
          }}>
            <option value="">Tất cả</option>
            {Array.from(mastery, ([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </label>
        <label>
          Loại từ
          <select name="part_of_speech" value={filters.partOfSpeech} onChange={(event) => {
            apply({ ...filters, search: search.trim(), partOfSpeech: event.target.value })
          }}>
            <option value="">Tất cả</option>
            {Array.from(partOfSpeech, ([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </label>
        {(search || filters.masteryLevel || filters.partOfSpeech) && (
          <button className="learning-action" type="button" onClick={() => {
            setDraft(null)
            apply(emptyVocabularyFilters)
          }}>Xóa bộ lọc</button>
        )}
      </form>
      {pending ? <LoadingState>Đang tìm từ vựng…</LoadingState> : (
        <VocabularyList key={resultKey} page={page} filters={filters} userId={userId} focusTitle={focusTitle} />
      )}
    </>
  )
}

export default function VocabularyPage() {
  const auth = useAuth()
  const heading = useRef<HTMLHeadingElement>(null)

  return (
    <section className="learning-page" aria-labelledby="vocabulary-title">
      <PageBanner id="vocabulary-title" title="Từ vựng" icon={BookOpen} headingRef={heading}
        description="Lưu từ, nghĩa và ví dụ. Từ mới sẽ đến hạn ôn vào ngày mai.">
        <Link className="tracker-button tracker-button--surface" to={protectedPaths.review}>
          <Layers size={18} aria-hidden="true" /> Ôn tập với Flashcard
        </Link>
      </PageBanner>
      {auth.status === 'authenticated' && (
        <VocabularyWorkspace key={auth.user.id} userId={auth.user.id} focusTitle={() => heading.current?.focus()} />
      )}
    </section>
  )
}
