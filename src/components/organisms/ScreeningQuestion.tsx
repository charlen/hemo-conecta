import { forwardRef } from 'react'
import type { Question } from '../../domain/eligibility'

type ScreeningQuestionProps = {
  question: Question
  /** Current draft: option value for choices, raw text for number/date inputs. */
  value: unknown
  onChange: (value: unknown) => void
  error?: string | null
  notice?: string
  today: string
}

/*
 * Selected state must be obvious at a glance (Titan #930): thick primary border, tinted
 * background, bold dark-blue text and a filled check mark; unselected stays neutral with
 * an empty circle. Explicit hex values are used because Tailwind 4 does not generate the
 * `primary` color from tailwind.config.js. The same border width in both states avoids
 * layout shift.
 */
const optionBase =
  'flex items-center gap-4 min-h-[72px] w-full rounded-2xl border-[3px] px-5 py-4 text-xl text-left focus:outline-none focus-visible:ring-4 focus-visible:ring-blue-300'
const optionSelected = 'border-[#2563eb] bg-[#dbeafe] text-[#1e3a8a] font-bold shadow-md'
const optionIdle = 'border-slate-300 bg-white text-slate-800 font-semibold hover:border-slate-500 hover:bg-slate-50'

function OptionMark({ selected }: { selected: boolean }) {
  if (!selected) {
    return <span aria-hidden="true" className="shrink-0 h-8 w-8 rounded-full border-[3px] border-slate-400 bg-white" />
  }
  return (
    <span aria-hidden="true" className="shrink-0 h-8 w-8 rounded-full bg-[#2563eb] text-white flex items-center justify-center">
      <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth={3.5} strokeLinecap="round" strokeLinejoin="round">
        <path d="M5 12.5l4.5 4.5L19 7.5" />
      </svg>
    </span>
  )
}

/** One screening question: heading, optional help, and the matching input. */
export const ScreeningQuestion = forwardRef<HTMLHeadingElement, ScreeningQuestionProps>(function ScreeningQuestion(
  { question, value, onChange, error, notice, today },
  headingRef
) {
  const inputId = `q-${question.id}`
  const helpId = question.help ? `${inputId}-help` : undefined
  const errorId = error ? `${inputId}-error` : undefined
  const describedBy = [helpId, errorId].filter(Boolean).join(' ') || undefined
  const options = question.options ?? []

  return (
    <div className="space-y-6">
      <h3 ref={headingRef} tabIndex={-1} id={`${inputId}-title`} className="text-2xl md:text-3xl font-bold text-slate-900 leading-snug focus:outline-none">
        {question.text}
      </h3>
      {question.help && (
        <p id={helpId} className="text-xl text-slate-700 leading-relaxed">
          {question.help}
        </p>
      )}

      {question.type === 'choice' && (
        <div
          role="group"
          aria-labelledby={`${inputId}-title`}
          aria-describedby={describedBy}
          className={`grid gap-4 ${options.length === 2 ? 'grid-cols-1 sm:grid-cols-2' : 'grid-cols-1'}`}
        >
          {options.map((option) => {
            const selected = value === option.value
            return (
              <button
                key={String(option.value)}
                type="button"
                aria-pressed={selected}
                onClick={() => onChange(option.value)}
                data-selected={selected}
                className={`${optionBase} ${selected ? optionSelected : optionIdle}`}
              >
                <OptionMark selected={selected} />
                <span>{option.label}</span>
              </button>
            )
          })}
        </div>
      )}

      {question.type === 'number' && (
        <div className="space-y-2">
          <label htmlFor={inputId} className="block text-xl font-semibold text-slate-800">
            {question.inputLabel}
          </label>
          <div className="flex items-center gap-4">
            <input
              id={inputId}
              type="text"
              inputMode={question.integer ? 'numeric' : 'decimal'}
              autoComplete="off"
              value={typeof value === 'string' ? value : ''}
              onChange={(e) => onChange(e.target.value)}
              aria-invalid={Boolean(error)}
              aria-describedby={describedBy}
              className="w-full max-w-xs p-4 text-xl border-2 border-slate-400 rounded-2xl focus:border-[#2563eb] focus:outline-none"
            />
            {question.unit && <span className="text-xl text-slate-700">{question.unit}</span>}
          </div>
        </div>
      )}

      {question.type === 'date' && (
        <div className="space-y-2">
          <label htmlFor={inputId} className="block text-xl font-semibold text-slate-800">
            {question.inputLabel}
          </label>
          <input
            id={inputId}
            type="date"
            max={today}
            value={typeof value === 'string' ? value : ''}
            onChange={(e) => onChange(e.target.value)}
            aria-invalid={Boolean(error)}
            aria-describedby={describedBy}
            className="w-full max-w-xs p-4 text-xl border-2 border-slate-400 rounded-2xl bg-white focus:border-[#2563eb] focus:outline-none"
          />
        </div>
      )}

      {error && (
        <p id={errorId} role="alert" className="text-xl font-semibold text-red-700">
          {error}
        </p>
      )}

      <div aria-live="polite">
        {notice && (
          <p className="text-xl text-amber-900 bg-amber-50 border-2 border-amber-300 rounded-2xl p-5 leading-relaxed">
            <span className="font-bold">Importante: </span>
            {notice}
          </p>
        )}
      </div>
    </div>
  )
})
