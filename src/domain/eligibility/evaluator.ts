import { isBefore, isIsoDate, latestDate, type IsoDate } from './dates'
import { questions } from './questions'
import type { Answers, Deferral, Evaluation, Outcome, Question, QuestionId } from './types'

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

/**
 * Whether an outcome ends the journey without registration. Only `temporary` (under 16,
 * under 50 kg) and `permanent` do; `deferred` goes on to the registration form (Titan #936).
 */
export function interrupts(outcome: Outcome): boolean {
  return outcome === 'temporary' || outcome === 'permanent'
}

export type ScreeningResult = {
  /** `eligible`, `deferred` (registers with a date), or the interrupting `temporary`/`permanent`. */
  outcome: Outcome
  /** Explanation of the interruption; empty otherwise (deferrals carry their own reasons). */
  reason: string
  invitation?: string
  /** Question that interrupted the screening, when it was interrupted. */
  questionId?: QuestionId
  /** Every non-blocking notice collected along the way. */
  notices: string[]
  /** Every reason to wait, in screening order. */
  deferrals: Deferral[]
  /**
   * Latest date among the deferrals: the person can donate from this day on. Undefined when
   * there is no deferral or when one has no date (pregnancy), see `availabilityNote`.
   */
  availableFrom?: IsoDate
  /** Availability text when a deferral has no date (pregnancy). */
  availabilityNote?: string
}

/** Turns the deferrals into the availability shown on the registration form. */
export function summarizeDeferrals(deferrals: readonly Deferral[]): Pick<ScreeningResult, 'availableFrom' | 'availabilityNote'> {
  const openEnded = deferrals.find((d) => d.availableFrom === undefined)
  if (openEnded) return { availabilityNote: openEnded.availabilityNote }
  return { availableFrom: latestDate(deferrals.map((d) => d.availableFrom as IsoDate)) }
}

/**
 * Evaluates all applicable answered questions. Deferrals are accumulated (the person still
 * registers, available from the latest date); only `temporary` and `permanent` outcomes
 * stop the evaluation, at the first one found.
 */
export function evaluateScreening(answers: Answers, today: IsoDate): ScreeningResult {
  const notices: string[] = []
  const deferrals: Deferral[] = []
  for (const question of applicableQuestions(answers)) {
    if (answers[question.id] === undefined) continue
    const evaluation = question.evaluate(answers, today)
    if (interrupts(evaluation.outcome)) {
      return {
        outcome: evaluation.outcome,
        reason: evaluation.reason,
        invitation: evaluation.invitation,
        questionId: question.id,
        notices,
        deferrals
      }
    }
    if (evaluation.outcome === 'deferred') {
      deferrals.push({
        questionId: question.id,
        title: evaluation.title ?? '',
        reason: evaluation.reason,
        availableFrom: evaluation.availableFrom,
        availabilityNote: evaluation.availabilityNote
      })
    }
    if (evaluation.notice) notices.push(evaluation.notice)
  }
  if (deferrals.length === 0) return { outcome: 'eligible', reason: '', notices, deferrals }
  return { outcome: 'deferred', reason: '', notices, deferrals, ...summarizeDeferrals(deferrals) }
}

/**
 * Validates a raw input value for a question. Returns an error message (pt-BR) that says
 * what is wrong and how to fix it (Nielsen heuristic 9, Titan #948), or null when the value
 * is acceptable.
 */
export function validateInput(question: Question, value: unknown, today: IsoDate): string | null {
  if (value === undefined || value === null || value === '') {
    if (question.type === 'choice') return 'Nenhuma opção escolhida: toque em uma das opções acima para continuar.'
    if (question.type === 'date') return 'Data em branco: informe dia, mês e ano (se não lembrar o dia exato, use uma data aproximada).'
    return `Campo em branco: digite ${question.unit === 'kg' ? 'o seu peso em quilos, por exemplo 70' : 'a sua idade em anos, por exemplo 30'}.`
  }
  if (question.type === 'number') {
    const example = question.unit === 'kg' ? '70 ou 62,5' : '30'
    if (typeof value !== 'number' || !Number.isFinite(value)) return `Use só números, sem letras ou símbolos. Por exemplo: ${example}.`
    if (question.integer && !Number.isInteger(value)) return 'Informe um número inteiro, sem vírgula. Por exemplo: 30.'
    if ((question.min !== undefined && value < question.min) || (question.max !== undefined && value > question.max)) {
      return `O valor ${String(value).replace('.', ',')} está fora do esperado: informe um número entre ${question.min ?? 0} e ${question.max ?? ''}${question.unit ? ` ${question.unit}` : ''}.`
    }
    return null
  }
  if (question.type === 'date') {
    if (!isIsoDate(value)) return 'Data incompleta ou inexistente: confira o dia, o mês e o ano.'
    if (isBefore(today, value)) return 'A data está no futuro: informe uma data até hoje.'
    return null
  }
  const options = question.options ?? []
  return options.some((o) => o.value === value) ? null : 'Escolha uma das opções acima para continuar.'
}

/**
 * First applicable question without an answer after `currentId`, or undefined when every
 * remaining question is already answered. Used after "Alterar" in the answer summary
 * (Titan #948): the person only sees the questions the new answer opened.
 */
export function nextUnansweredQuestion(currentId: QuestionId, answers: Answers): Question | undefined {
  const list = applicableQuestions(answers)
  const index = list.findIndex((q) => q.id === currentId)
  return list.slice(index + 1).find((q) => answers[q.id] === undefined)
}

/** Last applicable question (where "Voltar" from the registration form lands). */
export function lastQuestion(answers: Answers): Question {
  const list = applicableQuestions(answers)
  return list[list.length - 1]
}
