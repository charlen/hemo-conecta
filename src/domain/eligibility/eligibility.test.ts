import { describe, expect, it } from 'vitest'
import {
  applicableQuestions,
  evaluateAnswer,
  evaluateScreening,
  getQuestion,
  nextQuestion,
  previousQuestion,
  questions,
  screeningProgress,
  validateInput,
  type Answers,
  type QuestionId
} from './index'

const TODAY = '2026-12-01'

const evaluate = (id: QuestionId, answers: Answers) => evaluateAnswer(id, answers, TODAY)

/** A complete eligible male first-time donor. */
const eligibleMan: Answers = {
  sex: 'Masculino',
  age: 30,
  weight: 70,
  donatedBefore: false,
  flu: 'no',
  alcohol: false,
  poorSleep: false,
  dental: 'no',
  tattoo: false,
  surgery: false,
  transfusion: false,
  malariaTravel: false,
  permanentCondition: false
}

describe('question definitions', () => {
  it('has unique ids and a source for every rule', () => {
    const ids = questions.map((q) => q.id)
    expect(new Set(ids).size).toBe(ids.length)
    for (const q of questions) expect(q.source.length).toBeGreaterThan(10)
  })

  it('choice questions have options', () => {
    for (const q of questions.filter((q) => q.type === 'choice')) {
      expect(q.options?.length).toBeGreaterThanOrEqual(2)
    }
  })

  it('getQuestion throws for unknown ids', () => {
    expect(() => getQuestion('nope' as QuestionId)).toThrow()
  })
})

describe('sex', () => {
  it('is always eligible', () => {
    expect(evaluate('sex', { sex: 'Feminino' }).outcome).toBe('eligible')
  })
})

describe('age (16–69)', () => {
  it.each([
    [15, 'temporary'],
    [16, 'eligible'],
    [17, 'eligible'],
    [18, 'eligible'],
    [69, 'eligible'],
    [70, 'permanent']
  ] as const)('age %i → %s', (age, outcome) => {
    expect(evaluate('age', { age }).outcome).toBe(outcome)
  })

  it('informs (does not block) guardian authorization for 16 and 17', () => {
    expect(evaluate('age', { age: 16 }).notice).toMatch(/responsável legal/)
    expect(evaluate('age', { age: 17 }).notice).toMatch(/responsável legal/)
    expect(evaluate('age', { age: 18 }).notice).toBeUndefined()
  })

  it('under 16 has no return date (birthday unknown)', () => {
    expect(evaluate('age', { age: 15 }).returnDate).toBeUndefined()
  })
})

describe('weight (>= 50 kg)', () => {
  it.each([
    [49, 'temporary'],
    [49.9, 'temporary'],
    [50, 'eligible'],
    [50.1, 'eligible'],
    [120, 'eligible']
  ] as const)('%f kg → %s', (weight, outcome) => {
    expect(evaluate('weight', { weight }).outcome).toBe(outcome)
  })
})

describe('first donation and age 61–69', () => {
  it.each([
    [60, false, 'eligible'],
    [61, false, 'permanent'],
    [69, false, 'permanent'],
    [61, true, 'eligible'],
    [69, true, 'eligible'],
    [30, false, 'eligible']
  ] as const)('age %i, donated before %s → %s', (age, donatedBefore, outcome) => {
    expect(evaluate('donatedBefore', { age, donatedBefore }).outcome).toBe(outcome)
  })

  it('first-timers skip the last donation date', () => {
    const ids = applicableQuestions({ donatedBefore: false }).map((q) => q.id)
    expect(ids).not.toContain('lastDonationDate')
    expect(applicableQuestions({ donatedBefore: true }).map((q) => q.id)).toContain('lastDonationDate')
  })
})

describe('donation interval (men 60 / women 90 days)', () => {
  it('men: 59 days ago → temporary with return date; 60 days → eligible', () => {
    const r = evaluate('lastDonationDate', { sex: 'Masculino', lastDonationDate: '2026-10-03' })
    expect(r).toMatchObject({ outcome: 'temporary', returnDate: '2026-12-02' })
    expect(evaluate('lastDonationDate', { sex: 'Masculino', lastDonationDate: '2026-10-02' }).outcome).toBe('eligible')
  })

  it('women: 89 days ago → temporary; 90 days → eligible', () => {
    const r = evaluate('lastDonationDate', { sex: 'Feminino', lastDonationDate: '2026-09-03' })
    expect(r).toMatchObject({ outcome: 'temporary', returnDate: '2026-12-02' })
    expect(r.reason).toMatch(/90 dias/)
    expect(evaluate('lastDonationDate', { sex: 'Feminino', lastDonationDate: '2026-09-02' }).outcome).toBe('eligible')
  })

  it('donation today gives return date in 60 days for men', () => {
    expect(evaluate('lastDonationDate', { sex: 'Masculino', lastDonationDate: TODAY }).returnDate).toBe('2027-01-30')
  })
})

