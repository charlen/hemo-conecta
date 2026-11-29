import { createContext, ReactNode, useState } from 'react'
import type { Answers, Deferral, IsoDate } from '../domain/eligibility'
import type { BloodType } from '../services/donorApi'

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
  registered?: { id: string }
}

export type FlowContextType = {
  state: TriagemState
  updateTriagem: (patch: Partial<TriagemState>) => void
  nextStep: () => void
  prevStep: () => void
  goToStep: (step: number) => void
  step: number
}

const FlowContext = createContext<FlowContextType | undefined>(undefined)

const initialState: TriagemState = {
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

  const updateTriagem = (patch: Partial<TriagemState>) => {
    setState(s => ({ ...s, ...patch }))
  }

  const nextStep = () => setStep(s => s + 1)
  const prevStep = () => setStep(s => Math.max(0, s - 1))
  const goToStep = (step: number) => setStep(step)

  return (
    <FlowContext.Provider value={{ state, updateTriagem, nextStep, prevStep, goToStep, step }}>
      {children}
    </FlowContext.Provider>
  )
}

export { FlowContext }
