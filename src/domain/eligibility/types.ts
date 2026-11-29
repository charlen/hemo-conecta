import type { IsoDate } from './dates'

export type Sex = 'Masculino' | 'Feminino'
export type FluAnswer = 'no' | 'symptomatic' | 'recovered'
export type DentalAnswer = 'no' | 'simple' | 'invasive'
export type BirthAnswer = 'no' | 'vaginal' | 'cesarean'

/** All answers collected by the screening. Every field is optional while the flow is in progress. */
export type Answers = Partial<{
  sex: Sex
  age: number
  weight: number
  donatedBefore: boolean
  lastDonationDate: IsoDate
  flu: FluAnswer
  alcohol: boolean
  poorSleep: boolean
  dental: DentalAnswer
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

export type Outcome = 'eligible' | 'temporary' | 'permanent'

export type Evaluation = {
  outcome: Outcome
  /** Empathetic explanation shown to the donor (pt-BR). Empty when eligible without remarks. */
  reason: string
  /** First day (ISO) from which the donor may donate again. Only for some temporary outcomes. */
  returnDate?: IsoDate
  /** Non-blocking information for eligible answers (e.g. guardian authorization for 16–17). */
  notice?: string
  /**
   * Invitation to help another way, shown on the interruption screen instead of the
   * default one (e.g. 61+ first-timers: family and friends aged 16 to 60 can donate).
   */
  invitation?: string
}

export type ChoiceOption = { value: string | boolean; label: string }

export type QuestionType = 'choice' | 'number' | 'date'

export type Question = {
  id: QuestionId
  /** Question text (pt-BR). */
  text: string
  /** Optional helper text below the question (pt-BR). */
  help?: string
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