describe('flu / fever / covid', () => {
  it('no symptoms → eligible', () => {
    expect(evaluate('flu', { flu: 'no' }).outcome).toBe('eligible')
  })
  it('still symptomatic → temporary without date', () => {
    const r = evaluate('flu', { flu: 'symptomatic' })
    expect(r.outcome).toBe('temporary')
    expect(r.returnDate).toBeUndefined()
  })
  it('recovered → temporary, 10 days from today (conservative)', () => {
    expect(evaluate('flu', { flu: 'recovered' })).toMatchObject({ outcome: 'temporary', returnDate: '2026-12-11' })
  })
})

describe('same-day impediments', () => {
  it('alcohol in the last 12h → come tomorrow', () => {
    expect(evaluate('alcohol', { alcohol: true })).toMatchObject({ outcome: 'temporary', returnDate: '2026-12-02' })
    expect(evaluate('alcohol', { alcohol: false }).outcome).toBe('eligible')
  })
  it('slept less than 6h → come tomorrow', () => {
    expect(evaluate('poorSleep', { poorSleep: true })).toMatchObject({ outcome: 'temporary', returnDate: '2026-12-02' })
    expect(evaluate('poorSleep', { poorSleep: false }).outcome).toBe('eligible')
  })
  it('dental: simple → 1 day; invasive → 7 days; none → eligible', () => {
    expect(evaluate('dental', { dental: 'simple' })).toMatchObject({ outcome: 'temporary', returnDate: '2026-12-02' })
    expect(evaluate('dental', { dental: 'invasive' })).toMatchObject({ outcome: 'temporary', returnDate: '2026-12-08' })
    expect(evaluate('dental', { dental: 'no' }).outcome).toBe('eligible')
  })
})

describe('pregnancy, childbirth and breastfeeding (only Feminino)', () => {
  const femaleOnly: QuestionId[] = ['pregnant', 'recentBirth', 'birthDate', 'breastfeeding']

  it('are never asked to men', () => {
    const ids = applicableQuestions({ sex: 'Masculino' }).map((q) => q.id)
    for (const id of femaleOnly) expect(ids).not.toContain(id)
  })

  it('are asked to women; birth date and breastfeeding only after a recent birth', () => {
    expect(applicableQuestions({ sex: 'Feminino', recentBirth: 'no' }).map((q) => q.id)).toEqual(
      expect.not.arrayContaining(['birthDate', 'breastfeeding'])
    )
    expect(applicableQuestions({ sex: 'Feminino', recentBirth: 'vaginal' }).map((q) => q.id)).toEqual(
      expect.arrayContaining(femaleOnly)
    )
  })

  it('pregnant → temporary without date', () => {
    const r = evaluate('pregnant', { sex: 'Feminino', pregnant: true })
    expect(r.outcome).toBe('temporary')
    expect(r.returnDate).toBeUndefined()
    expect(evaluate('pregnant', { sex: 'Feminino', pregnant: false }).outcome).toBe('eligible')
  })

  it('vaginal birth: 90 days', () => {
    expect(evaluate('birthDate', { recentBirth: 'vaginal', birthDate: '2026-09-03' })).toMatchObject({
      outcome: 'temporary',
      returnDate: '2026-12-02'
    })
    expect(evaluate('birthDate', { recentBirth: 'vaginal', birthDate: '2026-09-02' }).outcome).toBe('eligible')
  })

  it('cesarean: 180 days', () => {
    expect(evaluate('birthDate', { recentBirth: 'cesarean', birthDate: '2026-06-05' })).toMatchObject({
      outcome: 'temporary',
      returnDate: '2026-12-02'
    })
    expect(evaluate('birthDate', { recentBirth: 'cesarean', birthDate: '2026-06-04' }).outcome).toBe('eligible')
  })

  it('breastfeeding: until the baby is 12 months old', () => {
    expect(evaluate('breastfeeding', { breastfeeding: true, birthDate: '2026-01-15' })).toMatchObject({
      outcome: 'temporary',
      returnDate: '2027-01-15'
    })
    expect(evaluate('breastfeeding', { breastfeeding: true, birthDate: '2025-12-01' }).outcome).toBe('eligible')
    expect(evaluate('breastfeeding', { breastfeeding: false, birthDate: '2026-11-01' }).outcome).toBe('eligible')
  })
})

