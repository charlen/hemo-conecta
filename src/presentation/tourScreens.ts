import { initialState, type TriagemState } from '../contexts/FlowContext'
import {
  addDays,
  addMonths,
  applicableQuestions,
  evaluateScreening,
  type Answers,
  type IsoDate,
  type QuestionId
} from '../domain/eligibility'
import { HELP_HASH, OPT_OUT_HASH } from '../hooks/useHashRoute'
import type { TourScreen } from './tourSteps'

/** Fictitious contact used by the tour (never sent: submit is intercepted in presentation mode). */
export const DEMO_CONTACT = { nome: 'Maria Exemplo', cepCidade: '50030-230', telefone: '(81) 98888-7777' } as const

/**
 * Demo answer set: woman, 34, 62 kg, donated 30 days ago and got a tattoo 3 months ago
 * (two deferrals, so the form shows "Disponível a partir de" with two reasons).
 */
export function demoAnswers(today: IsoDate): Answers {
  return {
    sex: 'Feminino',
    age: 34,
    weight: 62,
    donatedBefore: true,
    lastDonationDate: addDays(today, -30),
    pregnant: false,
    recentBirth: 'no',
    tattoo: true,
    tattooDate: addMonths(today, -3),
    surgery: false,
    transfusion: false,
    malariaTravel: false,
    permanentCondition: false
  }
}

/** Answers of the questions shown before `questionId`, as if the person got there by hand. */
export function answersBefore(questionId: QuestionId, answers: Answers): Answers {
  const before: Answers = {}
  for (const question of applicableQuestions(answers)) {
    if (question.id === questionId) break
    Object.assign(before, { [question.id]: answers[question.id] })
  }
  return before
}

export type ScreenTarget = {
  /** Hash route of the screen ('#/' for the journey). */
  hash: string
  /** Flow state and step to install, or null to keep the current flow (help, #/sair). */
  flow: { state: TriagemState; step: number } | null
}

function formState(today: IsoDate, contact: 'empty' | 'filled' | 'invalid' = 'filled'): TriagemState {
  const answers = demoAnswers(today)
  const result = evaluateScreening(answers, today)
  const list = applicableQuestions(answers)
  return {
    ...initialState,
    answers,
    notices: result.notices,
    deferrals: result.deferrals,
    availableFrom: result.availableFrom,
    availabilityNote: result.availabilityNote,
    resume: list[list.length - 1].id,
    ...(contact === 'empty' ? {} : { ...DEMO_CONTACT }),
    ...(contact === 'invalid' ? { telefone: '(81) 9888' } : {})
  }
}

/** Pure: what the app must show for a tour screen. */
export function screenTarget(screen: TourScreen, today: IsoDate): ScreenTarget {
  switch (screen.kind) {
    case 'welcome':
      return { hash: '#/', flow: { state: initialState, step: 0 } }
    case 'question': {
      const all = demoAnswers(today)
      const answers = screen.editing ? all : answersBefore(screen.questionId, all)
      return {
        hash: '#/',
        flow: {
          state: {
            ...initialState,
            ...(screen.editing ? formState(today) : {}),
            answers,
            resume: screen.questionId,
            editing: Boolean(screen.editing),
            entry: { draft: screen.draft, showError: screen.showError, openWhy: screen.openWhy }
          },
          step: 1
        }
      }
    }
    case 'interruption': {
      const answers = { ...answersBefore('weight', demoAnswers(today)), weight: 45 }
      return { hash: '#/', flow: { state: { ...initialState, answers, resume: 'weight', entry: { interrupt: true } }, step: 1 } }
    }
    case 'form': {
      const state = formState(today, screen.contact)
      return {
        hash: '#/',
        flow: { state: { ...state, entry: { openSummary: screen.openSummary, validateContact: screen.contact === 'invalid' } }, step: 2 }
      }
    }
    case 'success':
      return { hash: '#/', flow: { state: { ...formState(today), registered: { id: 'apresentacao', simulated: true } }, step: 2 } }
    case 'optout':
      return { hash: OPT_OUT_HASH, flow: null }
    case 'help':
      return { hash: HELP_HASH, flow: null }
  }
}
