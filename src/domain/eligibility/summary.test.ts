import { describe, expect, it } from 'vitest'
import {
  answerSummary,
  formatAnswer,
  getQuestion,
  lastQuestion,
  nextUnansweredQuestion,
  questions,
  sourceLabel,
  validateInput,
  type Answers
} from './index'

const TODAY = '2026-12-01'

describe('Por que perguntamos isso? (Titan #948)', () => {
  it('every question has a short summary label, a reason and a known source', () => {
    for (const q of questions) {
      expect(q.summaryLabel.length, q.id).toBeGreaterThan(2)
      expect(q.why.length, q.id).toBeGreaterThan(30)
      expect(q.why.length, q.id).toBeLessThan(240)
      expect(sourceLabel(q.source), q.id).toMatch(/Ministério da Saúde|Portaria de Consolidação/)
    }
  })

  it('expands the source abbreviations', () => {
    expect(sourceLabel('PC5/MS: 12 meses')).toBe('Portaria de Consolidação MS nº 5/2017, Anexo IV; Ministério da Saúde')
    expect(sourceLabel('MS: 6 meses')).toBe('Ministério da Saúde')
  })
})

describe('answer summary', () => {
  const answers: Answers = {
    sex: 'Masculino',
    age: 30,
    weight: 72.5,
    donatedBefore: true,
    lastDonationDate: '2026-10-15',
    tattoo: false,
    surgery: false,
    transfusion: false,
    malariaTravel: false,
    permanentCondition: false
  }

  it('formats each answer in pt-BR', () => {
    expect(formatAnswer(getQuestion('weight'), 72.5)).toBe('72,5 kg')
    expect(formatAnswer(getQuestion('age'), 30)).toBe('30 anos')
    expect(formatAnswer(getQuestion('lastDonationDate'), '2026-10-15')).toBe('15 de outubro de 2026')
    expect(formatAnswer(getQuestion('donatedBefore'), true)).toBe('Sim, já doei')
    expect(formatAnswer(getQuestion('tattoo'), undefined)).toBe('—')
  })

  it('lists only answered questions that still apply, in order', () => {
    const lines = answerSummary({ ...answers, pregnant: true })
    expect(lines.map((l) => l.questionId)).toEqual([
      'sex',
      'age',
      'weight',
      'donatedBefore',
      'lastDonationDate',
      'tattoo',
      'surgery',
      'transfusion',
      'malariaTravel',
      'permanentCondition'
    ])
    expect(lines[0]).toEqual({ questionId: 'sex', label: 'Sexo biológico', value: 'Masculino' })
  })

  it('after "Alterar", goes only to questions the new answer opened', () => {
    expect(nextUnansweredQuestion('age', answers)).toBeUndefined()
    const changed: Answers = { ...answers, tattoo: true }
    expect(nextUnansweredQuestion('tattoo', changed)?.id).toBe('tattooDate')
    expect(lastQuestion(answers).id).toBe('permanentCondition')
  })
})

describe('validateInput messages say what happened and how to fix (heuristic 9)', () => {
  it('number, date and choice', () => {
    expect(validateInput(getQuestion('age'), undefined, TODAY)).toMatch(/^Campo em branco: .*por exemplo 30/)
    expect(validateInput(getQuestion('age'), 200, TODAY)).toBe('O valor 200 está fora do esperado: informe um número entre 1 e 120 anos.')
    expect(validateInput(getQuestion('weight'), Number.NaN, TODAY)).toMatch(/Use só números.*62,5/)
    expect(validateInput(getQuestion('age'), 30.5, TODAY)).toMatch(/sem vírgula/)
    expect(validateInput(getQuestion('tattooDate'), '2026-02-30', TODAY)).toMatch(/confira o dia, o mês e o ano/)
    expect(validateInput(getQuestion('tattooDate'), '2026-12-02', TODAY)).toMatch(/até hoje/)
    expect(validateInput(getQuestion('sex'), undefined, TODAY)).toMatch(/toque em uma das opções/)
  })
})
