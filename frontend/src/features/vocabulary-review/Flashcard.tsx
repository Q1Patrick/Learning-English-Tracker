import { useLayoutEffect, useRef } from 'react'
import { RotateCw } from 'lucide-react'

import { partOfSpeech } from '../vocabulary/filters'
import type { ReviewCard } from './api'

interface FlashcardProps {
  card: ReviewCard
  revealed: boolean
  locked: boolean
  onFlip: () => void
}

export default function Flashcard({ card, revealed, locked, onFlip }: FlashcardProps) {
  const button = useRef<HTMLButtonElement>(null)
  const category = partOfSpeech.get(card.part_of_speech) ?? card.part_of_speech

  useLayoutEffect(() => {
    button.current?.focus()
  }, [card.id])

  return (
    <button type="button" className="flashcard" ref={button} aria-expanded={revealed}
      disabled={locked} onClick={onFlip}>
      <span className="flashcard__inner">
        <span className="flashcard__face flashcard__front" aria-hidden={revealed}>
          {category && <span className="flashcard__category">{category}</span>}
          <strong lang="en" className="flashcard__word">{card.word}</strong>
          <span className="flashcard__hint"><RotateCw size={17} aria-hidden="true" /> Lật thẻ xem nghĩa</span>
        </span>
        <span className="flashcard__face flashcard__back" aria-hidden={!revealed}>
          {revealed && (
            <>
              <strong lang="en" className="flashcard__term">{card.word}</strong>
              <span className="flashcard__meaning"><b>Nghĩa</b>{card.meaning}</span>
              {card.translation.trim() && <span><b>Bản dịch</b>{card.translation}</span>}
              {card.example_sentence.trim() && <span><b>Ví dụ</b><em lang="en">{card.example_sentence}</em></span>}
              {card.notes.trim() && <span><b>Ghi chú</b>{card.notes}</span>}
              <span className="flashcard__hint"><RotateCw size={16} aria-hidden="true" /> Xem lại từ</span>
            </>
          )}
        </span>
      </span>
    </button>
  )
}
