import { KeyboardEvent as ReactKeyboardEvent, useEffect, useRef, useState } from 'react'
import { useFlow } from '../hooks/useFlow'
import { HeroPageTemplate } from '../components/templates/HeroPageTemplate'
import { Button, LinkButton } from '../components/atoms/Button'
import { ButtonRow } from '../components/molecules/ButtonRow'
import { ConfirmDialog } from '../components/molecules/ConfirmDialog'
import { HelpLink } from '../components/molecules/HelpLink'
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
  nextUnansweredQuestion,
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

/** Elements that handle Enter/digits themselves: the shortcuts stay out of their way. */
function isInteractive(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false
  return target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT', 'BUTTON', 'A', 'SUMMARY'].includes(target.tagName)
}

type Interruption = { evaluation: Evaluation; questionId: QuestionId }

export function ScreeningPage() {
  const { state, updateTriagem, prevStep, nextStep, restart } = useFlow()
  const [today] = useState(() => toIsoDate(new Date()))
  const [answers, setAnswers] = useState<Answers>(state.answers)
  // Remembered position (Titan #948): back from the form, "Alterar" or a page reload of the flow.
  const [currentId, setCurrentId] = useState<QuestionId>(() => state.resume ?? questions[0].id)
  const [draft, setDraft] = useState<unknown>(() =>
    state.entry?.draft !== undefined ? state.entry.draft : toDraft(getQuestion(state.resume ?? questions[0].id), state.answers)
  )
  const [error, setError] = useState<string | null>(() => {
    if (!state.entry?.showError) return null
    const q = getQuestion(state.resume ?? questions[0].id)
    return validateInput(q, fromDraft(q, state.entry.draft), toIsoDate(new Date()))
  })
  const [interruption, setInterruption] = useState<Interruption | null>(() => {
    if (!state.entry?.interrupt || !state.resume) return null
    return { evaluation: evaluateAnswer(state.resume, state.answers, toIsoDate(new Date())), questionId: state.resume }
  })
  const [confirmRestart, setConfirmRestart] = useState(false)
  const headingRef = useRef<HTMLHeadingElement>(null)
  const editing = Boolean(state.editing)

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

  // Focus on the question heading (also the first one): screen readers announce it and the
  // keyboard shortcuts work right away.
  useEffect(() => {
    if (!interruption) headingRef.current?.focus({ preventScroll: true })
  }, [currentId, interruption])

  const goTo = (target: Question, from: Answers) => {
    setCurrentId(target.id)
    setDraft(toDraft(target, from))
    setError(null)
    updateTriagem({ answers: from, resume: target.id, entry: undefined })
  }

  // Live, non-blocking notice for the current draft (e.g. guardian authorization at 16–17).
  const draftValue = fromDraft(question, draft)
  const liveNotice =
    validateInput(question, draftValue, today) === null
      ? evaluateAnswer(currentId, { ...answers, [currentId]: draftValue }, today).notice
      : undefined

  const finish = (updated: Answers) => {
    const result = evaluateScreening(updated, today)
    // After "Alterar", an earlier answer may now interrupt (e.g. age changed to 65 for a first-timer).
    if (interrupts(result.outcome) && result.questionId) {
      track(result.outcome === 'permanent' ? 'permanent' : 'temporary')
      setInterruption({ evaluation: { outcome: result.outcome, reason: result.reason, invitation: result.invitation }, questionId: result.questionId })
      return
    }
    if (result.deferrals.length > 0) track('deferred')
    updateTriagem({
      answers: updated,
      notices: result.notices,
      deferrals: result.deferrals,
      availableFrom: result.availableFrom,
      availabilityNote: result.availabilityNote,
      resume: currentId,
      editing: false,
      entry: undefined
    })
    nextStep()
  }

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
      updateTriagem({ answers: updated, resume: currentId })
      setInterruption({ evaluation, questionId: currentId })
      return
    }
    // Editing from the summary: only the questions the new answer opened, then back to the form.
    const next = editing ? nextUnansweredQuestion(currentId, updated) : nextQuestion(currentId, updated)
    if (next) {
      goTo(next, updated)
      return
    }
    finish(updated)
  }

  const handleBack = () => {
    const previous = previousQuestion(currentId, answers)
    if (previous) goTo(previous, answers)
    else prevStep()
  }

  const hasData = Object.keys(answers).length > 0 || (draft !== undefined && draft !== '')
  const requestRestart = () => {
    if (hasData) setConfirmRestart(true)
    else restart()
  }

  // Keyboard shortcuts (Nielsen heuristic 7, Titan #948): 1–9 pick an option, Enter continues.
  // Only while the focus is inside the question (WCAG 2.1.4: single-key shortcuts active on
  // focus), never in fields, buttons or links; the heading gets the focus on every question.
  const onQuestionKeyDown = (event: ReactKeyboardEvent<HTMLFormElement>) => {
    if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return
    if (isInteractive(event.target)) return
    if (question.type === 'choice' && /^[1-9]$/.test(event.key)) {
      const option = (question.options ?? [])[Number(event.key) - 1]
      if (!option) return
      event.preventDefault()
      setDraft(option.value)
      setError(null)
      return
    }
    if (event.key === 'Enter') {
      event.preventDefault()
      handleContinue()
    }
  }

  const restartDialog = (
    <ConfirmDialog
      open={confirmRestart}
      title="Recomeçar a triagem?"
      description="Todas as respostas serão apagadas e você volta para a página inicial. Esta ação não pode ser desfeita."
      confirmLabel="Sim, recomeçar"
      cancelLabel="Não, continuar daqui"
      onCancel={() => setConfirmRestart(false)}
      onConfirm={() => {
        setConfirmRestart(false)
        restart()
      }}
    />
  )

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
          evaluation={interruption.evaluation}
          onReview={() => {
            const target = getQuestion(interruption.questionId)
            setInterruption(null)
            setCurrentId(target.id)
            setDraft(toDraft(target, answers))
            setError(null)
            updateTriagem({ resume: target.id, entry: undefined })
          }}
          onRestart={restart}
        />
      </HeroPageTemplate>
    )
  }

  return (
    <HeroPageTemplate step={2} total={3} stepProgress={stepProgress} title="Triagem" subtitle="Responda com calma, uma pergunta por vez">
      <div className="space-y-8 h-full flex flex-col flex-1">
        <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2">
          <p className="text-slate-600 text-xl" data-tour="question-number">
            Pergunta {position}
          </p>
          <div className="flex items-center gap-4" data-tour="restart">
            <HelpLink />
            <LinkButton onClick={requestRestart}>Recomeçar</LinkButton>
          </div>
        </div>
        {editing && (
          <p role="status" data-testid="editing-notice" data-tour="editing-notice" className="text-xl text-[#1e3a8a] bg-[#dbeafe] border-2 border-[#2563eb] rounded-2xl p-5 leading-relaxed">
            Você está alterando uma resposta. Ao continuar, voltamos ao seu cadastro com as outras respostas guardadas.
          </p>
        )}
        <form
          noValidate
          onKeyDown={onQuestionKeyDown}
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
            whyOpen={state.entry?.openWhy}
          />
          <ButtonRow>
            <Button type="button" variant="secondary" onClick={handleBack} data-tour="back">Voltar</Button>
            <Button type="submit" variant="primary" disabled={draft === undefined || draft === ''} data-tour="continue">Continuar</Button>
          </ButtonRow>
        </form>
      </div>
      {restartDialog}
    </HeroPageTemplate>
  )
}
