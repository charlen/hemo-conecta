import type { IsoDate } from './dates'

export type Sex = 'Masculino' | 'Feminino'
export type BirthAnswer = 'no' | 'vaginal' | 'cesarean'

/** All answers collected by the screening. Every field is optional while the flow is in progress. */
export type Answers = Partial<{
  sex: Sex
  age: number
  weight: number
  donatedBefore: boolean
  lastDonationDate: IsoDate
  pregnant: boolean
  recentBirth: BirthAnswer
  birthDate: IsoDate
  breastfeeding: boolean
  tattoo: boolean
  tattooDate: IsoDate
  surgery: boolean
  surgeryDate: IsoDate
  transfusion: boolean
  transfusionDate: IsoDate
  malariaTravel: boolean
  permanentCondition: boolean
}>

export type QuestionId = keyof Answers

/**
 * Result of one answer (Titan #936):
 * - `eligible`: nothing to wait for.
 * - `deferred`: the person can donate later. The journey goes on to the registration form,
 *   which shows from when the person is available (`availableFrom`) and why.
 * - `temporary`: the journey stops for now, without registration (under 16, under 50 kg:
 *   no date can be known and there is nothing the blood center could schedule).
 * - `permanent`: the journey ends without registration (70+, 61+ first-timer, permanent condition).
 */
export type Outcome = 'eligible' | 'deferred' | 'temporary' | 'permanent'

export type Evaluation = {
  outcome: Outcome
  /** Empathetic explanation shown to the donor (pt-BR). Empty when eligible without remarks. */
  reason: string
  /** Short name of the deferral shown on the registration form (e.g. "Intervalo entre doações"). */
  title?: string
  /** First day (ISO) from which the person may donate. Only for dated deferrals. */
  availableFrom?: IsoDate
  /** Availability text for deferrals without a date (pregnancy). */
  availabilityNote?: string
  /** Non-blocking information for eligible answers (e.g. guardian authorization for 16–17). */
  notice?: string
  /**
   * Invitation to help another way, shown on the interruption screen instead of the
   * default one (e.g. 61+ first-timers: family and friends aged 16 to 60 can donate).
   */
  invitation?: string
}

/** One reason to wait, accumulated along the screening instead of interrupting it. */
export type Deferral = {
  questionId: QuestionId
  title: string
  reason: string
  /** Undefined for open-ended deferrals (pregnancy); see `availabilityNote`. */
  availableFrom?: IsoDate
  availabilityNote?: string
}

export type ChoiceOption = { value: string | boolean; label: string }

export type QuestionType = 'choice' | 'number' | 'date'

export type Question = {
  id: QuestionId
  /** Question text (pt-BR). */
  text: string
  /** Optional helper text below the question (pt-BR). */
  help?: string
  /** Short name shown in the answer summary on the registration form (Titan #948). */
  summaryLabel: string
  /**
   * "Por que perguntamos isso?" (Nielsen heuristic 10, Titan #948): one or two plain pt-BR
   * sentences on why the question matters; the source comes from `source`.
   */
  why: string
  type: QuestionType
  options?: ChoiceOption[]
  /** Accessible label for number/date inputs. */
  inputLabel?: string
  unit?: string
  min?: number
  max?: number
  integer?: boolean
  /**
   * Whether the question applies given earlier answers. Questions are shown unless
   * a previous answer rules them out.
   */
  appliesTo?: (answers: Answers) => boolean
  /** Short note on the regulatory source of the rule. */
  source: string
  evaluate: (answers: Answers, today: IsoDate) => Evaluation
}
