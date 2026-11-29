import { useEffect, useRef } from 'react'
import { formatDatePtBR, type Evaluation } from '../../domain/eligibility'
import { Button } from '../atoms/Button'
import { ButtonRow } from '../molecules/ButtonRow'

type ScreeningInterruptionProps = {
  evaluation: Evaluation
  onReview: () => void
  onRestart: () => void
}

/** Interruption screen: tells whether the impediment is temporary (with return date) or permanent. */
export function ScreeningInterruption({ evaluation, onReview, onRestart }: ScreeningInterruptionProps) {
  const headingRef = useRef<HTMLHeadingElement>(null)
  const temporary = evaluation.outcome === 'temporary'

  useEffect(() => {
    headingRef.current?.focus()
  }, [])

  return (
    <div className="space-y-8 flex flex-col flex-1" data-outcome={evaluation.outcome}>
      <div className="space-y-6">
        <span
          className={`inline-block text-lg font-bold uppercase tracking-wide px-4 py-2 rounded-full border-2 ${
            temporary ? 'bg-amber-50 text-amber-900 border-amber-300' : 'bg-slate-100 text-slate-800 border-slate-300'
          }`}
        >
          {temporary ? 'Impedimento temporário' : 'Impedimento definitivo'}
        </span>
        <h3 ref={headingRef} tabIndex={-1} className="text-2xl md:text-3xl font-bold text-slate-900 leading-snug focus:outline-none">
          {temporary ? 'Por enquanto, a sua doação precisa esperar' : 'Neste caso, a doação de sangue não é possível'}
        </h3>
        <p className="text-xl text-slate-800 leading-relaxed">{evaluation.reason}</p>

        {temporary && evaluation.returnDate && (
          <div className="bg-blue-50 border-2 border-[#2563eb] rounded-2xl p-6">
            <p className="text-xl text-slate-800">Você poderá doar a partir de</p>
            <p className="text-3xl font-extrabold text-slate-900 mt-2" data-testid="return-date">
              {formatDatePtBR(evaluation.returnDate)}
            </p>
          </div>
        )}

        <p className="text-xl text-slate-700 leading-relaxed">
          {temporary
            ? 'Esse cuidado protege você e quem vai receber o sangue. Vamos adorar ver você de volta!'
            : 'Agradecemos de coração a sua vontade de ajudar. Você continua fazendo parte dessa corrente: compartilhe a campanha e incentive amigos e familiares a doar.'}
        </p>
      </div>
      <ButtonRow>
        <Button variant="secondary" onClick={onReview}>Corrigir resposta</Button>
        <Button variant="primary" onClick={onRestart}>Voltar ao início</Button>
      </ButtonRow>
    </div>
  )
}
