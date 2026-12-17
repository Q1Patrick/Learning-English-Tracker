import { ApiError } from '../../shared/api/errors'
import { writeWithSession } from '../auth/session'
import { isNonNegativeInteger, isRecord, readLearningData } from '../learning-data/api'
import { notifyLearningChange } from '../learning-data/learningChanges'

export const difficultyLabels = {
  beginner: 'Cơ bản',
  intermediate: 'Trung cấp',
  advanced: 'Nâng cao',
} as const

interface QuizSummary {
  id: string
  title: string
  description: string
  difficulty: keyof typeof difficultyLabels
}

export interface QuizListEntry extends QuizSummary {
  question_count: number
}

interface Choice {
  id: string
  text: string
}

interface Question {
  id: string
  text: string
  question_type: string
  choices: Choice[]
}

export interface Quiz extends QuizSummary {
  questions: Question[]
}

export interface QuizAttempt {
  id: string
  quiz_id: string | null
  quiz_title: string
  score: number
  correct_answers: number
  total_questions: number
  completed_at: string
}

interface AnswerResult {
  question_id: string
  question_text: string
  choice_text: string
  correct_choice_text: string
  explanation: string
  is_correct: boolean
}

interface QuizResult extends QuizAttempt {
  answers: AnswerResult[]
}

export interface QuizSubmission {
  key: string
  answers: { question_id: string; choice_id: string }[]
}

export interface QuizPage<T> {
  results: T[]
  hasNext: boolean
  hasPrevious: boolean
}

export function isQuizId(value: unknown): value is string {
  return typeof value === 'string' && /^[a-f\d]{8}-[a-f\d]{4}-[a-f\d]{4}-[a-f\d]{4}-[a-f\d]{12}$/i.test(value)
}

function invalidResponse() {
  return new ApiError({ kind: 'invalid-response', code: 'invalid_quiz_response' })
}

function isQuizSummary(value: unknown): value is QuizSummary & Record<string, unknown> {
  return isRecord(value) && isQuizId(value.id) && typeof value.title === 'string'
    && typeof value.description === 'string' && typeof value.difficulty === 'string'
    && Object.hasOwn(difficultyLabels, value.difficulty)
}

function isQuizListEntry(value: unknown): value is QuizListEntry {
  return isQuizSummary(value) && isNonNegativeInteger(value.question_count)
}

function isChoice(value: unknown): value is Choice {
  return isRecord(value) && isQuizId(value.id) && typeof value.text === 'string'
}

function isQuestion(value: unknown): value is Question {
  return isRecord(value) && isQuizId(value.id) && typeof value.text === 'string'
    && typeof value.question_type === 'string' && Array.isArray(value.choices) && value.choices.every(isChoice)
}

function isQuiz(value: unknown): value is Quiz {
  return isQuizSummary(value) && Array.isArray(value.questions) && value.questions.every(isQuestion)
}

function isAttempt(value: unknown): value is QuizAttempt & Record<string, unknown> {
  return isRecord(value) && isQuizId(value.id) && (value.quiz_id === null || isQuizId(value.quiz_id))
    && typeof value.quiz_title === 'string' && isNonNegativeInteger(value.score) && value.score <= 100
    && isNonNegativeInteger(value.correct_answers) && isNonNegativeInteger(value.total_questions)
    && value.correct_answers <= value.total_questions
    && typeof value.completed_at === 'string' && Number.isFinite(Date.parse(value.completed_at))
}

function isAnswerResult(value: unknown): value is AnswerResult {
  return isRecord(value) && isQuizId(value.question_id) && typeof value.question_text === 'string'
    && typeof value.choice_text === 'string' && typeof value.correct_choice_text === 'string'
    && typeof value.explanation === 'string' && typeof value.is_correct === 'boolean'
}

function isResult(value: unknown): value is QuizResult {
  return isAttempt(value) && Array.isArray(value.answers) && value.answers.every(isAnswerResult)
}

function unpack<T>(value: unknown, validate: (data: unknown) => data is T): T {
  if (!isRecord(value) || value.success !== true || !validate(value.data)) throw invalidResponse()
  return value.data
}

async function readPage<T>(
  endpoint: string,
  page: number,
  signal: AbortSignal,
  validate: (data: unknown) => data is T,
): Promise<QuizPage<T>> {
  const response = await readLearningData(`${endpoint}?page=${page}`, signal)
  if (!isRecord(response) || !isNonNegativeInteger(response.count) || !Array.isArray(response.results)
    || !response.results.every(validate)
    || (response.next !== null && typeof response.next !== 'string')
    || (response.previous !== null && typeof response.previous !== 'string')) throw invalidResponse()

  return { results: response.results, hasNext: response.next !== null, hasPrevious: response.previous !== null }
}

export function fetchQuizzes(page: number, signal: AbortSignal): Promise<QuizPage<QuizListEntry>> {
  return readPage('quizzes/', page, signal, isQuizListEntry)
}

export function fetchQuizHistory(page: number, signal: AbortSignal): Promise<QuizPage<QuizAttempt>> {
  return readPage('quizzes/attempts/', page, signal, isAttempt)
}

export async function fetchQuiz(id: string, signal: AbortSignal) {
  const quiz = unpack(await readLearningData(`quizzes/${id.toLowerCase()}/`, signal), isQuiz)
  if (quiz.id.toLowerCase() !== id.toLowerCase()) throw invalidResponse()
  return quiz
}

export async function fetchQuizResult(id: string, signal: AbortSignal) {
  const result = unpack(await readLearningData(`quizzes/attempts/${id.toLowerCase()}/`, signal), isResult)
  if (result.id.toLowerCase() !== id.toLowerCase()) throw invalidResponse()
  return result
}

export async function submitQuiz(userId: string, quizId: string, submission: QuizSubmission, signal: AbortSignal) {
  const response = unpack(await writeWithSession({
    userId,
    endpoint: `quizzes/${quizId}/submit/`,
    method: 'POST',
    body: { answers: submission.answers },
    idempotencyKey: submission.key,
    signal,
  }).finally(() => notifyLearningChange('quiz')), isResult)
  if (response.quiz_id !== quizId) throw invalidResponse()
  return response.id
}
