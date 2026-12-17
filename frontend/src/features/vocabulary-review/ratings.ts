import { Brain, Check, RotateCcw, Zap } from 'lucide-react'

export const ratings = [
  { value: 'again', label: 'Again', hint: 'Chưa nhớ', icon: RotateCcw },
  { value: 'hard', label: 'Hard', hint: 'Khó nhớ', icon: Brain },
  { value: 'good', label: 'Good', hint: 'Nhớ được', icon: Check },
  { value: 'easy', label: 'Easy', hint: 'Dễ nhớ', icon: Zap },
] as const
