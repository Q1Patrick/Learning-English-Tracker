import { useEffect, useState } from 'react'

type Change = 'word' | 'delete-word' | 'review' | 'notice' | 'quiz' | 'feedback' | 'goal' | 'study'
type Resource = 'words' | 'summary' | 'vocabularyStats' | 'quizHistory' | 'feedbackHistory'
  | 'dashboard' | 'goals' | 'goalProgress' | 'sessions'

const affected: Record<Resource, readonly Change[]> = {
  words: ['word', 'delete-word'],
  summary: ['review', 'delete-word', 'notice'],
  vocabularyStats: ['word', 'delete-word', 'review'],
  quizHistory: ['quiz'],
  feedbackHistory: ['feedback'],
  dashboard: ['quiz', 'goal', 'study'],
  goals: ['goal'],
  goalProgress: ['goal', 'study'],
  sessions: ['study'],
}

const listeners = new Set<(change: Change, local: boolean) => void>()
let channel: BroadcastChannel | null = null

function connect() {
  try {
    if (typeof BroadcastChannel !== 'function') return null
    const connection = new BroadcastChannel('learning-english-tracker-changes')
    connection.onmessage = ({ data }: MessageEvent<Change>) => {
      for (const listener of listeners) listener(data, false)
    }
    return connection
  } catch {
    // Storage policies may block BroadcastChannel. Route entry still reads fresh data.
    return null
  }
}

// Send only a change type. Each tab reloads through its own authenticated API client.
export function notifyLearningChange(change: Change) {
  for (const listener of listeners) listener(change, true)
  try {
    channel?.postMessage(change)
  } catch {
    // An unavailable tab channel cannot turn a saved server write into an error.
  }
}

export function useLearningRevision(resource: Resource) {
  const [revision, setRevision] = useState(0)
  useEffect(() => {
    if (!listeners.size) channel = connect()
    let dirty = false
    const refresh = () => {
      if (!dirty || document.visibilityState !== 'visible') return
      dirty = false
      setRevision((value) => value + 1)
    }
    const onChange = (change: Change, local: boolean) => {
      // Editors already reload their own lists. The shared bell remains mounted on every route.
      if ((local && resource !== 'summary') || !affected[resource].includes(change)) return
      if (resource === 'summary') {
        // The summary provider also refreshes when a hidden tab becomes visible.
        if (local || document.visibilityState === 'visible') setRevision((value) => value + 1)
        return
      }
      dirty = true
      refresh()
    }
    listeners.add(onChange)
    document.addEventListener('visibilitychange', refresh)
    return () => {
      listeners.delete(onChange)
      if (!listeners.size) {
        channel?.close()
        channel = null
      }
      document.removeEventListener('visibilitychange', refresh)
    }
  }, [resource])
  return revision
}
