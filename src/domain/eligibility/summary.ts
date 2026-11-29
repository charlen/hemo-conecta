import { formatDatePtBR, isIsoDate } from './dates'
import { applicableQuestions } from './evaluator'
import type { Answers, Question, QuestionId } from './types'

/** One line of the answer summary shown on the registration form (Titan #948). */
export type AnswerLine = {
  questionId: QuestionId
  label: string
  value: string
}

/** Human pt-BR text of an answer: option label, number with unit or date in pt-BR. */
export function formatAnswer(question: Question, value: unknown): string {
  if (value === undefined || value === null || value === '') return '—'
  if (question.type === 'choice') {
    const option = (question.options ?? []).find((o) => o.value === value)
    return option ? option.label : String(value)
  }
  if (question.type === 'date') return isIsoDate(value) ? formatDatePtBR(value) : String(value)
  const text = String(value).replace('.', ',')
  return question.unit ? `${text} ${question.unit}` : text
}

/** Answered questions that still apply, in screening order, ready to be listed. */
export function answerSummary(answers: Answers): AnswerLine[] {
  return applicableQuestions(answers)
    .filter((q) => answers[q.id] !== undefined)
    .map((q) => ({ questionId: q.id, label: q.summaryLabel, value: formatAnswer(q, answers[q.id]) }))
}

const SOURCE_NAMES: Record<string, string> = {
  PC5: 'Portaria de Consolidação MS nº 5/2017, Anexo IV',
  MS: 'Ministério da Saúde',
  ANVISA: 'ANVISA'
}

/** "PC5/MS: ..." → "Portaria de Consolidação MS nº 5/2017, Anexo IV; Ministério da Saúde". */
export function sourceLabel(source: string): string {
  const prefix = source.split(':')[0]
  const names = prefix
    .split('/')
    .map((part) => SOURCE_NAMES[part.trim()])
    .filter(Boolean)
  return names.length > 0 ? names.join('; ') : prefix
}
