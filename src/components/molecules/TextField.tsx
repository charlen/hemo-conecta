import { forwardRef, InputHTMLAttributes } from 'react'

type TextFieldProps = Omit<InputHTMLAttributes<HTMLInputElement>, 'id'> & {
  id: string
  label: string
  /** Inline error (pt-BR), e.g. mapped from the backend 422 `fields`. */
  error?: string
}

/** Labeled text input with an inline error tied by aria-describedby. */
export const TextField = forwardRef<HTMLInputElement, TextFieldProps>(function TextField(
  { id, label, error, className = '', ...props },
  ref
) {
  const errorId = `${id}-error`
  return (
    <div className="space-y-2">
      <label htmlFor={id} className="block text-xl font-semibold text-slate-900">
        {label}
      </label>
      <input
        ref={ref}
        id={id}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? errorId : undefined}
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
