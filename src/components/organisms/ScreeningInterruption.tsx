import { useEffect, useRef } from 'react'
import type { Evaluation } from '../../domain/eligibility'
import { Button } from '../atoms/Button'
import { ButtonRow } from '../molecules/ButtonRow'
import { ShareLinks } from '../molecules/ShareLinks'

type ScreeningInterruptionProps = {
  evaluation: Evaluation
  onReview: () => void
  onRestart: () => void
}

const DEFAULT_INVITATION = {
  temporary: 'Uma doação pode salvar até quatro vidas. Enquanto você espera, convide alguém para doar.',
  permanent: 'Uma doação pode salvar até quatro vidas. Convide familiares e amigos para doar: a sua indicação também salva vidas.'
} as const

/**
 * Shown when an answer ends the journey without registration: `temporary` (under 16 or
 * under 50 kg, no date can be known) or `permanent`. Deferrals with a date no longer land
 * here; they go on to the registration form (Titan #936).
 * Instead of a dead end it invites the person to help another way: sharing the campaign and
 * referring someone via WhatsApp (Titan #935). It never restates the answer that caused the
 * interruption, which matters for the sensitive permanent-condition question.
 */
export function ScreeningInterruption({ evaluation, onReview, onRestart }: ScreeningInterruptionProps) {
  const headingRef = useRef<HTMLHeadingElement>(null)
  const temporary = evaluation.outcome === 'temporary'
  const invitation = evaluation.invitation ?? (temporary ? DEFAULT_INVITATION.temporary : DEFAULT_INVITATION.permanent)

  useEffect(() => {
    headingRef.current?.focus()
  }, [])

  return (
    <div className="space-y-8 flex flex-col flex-1" data-outcome={evaluation.outcome}>
      <div className="space-y-6">
        <span
          className={`inline-block text-lg font-bold uppercase tracking-wide px-4 py-2 rounded-full border-2 ${
            temporary ? 'bg-amber-50 text-amber-900 border-amber-300' : 'bg-rose-50 text-rose-900 border-rose-200'
          }`}
        >
          {temporary ? 'Pausa temporária' : 'Outra forma de ajudar'}
        </span>
        <h2 ref={headingRef} tabIndex={-1} className="text-2xl md:text-3xl font-bold text-slate-900 leading-snug focus:outline-none">
          {temporary ? 'Sua doação só precisa esperar um pouco' : 'Sua vontade de ajudar já faz diferença'}
        </h2>
        <p className="text-xl text-slate-800 leading-relaxed" data-testid="reason" data-tour="interruption-reason">
          {evaluation.reason}
        </p>

        {temporary && (
          <p className="text-xl text-slate-700 leading-relaxed">Quando puder, volte e faça a triagem de novo: vamos adorar ver você.</p>
        )}

        <section aria-labelledby="help-title" data-tour="interruption-help" className="bg-slate-50 border-2 border-slate-200 rounded-2xl p-6 space-y-5">
          <h3 id="help-title" className="text-xl md:text-2xl font-bold text-slate-900">
            {temporary ? 'Enquanto isso, você pode ajudar' : 'Você pode ajudar de outro jeito'}
          </h3>
          <p className="text-xl text-slate-700 leading-relaxed" data-testid="invitation">
            {invitation}
          </p>
          <ShareLinks />
        </section>
      </div>
      <div data-tour="interruption-actions" className="mt-auto">
        <ButtonRow>
          <Button variant="secondary" onClick={onReview}>Corrigir resposta</Button>
          <Button variant="primary" onClick={onRestart}>Voltar ao início</Button>
        </ButtonRow>
      </div>
    </div>
  )
}
