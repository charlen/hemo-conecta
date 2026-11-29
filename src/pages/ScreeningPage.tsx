import { useEffect, useRef, useState } from 'react'
import { useFlow } from '../hooks/useFlow'
import { HeroPageTemplate } from '../components/templates/HeroPageTemplate'
import { Button } from '../components/atoms/Button'
import { ButtonRow } from '../components/molecules/ButtonRow'
import { ScreeningQuestion } from '../components/organisms/ScreeningQuestion'
import { ScreeningInterruption } from '../components/organisms/ScreeningInterruption'
import { track } from '../services/metrics'
import {
  applicableQuestions,
  evaluateAnswer,
  evaluateScreening,
  getQuestion,
  interrupts,
  nextQuestion,
  previousQuestion,
  questions,
  screeningProgress,
  toIsoDate,
  validateInput,
  type Answers,
  type Evaluation,
  type Question,
  type QuestionId
} from '../domain/eligibility'

/** Converts the stored answer into the draft shown by the input. */
function toDraft(question: Question, answers: Answers): unknown {
  const value = answers[question.id]
  if (value === undefined) return undefined
  return question.type === 'number' ? String(value).replace('.', ',') : value
}

/** Converts the draft into the typed answer value. */
function fromDraft(question: Question, draft: unknown): unknown {
  if (question.type === 'number') {
    if (typeof draft !== 'string' || draft.trim() === '') return undefined
    return Number(draft.trim().replace(',', '.'))
  }
  return draft
}

export function ScreeningPage() {
  const { state, updateTriagem, prevStep, nextStep, goToStep } = useFlow()
  const [today] = useState(() => toIsoDate(new Date()))
  const [answers, setAnswers] = useState<Answers>(state.answers)
  const [currentId, setCurrentId] = useState<QuestionId>(questions[0].id)
  const [draft, setDraft] = useState<unknown>(() => toDraft(questions[0], state.answers))
  const [error, setError] = useState<string | null>(null)
  const [interruption, setInterruption] = useState<Evaluation | null>(null)
  const headingRef = useRef<HTMLHeadingElement>(null)
  const firstRender = useRef(true)

  const question = getQuestion(currentId)
  // Questions before the current one are already answered, so this number never changes
  // for a given question. No total is shown: it would change as answers open or skip
  // follow-up questions ("1 de 21" then "2 de 17"). The bar shows how much is left (Titan #931).
  const position = applicableQuestions(answers).findIndex((q) => q.id === currentId) + 1
  const stepProgress = screeningProgress(currentId)

  // Funnel (Titan #817): count each question number once per visit to the screening.
  const reached = useRef(new Set<number>())
  useEffect(() => {
    if (reached.current.has(position)) return
    reached.current.add(position)
    track('triage_question', position)
  }, [position])

  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false
      return
    }
    if (!interruption) headingRef.current?.focus()
  }, [currentId, interruption])

  const goTo = (target: Question, from: Answers) => {
    setCurrentId(target.id)
    setDraft(toDraft(target, from))
    setError(null)
  }

  // Live, non-blocking notice for the current draft (e.g. guardian authorization at 16–17).
  const draftValue = fromDraft(question, draft)
  const liveNotice =
    validateInput(question, draftValue, today) === null
      ? evaluateAnswer(currentId, { ...answers, [currentId]: draftValue }, today).notice
      : undefined

  const handleContinue = () => {
    const value = fromDraft(question, draft)
    const validation = validateInput(question, value, today)
    if (validation) {
      setError(validation)
      return
    }
    const updated = { ...answers, [currentId]: value } as Answers
    setAnswers(updated)
    const evaluation = evaluateAnswer(currentId, updated, today)
    // Deferrals (a date to wait for) do not stop the journey: they are collected and shown
    // on the registration form. Only under 16, under 50 kg and permanent outcomes interrupt (Titan #936).
    if (interrupts(evaluation.outcome)) {
      track(evaluation.outcome === 'permanent' ? 'permanent' : 'temporary')
      setInterruption(evaluation)
      return
    }
    const next = nextQuestion(currentId, updated)
    if (next) {
      goTo(next, updated)
      return
    }
    const result = evaluateScreening(updated, today)
    if (result.deferrals.length > 0) track('deferred')
    updateTriagem({
      answers: updated,
      notices: result.notices,
      deferrals: result.deferrals,
      availableFrom: result.availableFrom,
      availabilityNote: result.availabilityNote
    })
    nextStep()
  }

  const handleBack = () => {
    const previous = previousQuestion(currentId, answers)
    if (previous) goTo(previous, answers)
    else prevStep()
  }

  const handleRestart = () => {
    updateTriagem({ answers: {}, notices: [], deferrals: [], availableFrom: undefined, availabilityNote: undefined })
    goToStep(0)
  }

  if (interruption) {
    return (
      <HeroPageTemplate
        step={2}
        total={3}
        stepProgress={stepProgress}
        title="Você ainda pode salvar vidas"
        subtitle="Obrigado por responder com sinceridade"
      >
        <ScreeningInterruption
          evaluation={interruption}
          onReview={() => {
            setInterruption(null)
            setError(null)
          }}
          onRestart={handleRestart}
        />
      </HeroPageTemplate>
    )
  }

  return (
    <HeroPageTemplate step={2} total={3} stepProgress={stepProgress} title="Triagem" subtitle="Responda com calma, uma pergunta por vez">
      <div className="space-y-8 h-full flex flex-col flex-1">
        <p className="text-slate-600 text-xl">
          Pergunta {position}
        </p>
        <form
          noValidate
          className="space-y-8 flex flex-col flex-1"
          onSubmit={(e) => {
            e.preventDefault()
            handleContinue()
          }}
        >
          <ScreeningQuestion
            ref={headingRef}
            question={question}
            value={draft}
            onChange={(value) => {
              setDraft(value)
              setError(null)
            }}
            error={error}
            notice={liveNotice}
            today={today}
          />
          <ButtonRow>
            <Button type="button" variant="secondary" onClick={handleBack}>Voltar</Button>
            <Button type="submit" variant="primary" disabled={draft === undefined || draft === ''}>Continuar</Button>
          </ButtonRow>
        </form>
      </div>
    </HeroPageTemplate>
  )
}
