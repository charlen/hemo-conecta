import { forwardRef, InputHTMLAttributes } from 'react'

type TextFieldProps = Omit<InputHTMLAttributes<HTMLInputElement>, 'id'> & {
  id: string
  label: string
  /** Short format hint below the label (Nielsen heuristic 5, Titan #948). */
  hint?: string
  /** Inline error (pt-BR), e.g. mapped from the backend 422 `fields`. */
  error?: string
  /** `data-tour` id of the field (presentation tour). */
  tour?: string
}

/** Labeled text input with an optional hint and an inline error tied by aria-describedby. */
export const TextField = forwardRef<HTMLInputElement, TextFieldProps>(function TextField(
  { id, label, hint, error, tour, className = '', ...props },
  ref
) {
  const errorId = `${id}-error`
  const hintId = `${id}-hint`
  const describedBy = [hint ? hintId : '', error ? errorId : ''].filter(Boolean).join(' ') || undefined
  return (
    <div className="space-y-2" data-tour={tour}>
      <label htmlFor={id} className="block text-xl font-semibold text-slate-900">
        {label}
      </label>
      {hint && (
        <p id={hintId} className="text-lg text-slate-600 leading-relaxed">
          {hint}
        </p>
      )}
      <input
        ref={ref}
        id={id}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy}
        className={`w-full p-4 text-xl rounded-2xl border-2 focus:outline-none focus-visible:ring-4 focus-visible:ring-[#1d4ed8] focus-visible:ring-offset-2 ${
          error ? 'border-[#b91c1c] bg-red-50' : 'border-slate-300 bg-white'
        } ${className}`}
        {...props}
      />
      {error && (
        <p id={errorId} className="text-lg font-semibold text-[#991b1b] leading-relaxed">
          {error}
        </p>
      )}
    </div>
  )
})
