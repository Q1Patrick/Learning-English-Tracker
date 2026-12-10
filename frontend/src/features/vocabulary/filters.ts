export interface VocabularyFilters {
  search: string
  masteryLevel: string
  partOfSpeech: string
}

export const partOfSpeech = new Map([
  ['noun', 'Danh từ'], ['verb', 'Động từ'], ['adjective', 'Tính từ'],
  ['adverb', 'Trạng từ'], ['phrase', 'Cụm từ'], ['phrasal_verb', 'Cụm động từ'], ['other', 'Khác'],
])
export const mastery = new Map([
  ['new', 'Mới'], ['learning', 'Đang học'], ['familiar', 'Đã quen'], ['mastered', 'Đã thuộc'],
])

export const emptyVocabularyFilters: VocabularyFilters = { search: '', masteryLevel: '', partOfSpeech: '' }

export function readVocabularyFilters(search: string): VocabularyFilters {
  const params = new URLSearchParams(search)
  const masteryLevel = params.get('mastery_level') ?? ''
  const speech = params.get('part_of_speech') ?? ''
  return {
    search: params.get('search')?.trim() ?? '',
    masteryLevel: mastery.has(masteryLevel) ? masteryLevel : '',
    partOfSpeech: partOfSpeech.has(speech) ? speech : '',
  }
}

export function setVocabularyFilters(params: URLSearchParams, filters: VocabularyFilters): void {
  const values = [
    ['search', filters.search], ['mastery_level', filters.masteryLevel], ['part_of_speech', filters.partOfSpeech],
  ] as const
  for (const [key, value] of values) {
    if (value) params.set(key, value)
    else params.delete(key)
  }
}
