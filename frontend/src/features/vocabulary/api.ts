import { ApiError } from '../../shared/api/errors'
import { isNonNegativeInteger, isRecord, readLearningData } from '../learning-data/api'
import { notifyLearningChange } from '../learning-data/learningChanges'
import { writeWithSession } from '../auth/session'
import { setVocabularyFilters } from './filters'
import type { VocabularyFilters } from './filters'

export interface VocabularyDraft {
  word: string
  meaning: string
  translation: string
  part_of_speech: string
  example_sentence: string
  mastery_level: string
  notes: string
}

export interface VocabularyEntry extends VocabularyDraft {
  id: string
}

interface VocabularyPage {
  count: number
  hasNext: boolean
  hasPrevious: boolean
  entries: VocabularyEntry[]
}

function isVocabularyEntry(value: unknown): value is VocabularyEntry {
  return isRecord(value) && typeof value.id === 'string' && value.id.length > 0
    && typeof value.word === 'string' && typeof value.meaning === 'string'
    && typeof value.translation === 'string' && typeof value.part_of_speech === 'string'
    && typeof value.example_sentence === 'string' && typeof value.mastery_level === 'string'
    && typeof value.notes === 'string'
}

export async function saveVocabulary(userId: string, id: string | undefined, body: VocabularyDraft, signal: AbortSignal) {
  const response = await writeWithSession({
    userId, endpoint: id ? `vocabulary/${id}/` : 'vocabulary/',
    method: id ? 'PATCH' : 'POST', body, signal,
  })
  if (!isVocabularyEntry(response) || (id && response.id !== id)) {
    throw new ApiError({ kind: 'invalid-response', code: 'invalid_vocabulary_save' })
  }
  notifyLearningChange('word')
}

export async function removeVocabulary(userId: string, id: string, signal: AbortSignal) {
  const response = await writeWithSession({ userId, endpoint: `vocabulary/${id}/`, method: 'DELETE', signal })
    .finally(() => notifyLearningChange('delete-word'))
  if (response !== undefined) throw new ApiError({ kind: 'invalid-response', code: 'invalid_vocabulary_delete' })
}

function isPageLink(value: unknown): value is string | null {
  return value === null || (typeof value === 'string' && value.length > 0)
}

export async function fetchVocabularyPage(page: number, filters: VocabularyFilters, signal: AbortSignal): Promise<VocabularyPage> {
  const params = new URLSearchParams({ page: String(page), page_size: '20' })
  setVocabularyFilters(params, filters)
  const data = await readLearningData(`vocabulary/?${params}`, signal)
  if (!isRecord(data) || !isNonNegativeInteger(data.count)
    || !isPageLink(data.next) || !isPageLink(data.previous)
    || !Array.isArray(data.results) || !data.results.every(isVocabularyEntry)
    || data.results.length > data.count) {
    throw new ApiError({ kind: 'invalid-response', code: 'invalid_vocabulary_page' })
  }

  // Chỉ dựa vào sự tồn tại của các link phân trang. Request sau dùng endpoint nội bộ.
  return { count: data.count, hasNext: data.next !== null, hasPrevious: data.previous !== null, entries: data.results }
}