describe('12/6-month windows with return date', () => {
  it('date questions only follow a "yes"', () => {
    const ids = applicableQuestions({ tattoo: false, surgery: false, transfusion: false }).map((q) => q.id)
    expect(ids).not.toContain('tattooDate')
    expect(ids).not.toContain('surgeryDate')
    expect(ids).not.toContain('transfusionDate')
  })

  it('tattoo/piercing: 12 months', () => {
    expect(evaluate('tattooDate', { tattoo: true, tattooDate: '2026-06-15' })).toMatchObject({
      outcome: 'temporary',
      returnDate: '2027-06-15'
    })
    expect(evaluate('tattooDate', { tattoo: true, tattooDate: '2025-12-02' }).returnDate).toBe('2026-12-02')
    expect(evaluate('tattooDate', { tattoo: true, tattooDate: '2025-12-01' }).outcome).toBe('eligible')
  })

  it('surgery: 6 months', () => {
    expect(evaluate('surgeryDate', { surgery: true, surgeryDate: '2026-06-02' })).toMatchObject({
      outcome: 'temporary',
      returnDate: '2026-12-02'
    })
    expect(evaluate('surgeryDate', { surgery: true, surgeryDate: '2026-06-01' }).outcome).toBe('eligible')
  })

  it('transfusion: 12 months', () => {
    expect(evaluate('transfusionDate', { transfusion: true, transfusionDate: '2026-03-10' })).toMatchObject({
      outcome: 'temporary',
      returnDate: '2027-03-10'
    })
    expect(evaluate('transfusionDate', { transfusion: true, transfusionDate: '2025-11-30' }).outcome).toBe('eligible')
  })

  it('the yes/no questions themselves do not interrupt', () => {
    expect(evaluate('tattoo', { tattoo: true }).outcome).toBe('eligible')
    expect(evaluate('surgery', { surgery: true }).outcome).toBe('eligible')
    expect(evaluate('transfusion', { transfusion: true }).outcome).toBe('eligible')
  })
})

describe('malaria travel', () => {
  it('→ temporary 30 days from today, asking to confirm with the hemocentro', () => {
    const r = evaluate('malariaTravel', { malariaTravel: true })
    expect(r).toMatchObject({ outcome: 'temporary', returnDate: '2026-12-31' })
    expect(r.reason).toMatch(/hemocentro/)
    expect(evaluate('malariaTravel', { malariaTravel: false }).outcome).toBe('eligible')
  })
})

describe('definitive impediments', () => {
  it('yes → permanent, no return date', () => {
    const r = evaluate('permanentCondition', { permanentCondition: true })
    expect(r.outcome).toBe('permanent')
    expect(r.returnDate).toBeUndefined()
    expect(evaluate('permanentCondition', { permanentCondition: false }).outcome).toBe('eligible')
  })

  it('never restates the sensitive condition in the message', () => {
    const r = evaluate('permanentCondition', { permanentCondition: true })
    expect(r.reason).not.toMatch(/hepatite|HIV|HTLV|Chagas|droga/i)
    expect(r.invitation).toBeUndefined()
  })
})

describe('invitation to help another way', () => {
  it('61+ first-timers: family and friends aged 16 to 60 can make their first donation', () => {
    const r = evaluate('donatedBefore', { age: 65, donatedBefore: false })
    expect(r.outcome).toBe('permanent')
    expect(r.invitation).toMatch(/16 a 60 anos/)
    expect(r.invitation).toMatch(/primeira doação/)
  })

  it('over 69: family and friends aged 16 to 69 can donate', () => {
    expect(evaluate('age', { age: 72 }).invitation).toMatch(/16 a 69 anos/)
  })

  it('rule messages are a single sentence for permanent outcomes', () => {
    for (const r of [
      evaluate('age', { age: 72 }),
      evaluate('donatedBefore', { age: 65, donatedBefore: false }),
      evaluate('permanentCondition', { permanentCondition: true })
    ]) {
      expect(r.reason.replace(/\.$/, '')).not.toMatch(/[.!?]/)
    }
  })
})

