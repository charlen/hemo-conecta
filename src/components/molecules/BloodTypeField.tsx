import { forwardRef } from 'react'
import { OptionButton } from '../atoms/OptionButton'
import { BLOOD_TYPES, type BloodType } from '../../services/donorApi'

/** "AB+" → "AB positivo": screen readers often read "+"/"-" as symbols. */
function spoken(type: BloodType): string {
  return `${type.slice(0, -1)} ${type.endsWith('+') ? 'positivo' : 'negativo'}`
}

type BloodTypeFieldProps = {
  /** Undefined = "Não sei" (the default). */
  value?: BloodType
  onChange: (value: BloodType | undefined) => void
  /** Inline error, e.g. a backend 422 on `blood_type`. */
  error?: string
}

/**
 * Optional "Tipo sanguíneo (se souber)" (Titan #815): eight ABO/Rh options plus "Não sei",
 * with the screening's option style. 4 per row on every screen size; "Não sei" spans the row.
 * The group (focusable for error focus) is labelled by the title and described by the help
 * line and the error.
 */
export const BloodTypeField = forwardRef<HTMLDivElement, BloodTypeFieldProps>(function BloodTypeField(
  { value, onChange, error },
  ref
) {
  const describedBy = ['blood-type-help', error ? 'blood-type-error' : ''].filter(Boolean).join(' ')
  return (
    <div className="space-y-3" data-tour="blood-type">
      <p id="blood-type-title" className="text-xl font-semibold text-slate-900">
        Tipo sanguíneo (se souber)
      </p>
      <p id="blood-type-help" className="text-lg text-slate-700 leading-relaxed">
        Ajuda o hemocentro a chamar você quando seu tipo estiver em falta.
      </p>
      <div
        ref={ref}
        role="group"
        tabIndex={-1}
        aria-labelledby="blood-type-title"
        aria-describedby={describedBy}
        data-testid="blood-type"
        className={`grid grid-cols-4 gap-2 sm:gap-3 rounded-2xl focus:outline-none focus-visible:ring-4 focus-visible:ring-[#1d4ed8] focus-visible:ring-offset-2 ${
          error ? 'p-2 sm:p-3 border-2 border-[#b91c1c] bg-red-50' : ''
        }`}
      >
        {BLOOD_TYPES.map((type) => (
          <OptionButton key={type} size="compact" selected={value === type} onClick={() => onChange(type)}>
            {type}
            <span className="sr-only"> ({spoken(type)})</span>
          </OptionButton>
        ))}
        <OptionButton size="compact" className="col-span-4 flex-row! gap-3!" selected={value === undefined} onClick={() => onChange(undefined)}>
          Não sei
        </OptionButton>
      </div>
      {error && (
        <p id="blood-type-error" className="text-lg font-semibold text-[#991b1b] leading-relaxed">
          {error}
        </p>
      )}
    </div>
  )
})
