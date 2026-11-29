import { describe, expect, it } from 'vitest'
import { applicableQuestions, getQuestion, toIsoDate } from '../domain/eligibility'
import { HEURISTIC_NUMBERS, HEURISTICS, stepsByHeuristic, TOUR_STEPS } from './tourSteps'
import { answersBefore, DEMO_CONTACT, demoAnswers, screenTarget } from './tourScreens'

/** Source of every component, read by Vite at test time (no Node APIs: the build typechecks tests). */
const SOURCES = import.meta.glob('../**/*.tsx', { query: '?raw', import: 'default', eager: true }) as Record<string, string>

/** Every `data-tour` id written in the components (string literals on lines with data-tour/tour=). */
function declaredTargets(): Set<string> {
  const ids = new Set<string>()
  for (const source of Object.values(SOURCES)) {
    for (const line of source.split('\n')) {
      if (!/data-tour=|\btour="/.test(line)) continue
      for (const match of line.matchAll(/["']([a-z0-9-]+)["']/g)) ids.add(match[1])
    }
  }
  return ids
}

const TODAY = toIsoDate(new Date('2026-12-01T12:00:00'))

describe('tour steps', () => {
  it('cover every one of the 10 heuristics, with the course names', () => {
    expect(HEURISTIC_NUMBERS).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10])
    expect(HEURISTICS[1]).toBe('Visibilidade do status do sistema')
    expect(HEURISTICS[9]).toBe('Ajudar os usuários a reconhecer, diagnosticar e se recuperar de erros')
    const index = stepsByHeuristic()
    for (const h of HEURISTIC_NUMBERS) expect(index[h].length, `heurística ${h}`).toBeGreaterThanOrEqual(2)
    expect(Object.values(index).flat()).toHaveLength(TOUR_STEPS.length)
  })

  it('have unique ids and complete pt-BR texts', () => {
    expect(new Set(TOUR_STEPS.map((s) => s.id)).size).toBe(TOUR_STEPS.length)
    for (const step of TOUR_STEPS) {
      for (const field of [step.title, step.ux, step.technical, step.how]) expect(field.trim().length, step.id).toBeGreaterThan(10)
      // The technical note points to the code: a file name or a function.
      expect(step.technical, step.id).toMatch(/\.tsx?|\(\)/)
    }
  })

  it('target elements that exist in the source', () => {
    expect(Object.keys(SOURCES).length).toBeGreaterThan(20)
    const declared = declaredTargets()
    for (const step of TOUR_STEPS) {
      expect(declared.has(step.target), `${step.id}: data-tour="${step.target}"`).toBe(true)
      if (step.fallbackTarget) expect(declared.has(step.fallbackTarget), step.fallbackTarget).toBe(true)
    }
  })

  it('resolve every screen to a route and a valid flow state', () => {
    for (const step of TOUR_STEPS) {
      const target = screenTarget(step.screen, TODAY)
      expect(['#/', '#/sair', '#/ajuda']).toContain(target.hash)
      if (step.screen.kind === 'question') {
        const { state } = target.flow!
        expect(state.resume).toBe(step.screen.questionId)
        // The question must be reachable with the demo answers.
        expect(applicableQuestions(state.answers).map((q) => q.id)).toContain(step.screen.questionId)
        getQuestion(step.screen.questionId)
      }
    }
  })
})

describe('tour demo answers', () => {
  it('reach the form with two deferrals and never a permanent condition', () => {
    const { flow } = screenTarget({ kind: 'form' }, TODAY)
    expect(flow!.step).toBe(2)
    expect(flow!.state.deferrals.map((d) => d.questionId)).toEqual(['lastDonationDate', 'tattooDate'])
    expect(flow!.state.availableFrom).toBeDefined()
    expect(flow!.state.answers.permanentCondition).toBe(false)
    expect(flow!.state.nome).toBe(DEMO_CONTACT.nome)
  })

  it('stop before the target question', () => {
    const before = answersBefore('tattoo', demoAnswers(TODAY))
    expect(before).toHaveProperty('recentBirth', 'no')
    expect(before).not.toHaveProperty('tattoo')
  })

  it('success is always simulated and the invalid form has a short phone', () => {
    expect(screenTarget({ kind: 'success' }, TODAY).flow!.state.registered).toEqual({ id: 'apresentacao', simulated: true })
    const invalid = screenTarget({ kind: 'form', contact: 'invalid' }, TODAY).flow!.state
    expect(invalid.telefone).toBe('(81) 9888')
    expect(invalid.entry?.validateContact).toBe(true)
  })

  it('interruption uses a weight under 50 kg', () => {
    const { state } = screenTarget({ kind: 'interruption' }, TODAY).flow!
    expect(state.answers.weight).toBe(45)
    expect(state.entry?.interrupt).toBe(true)
  })
})