describe('evaluateScreening', () => {
  it('eligible man passes', () => {
    expect(evaluateScreening(eligibleMan, TODAY)).toMatchObject({ outcome: 'eligible', notices: [] })
  })

  it('stops at the first non-eligible answer', () => {
    const r = evaluateScreening({ ...eligibleMan, weight: 45, permanentCondition: true }, TODAY)
    expect(r).toMatchObject({ outcome: 'temporary', questionId: 'weight' })
  })

  it('collects notices for 17-year-olds', () => {
    expect(evaluateScreening({ ...eligibleMan, age: 17 }, TODAY).notices).toHaveLength(1)
  })

  it('ignores answers of questions that no longer apply', () => {
    const r = evaluateScreening({ ...eligibleMan, pregnant: true }, TODAY)
    expect(r.outcome).toBe('eligible')
  })
})

describe('navigation', () => {
  it('walks the applicable list', () => {
    expect(nextQuestion('sex', {})?.id).toBe('age')
    expect(nextQuestion('donatedBefore', { donatedBefore: false })?.id).toBe('flu')
    expect(nextQuestion('dental', { sex: 'Masculino' })?.id).toBe('tattoo')
    expect(nextQuestion('permanentCondition', {})).toBeUndefined()
    expect(previousQuestion('flu', { donatedBefore: false })?.id).toBe('donatedBefore')
    expect(previousQuestion('sex', {})).toBeUndefined()
  })

  it('women answer every question; first-time men answer fewer', () => {
    expect(applicableQuestions({ sex: 'Feminino' })).toHaveLength(questions.length)
    expect(applicableQuestions(eligibleMan).length).toBe(13)
  })
})

describe('screeningProgress', () => {
  it('starts at 0 and grows with the fixed question order', () => {
    expect(screeningProgress('sex')).toBe(0)
    expect(screeningProgress('age')).toBeCloseTo(1 / questions.length)
    expect(screeningProgress('permanentCondition')).toBeCloseTo((questions.length - 1) / questions.length)
  })

  it('never goes backward while walking forward, whatever the answers', () => {
    const paths: Answers[] = [eligibleMan, { ...eligibleMan, sex: 'Feminino', recentBirth: 'vaginal', tattoo: true }, {}]
    for (const answers of paths) {
      let id: QuestionId | undefined = 'sex'
      let last = -1
      while (id) {
        const p = screeningProgress(id)
        expect(p).toBeGreaterThan(last)
        expect(p).toBeLessThan(1)
        last = p
        id = nextQuestion(id, answers)?.id
      }
    }
  })

  it('does not depend on follow-up questions opening or closing', () => {
    // Answering "yes" to tattoo adds a follow-up question; progress keeps moving forward either way.
    const before = screeningProgress('tattoo')
    expect(screeningProgress(nextQuestion('tattoo', { tattoo: true })!.id)).toBeGreaterThan(before)
    expect(screeningProgress(nextQuestion('tattoo', { tattoo: false })!.id)).toBeGreaterThan(before)
  })
})

describe('validateInput', () => {
  it('requires an answer', () => {
    expect(validateInput(getQuestion('age'), undefined, TODAY)).not.toBeNull()
    expect(validateInput(getQuestion('age'), '', TODAY)).not.toBeNull()
  })

  it('numbers: range and integer', () => {
    expect(validateInput(getQuestion('age'), 30, TODAY)).toBeNull()
    expect(validateInput(getQuestion('age'), 30.5, TODAY)).toMatch(/inteiro/)
    expect(validateInput(getQuestion('age'), 0, TODAY)).not.toBeNull()
    expect(validateInput(getQuestion('weight'), 50.5, TODAY)).toBeNull()
    expect(validateInput(getQuestion('weight'), Number.NaN, TODAY)).not.toBeNull()
    expect(validateInput(getQuestion('weight'), 400, TODAY)).not.toBeNull()
  })

  it('dates: valid and not in the future', () => {
    expect(validateInput(getQuestion('tattooDate'), TODAY, TODAY)).toBeNull()
    expect(validateInput(getQuestion('tattooDate'), '2026-12-02', TODAY)).toMatch(/futuro/)
    expect(validateInput(getQuestion('tattooDate'), '2026-02-30', TODAY)).not.toBeNull()
  })

  it('choices: must be one of the options', () => {
    expect(validateInput(getQuestion('sex'), 'Feminino', TODAY)).toBeNull()
    expect(validateInput(getQuestion('alcohol'), false, TODAY)).toBeNull()
    expect(validateInput(getQuestion('sex'), 'Outro', TODAY)).not.toBeNull()
  })
})
