import { createContext, MutableRefObject, ReactNode, useCallback, useMemo, useRef, useState } from 'react'
import type { Answers, Deferral, IsoDate, QuestionId } from '../domain/eligibility'
import type { BloodType } from '../services/donorApi'

/**
 * One-shot hints for the screen that mounts next. Used by the presentation tour (Titan #948)
 * to open a screen in a given state (an error, a typed value, the answer summary open)
 * without clicking through it. Never set by the public flow.
 */
export type EntryHints = {
  /** Draft typed/selected in the current question (e.g. "200" to show a validation error). */
  draft?: string | boolean
  /** Shows the validation message of the draft right away. */
  showError?: boolean
  /** Opens the interruption screen for the answer of `resume`. */
  interrupt?: boolean
  /** Opens "Por que perguntamos isso?" on the current question. */
  openWhy?: boolean
  /** Opens "Suas respostas da triagem" on the registration form. */
  openSummary?: boolean
  /** Shows the client-side checks of the contact fields right away. */
  validateContact?: boolean
}

export type TriagemState = {
  answers: Answers
  /** Non-blocking notices collected during screening (e.g. guardian authorization). */
  notices: string[]
  /** Reasons to wait collected by the screening (Titan #936). Empty when eligible now. */
  deferrals: Deferral[]
  /** Latest return date among the deferrals: available to donate from this day on. */
  availableFrom?: IsoDate
  /** Availability text for deferrals without a date (pregnancy). */
  availabilityNote?: string
  nome?: string
  cepCidade?: string
  telefone?: string
  /** Optional blood type (Titan #815); undefined = "Não sei". */
  bloodType?: BloodType
  /** Set once the backend accepted the registration (Titan #857): the page shows the success state. */
  registered?: { id: string; simulated?: boolean }
  /** Question the screening opens on (remembered position, Titan #948). */
  resume?: QuestionId
  /** The person came from "Alterar" in the answer summary: go back to the form when done. */
  editing?: boolean
  entry?: EntryHints
}

export type FlowContextType = {
  state: TriagemState
  updateTriagem: (patch: Partial<TriagemState>) => void
  nextStep: () => void
  prevStep: () => void
  goToStep: (step: number) => void
  step: number
  /** Changes on `jump`/`restart`: the router remounts the current page with fresh local state. */
  mountKey: number
  /** Same as `mountKey`, readable in cleanups: a page left by `jump` must not write back its drafts. */
  mountKeyRef: MutableRefObject<number>
  /** Replaces the whole state and opens `step` (presentation tour, "Alterar"). */
  jump: (state: TriagemState, step: number) => void
  /** Clears every answer and typed data and goes back to the welcome page. */
  restart: () => void
}

const FlowContext = createContext<FlowContextType | undefined>(undefined)

export const initialState: TriagemState = {
  answers: {},
  notices: [],
  deferrals: [],
  availableFrom: undefined,
  availabilityNote: undefined,
  nome: undefined,
  cepCidade: undefined,
  telefone: undefined,
  bloodType: undefined
}

export function FlowProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<TriagemState>(initialState)
  const [step, setStep] = useState(0)
  const [mountKey, setMountKey] = useState(0)
  const mountKeyRef = useRef(0)

  const updateTriagem = useCallback((patch: Partial<TriagemState>) => {
    setState((s) => ({ ...s, ...patch }))
  }, [])
  const nextStep = useCallback(() => setStep((s) => s + 1), [])
  const prevStep = useCallback(() => setStep((s) => Math.max(0, s - 1)), [])
  const goToStep = useCallback((target: number) => setStep(target), [])
  const jump = useCallback((next: TriagemState, target: number) => {
    setState(next)
    setStep(target)
    mountKeyRef.current += 1
    setMountKey(mountKeyRef.current)
  }, [])
  const restart = useCallback(() => jump(initialState, 0), [jump])

  const value = useMemo(
    () => ({ state, updateTriagem, nextStep, prevStep, goToStep, step, mountKey, mountKeyRef, jump, restart }),
    [state, updateTriagem, nextStep, prevStep, goToStep, step, mountKey, jump, restart]
  )
  return <FlowContext.Provider value={value}>{children}</FlowContext.Provider>
}

export { FlowContext }
