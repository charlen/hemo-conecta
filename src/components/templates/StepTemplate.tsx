import { ReactNode } from 'react'

type StepTemplateProps = {
  /** Omit step/total on pages outside the journey (e.g. opt-out): no counter, no bar. */
  step?: number
  total?: number
  title: string
  /**
   * Fraction (0 to 1) of the current step already done. When given, the bar advances
   * inside the step instead of jumping from one step to the next (Titan #932).
   */
  stepProgress?: number
  children: ReactNode
}

export function StepTemplate({ step, total, title, stepProgress, children }: StepTemplateProps) {
  const inJourney = step !== undefined && total !== undefined
  const done = !inJourney ? 0 : stepProgress === undefined ? step : step - 1 + Math.min(1, Math.max(0, stepProgress))
  const progress = inJourney ? Math.round(Math.min(100, Math.max(0, (done / total) * 100))) : 0
  return (
    <div className="flex flex-col gap-10">
      <div data-tour={inJourney ? 'progress' : undefined}>
        {inJourney && <p className="text-slate-600 text-xl md:text-2xl leading-relaxed mb-4">Passo {step} de {total}</p>}
        <h1 className="text-3xl md:text-4xl lg:text-5xl font-extrabold tracking-tight text-slate-900">{title}</h1>
        {inJourney && (
          <div
            role="progressbar"
            aria-label="Progresso"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={progress}
            className="w-full bg-slate-300 h-4 rounded-full mt-8 overflow-hidden"
          >
            <div className="h-4 rounded-full transition-all duration-500 bg-[#2563eb]" style={{ width: `${progress}%` }} />
          </div>
        )}
      </div>
      <div className="flex flex-col gap-10">
        {children}
      </div>
    </div>
  )
}
