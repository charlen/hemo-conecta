import { createContext, ReactNode, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { endPresentation, readPresentation, startPresentation } from './session'

export type PresentationContextType = {
  /** Presentation mode on (valid token verified in this tab and not expired). */
  active: boolean
  activate: (exp?: number) => void
  exit: () => void
  tourOpen: boolean
  /** Index in TOUR_STEPS shown by the tour. */
  stepIndex: number
  openTour: (stepIndex?: number) => void
  closeTour: () => void
  setStepIndex: (index: number) => void
}

const noop = () => {}

/** Outside the provider (public site, unit tests) the mode is simply off. */
const PresentationContext = createContext<PresentationContextType>({
  active: false,
  activate: noop,
  exit: noop,
  tourOpen: false,
  stepIndex: 0,
  openTour: noop,
  closeTour: noop,
  setStepIndex: noop
})

export function PresentationProvider({ children }: { children: ReactNode }) {
  const [active, setActive] = useState(() => readPresentation() !== null)
  const [tourOpen, setTourOpen] = useState(false)
  const [stepIndex, setStepIndex] = useState(0)

  // The session ends by itself at `exp` (checked every minute).
  useEffect(() => {
    if (!active) return
    const timer = window.setInterval(() => {
      if (readPresentation() === null) {
        setActive(false)
        setTourOpen(false)
      }
    }, 60_000)
    return () => window.clearInterval(timer)
  }, [active])

  const activate = useCallback((exp?: number) => {
    startPresentation(Date.now(), exp)
    setActive(true)
  }, [])
  const exit = useCallback(() => {
    endPresentation()
    setTourOpen(false)
    setActive(false)
  }, [])
  const openTour = useCallback((index?: number) => {
    if (index !== undefined) setStepIndex(index)
    setTourOpen(true)
  }, [])
  const closeTour = useCallback(() => setTourOpen(false), [])

  const value = useMemo(
    () => ({ active, activate, exit, tourOpen, stepIndex, openTour, closeTour, setStepIndex }),
    [active, activate, exit, tourOpen, stepIndex, openTour, closeTour]
  )
  return <PresentationContext.Provider value={value}>{children}</PresentationContext.Provider>
}

export function usePresentation(): PresentationContextType {
  return useContext(PresentationContext)
}
