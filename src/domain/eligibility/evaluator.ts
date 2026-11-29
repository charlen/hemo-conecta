import { isBefore, isIsoDate, type IsoDate } from './dates'
import { questions } from './questions'
import type { Answers, Evaluation, Question, QuestionId } from './types'

export function getQuestion(id: QuestionId): Question {
  const question = questions.find((q) => q.id === id)
  if (!question) throw new Error(`Unknown question: ${id}`)
  return question
}

/** Questions that apply given the answers so far, in screening order. */
export function applicableQuestions(answers: Answers): Question[] {
  return questions.filter((q) => !q.appliesTo || q.appliesTo(answers))
}

/** Next applicable question after `currentId`, or undefined when the screening is over. */
export function nextQuestion(currentId: QuestionId, answers: Answers): Question | undefined {
  const list = applicableQuestions(answers)
  const index = list.findIndex((q) => q.id === currentId)
  return index === -1 ? undefined : list[index + 1]
}

/** Previous applicable question before `currentId`. */
export function previousQuestion(currentId: QuestionId, answers: Answers): Question | undefined {
  const list = applicableQuestions(answers)
  const index = list.findIndex((q) => q.id === currentId)
  return index > 0 ? list[index - 1] : undefined
}

/**
 * Fraction (0 to 1) of the screening already behind the person when `currentId` is on
 * screen. It is the position of the question in the full, fixed question order, so it
 * only grows while moving forward (skipped conditional questions make it jump ahead) and
 * only shrinks when going back. Unlike counting applicable questions, it never jumps
 * backwards when an answer opens or closes a follow-up question (Titan #931, #932).
 */
export function screeningProgress(currentId: QuestionId): number {
  const index = questions.findIndex((q) => q.id === currentId)
  return index === -1 ? 0 : index / questions.length
}

/** Evaluates the answer to one question (which must already be stored in `answers`). */
export function evaluateAnswer(id: QuestionId, answers: Answers, today: IsoDate): Evaluation {
  return getQuestion(id).evaluate(answers, today)
}

export type ScreeningResult = Evaluation & {
  /** Question that interrupted the screening, when not eligible. */
  questionId?: QuestionId
  /** Every non-blocking notice collected along the way. */
  notices: string[]
}

/** Evaluates all applicable answered questions; stops at the first non-eligible one. */
export function evaluateScreening(answers: Answers, today: IsoDate): ScreeningResult {
  const notices: string[] = []
  for (const question of applicableQuestions(answers)) {
    if (answers[question.id] === undefined) continue
    const evaluation = question.evaluate(answers, today)
    if (evaluation.outcome !== 'eligible') {
      return { ...evaluation, questionId: question.id, notices }
    }
    if (evaluation.notice) notices.push(evaluation.notice)
  }
  return { outcome: 'eligible', reason: '', notices }
}

/**
 * Validates a raw input value for a question. Returns an error message (pt-BR)
 * or null when the value is acceptable.
 */
export function validateInput(question: Question, value: unknown, today: IsoDate): string | null {
  if (value === undefined || value === null || value === '') return 'Responda para continuar.'
  if (question.type === 'number') {
    if (typeof value !== 'number' || !Number.isFinite(value)) return 'Informe um número.'
    if (question.integer && !Number.isInteger(value)) return 'Informe um número inteiro.'
    if (question.min !== undefined && value < question.min) return `Informe um valor a partir de ${question.min}.`
    if (question.max !== undefined && value > question.max) return `Informe um valor até ${question.max}.`
    return null
  }
  if (question.type === 'date') {
    if (!isIsoDate(value)) return 'Informe uma data válida.'
    if (isBefore(today, value)) return 'A data não pode estar no futuro.'
    return null
  }
  const options = question.options ?? []
  return options.some((o) => o.value === value) ? null : 'Escolha uma das opções.'
}
