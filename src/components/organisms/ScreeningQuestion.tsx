import { forwardRef } from 'react'
import { sourceLabel, type Question } from '../../domain/eligibility'
import { OptionButton } from '../atoms/OptionButton'

type ScreeningQuestionProps = {
  question: Question
  /** Current draft: option value for choices, raw text for number/date inputs. */
  value: unknown
  onChange: (value: unknown) => void
  error?: string | null
  notice?: string
  today: string
  /** Opens "Por que perguntamos isso?" (presentation tour). */
  whyOpen?: boolean
}

const fieldClass =
  'w-full max-w-xs p-4 text-xl border-2 rounded-2xl bg-white focus:border-[#2563eb] focus:outline-none focus-visible:ring-4 focus-visible:ring-[#1d4ed8] focus-visible:ring-offset-2'

/**
 * Keeps only what a number answer can hold (Nielsen heuristic 5, Titan #948): digits for
 * whole numbers, digits and one decimal comma for the weight.
 */
function sanitizeNumber(raw: string, integer: boolean | undefined): string {
  if (integer) return raw.replace(/\D/g, '').slice(0, 3)
  const cleaned = raw.replace('.', ',').replace(/[^\d,]/g, '')
  const [whole, ...rest] = cleaned.split(',')
  const decimals = rest.join('').slice(0, 1)
  return (rest.length > 0 ? `${whole.slice(0, 3)},${decimals}` : whole.slice(0, 3))
}

/** Keys shown next to the choices: "1" to "9". */
export function shortcutFor(index: number): string | undefined {
  return index < 9 ? String(index + 1) : undefined
}

/**
 * One screening question: heading, optional help, the matching input, "Por que perguntamos
 * isso?" (heuristic 10) and, for choices, the keyboard shortcut hint (heuristic 7).
 */
export const ScreeningQuestion = forwardRef<HTMLHeadingElement, ScreeningQuestionProps>(function ScreeningQuestion(
  { question, value, onChange, error, notice, today, whyOpen },
  headingRef
) {
  const inputId = `q-${question.id}`
  const helpId = question.help ? `${inputId}-help` : undefined
  const errorId = error ? `${inputId}-error` : undefined
  const describedBy = [helpId, errorId].filter(Boolean).join(' ') || undefined
  const options = question.options ?? []
  const borderClass = error ? 'border-[#b91c1c]' : 'border-slate-400'

  return (
    <div className="space-y-6" data-tour="question">
      <h2 ref={headingRef} tabIndex={-1} id={`${inputId}-title`} className="text-2xl md:text-3xl font-bold text-slate-900 leading-snug focus:outline-none">
        {question.text}
      </h2>
      {question.help && (
        <p id={helpId} className="text-xl text-slate-700 leading-relaxed">
          {question.help}
        </p>
      )}

      {question.type === 'choice' && (
        <div className="space-y-3">
          <div
            role="group"
            aria-labelledby={`${inputId}-title`}
            aria-describedby={describedBy}
            data-tour="options"
            className={`grid gap-4 ${options.length === 2 ? 'grid-cols-1 sm:grid-cols-2' : 'grid-cols-1'}`}
          >
            {options.map((option, index) => (
              <OptionButton
                key={String(option.value)}
                selected={value === option.value}
                shortcut={shortcutFor(index)}
                onClick={() => onChange(option.value)}
              >
                {option.label}
              </OptionButton>
            ))}
          </div>
          <p className="hidden md:block text-lg text-slate-600" data-tour="shortcuts-hint" data-testid="shortcuts-hint">
            Atalho: tecle{' '}
            <kbd className="font-sans font-bold text-slate-800">1</kbd> a{' '}
            <kbd className="font-sans font-bold text-slate-800">{Math.min(options.length, 9)}</kbd> para escolher e{' '}
            <kbd className="font-sans font-bold text-slate-800">Enter</kbd> para continuar.
          </p>
        </div>
      )}

      {question.type === 'number' && (
        <div className="space-y-2">
          <label htmlFor={inputId} className="block text-xl font-semibold text-slate-800">
            {question.inputLabel}
          </label>
          <div className="flex items-center gap-4" data-tour="number-input">
            <input
              id={inputId}
              type="text"
              inputMode={question.integer ? 'numeric' : 'decimal'}
              autoComplete="off"
              value={typeof value === 'string' ? value : ''}
              onChange={(e) => onChange(sanitizeNumber(e.target.value, question.integer))}
              aria-invalid={Boolean(error)}
              aria-describedby={describedBy}
              className={`${fieldClass} ${borderClass}`}
            />
            {question.unit && <span className="text-xl text-slate-700">{question.unit}</span>}
          </div>
        </div>
      )}

      {question.type === 'date' && (
        <div className="space-y-2" data-tour="date-input">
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
            className={`${fieldClass} ${borderClass}`}
          />
        </div>
      )}

      {error && (
        <p id={errorId} role="alert" data-tour="question-error" className="text-xl font-semibold text-[#991b1b] bg-red-50 border-2 border-[#b91c1c] rounded-2xl p-5 leading-relaxed">
          {error}
        </p>
      )}

      <div aria-live="polite">
        {notice && (
          <p data-tour="notice" className="text-xl text-amber-900 bg-amber-50 border-2 border-amber-300 rounded-2xl p-5 leading-relaxed">
            <span className="font-bold">Importante: </span>
            {notice}
          </p>
        )}
      </div>

      <details key={question.id} open={whyOpen} data-tour="why" className="group rounded-2xl border-2 border-slate-200 bg-slate-50 px-5 py-1">
        <summary className="flex items-center gap-3 min-h-[48px] cursor-pointer text-lg font-semibold text-[#1d4ed8] rounded-lg focus:outline-none focus-visible:ring-4 focus-visible:ring-[#1d4ed8] focus-visible:ring-offset-2 list-none [&::-webkit-details-marker]:hidden">
          <span aria-hidden="true" className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full border-2 border-[#1d4ed8] text-base font-bold">
            ?
          </span>
          <span className="underline underline-offset-4">Por que perguntamos isso?</span>
        </summary>
        <div className="pb-4 pt-1 space-y-2">
          <p className="text-lg text-slate-800 leading-relaxed">{question.why}</p>
          <p className="text-base text-slate-600">Fonte: {sourceLabel(question.source)}.</p>
        </div>
      </details>
    </div>
  )
})
