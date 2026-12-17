import { createContext, useContext } from 'react'

import type { useLearningResource } from '../learning-data/useLearningResource'
import type { ReviewSummary } from './api'

type SummaryResource = ReturnType<typeof useLearningResource<ReviewSummary>>
export const ReviewSummaryContext = createContext<SummaryResource | null>(null)

export function useReviewSummary() {
  const resource = useContext(ReviewSummaryContext)
  if (!resource) throw new Error('Thiếu ReviewSummaryProvider cho trang học.')
  return resource
}
