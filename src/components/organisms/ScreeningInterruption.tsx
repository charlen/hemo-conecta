import { useEffect, useRef } from 'react'
import { formatDatePtBR, type Evaluation } from '../../domain/eligibility'
import { SHARE_MESSAGES, siteUrl, whatsappShareUrl } from '../../utils/share'
import { Button } from '../atoms/Button'
import { ButtonRow } from '../molecules/ButtonRow'

type ScreeningInterruptionProps = {
  evaluation: Evaluation
  onReview: () => void
  onRestart: () => void
}

const DEFAULT_INVITATION = {
  temporary: 'Uma doação pode salvar até quatro vidas. Enquanto você espera, convide alguém para doar.',
  permanent: 'Uma doação pode salvar até quatro vidas. Convide familiares e amigos para doar: a sua indicação também salva vidas.'
} as const

const linkBase =
  'inline-flex items-center justify-center gap-3 px-6 py-4 min-h-[56px] text-xl font-semibold rounded-2xl text-center focus:outline-none focus-visible:ring-4 focus-visible:ring-blue-300'

function WhatsAppIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className="h-6 w-6 shrink-0" fill="currentColor">
      <path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2Zm0 18.2a8.2 8.2 0 0 1-4.2-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2Zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8-.2-.1-.4-.1-.6.1l-.8 1c-.1.2-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.3-.4.3-.4.7-1.4.1-.2 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3 3 3 0 0 0-.9 2.2 5.2 5.2 0 0 0 1.1 2.7 11.8 11.8 0 0 0 4.5 4c1.7.7 2.3.8 3.2.6.5-.1 1.5-.6 1.7-1.2.2-.6.2-1.1.1-1.2l-.4-.2Z" />
    </svg>
  )
}

/**
 * Shown when an answer means the person cannot donate now (temporary) or at all (permanent).
 * Instead of a dead end it invites the person to help another way: sharing the campaign and
 * referring someone via WhatsApp (Titan #935). It never restates the answer that caused the
 * interruption, which matters for the sensitive permanent-condition question.
 */
export function ScreeningInterruption({ evaluation, onReview, onRestart }: ScreeningInterruptionProps) {
  const headingRef = useRef<HTMLHeadingElement>(null)
  const temporary = evaluation.outcome === 'temporary'
  const url = siteUrl()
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
        <h3 ref={headingRef} tabIndex={-1} className="text-2xl md:text-3xl font-bold text-slate-900 leading-snug focus:outline-none">
          {temporary ? 'Sua doação só precisa esperar um pouco' : 'Sua vontade de ajudar já faz diferença'}
        </h3>
        <p className="text-xl text-slate-800 leading-relaxed" data-testid="reason">
          {evaluation.reason}
        </p>

        {temporary && evaluation.returnDate && (
          <div className="bg-[#dbeafe] border-[3px] border-[#2563eb] rounded-2xl p-6">
            <p className="text-xl text-slate-800">Você poderá doar a partir de</p>
            <p className="text-3xl md:text-4xl font-extrabold text-[#1e3a8a] mt-2" data-testid="return-date">
              {formatDatePtBR(evaluation.returnDate)}
            </p>
            <p className="text-lg text-slate-700 mt-3 leading-relaxed">
              Guarde essa data. Em breve você poderá pedir um lembrete para quando chegar o dia.
            </p>
          </div>
        )}
        {temporary && !evaluation.returnDate && (
          <p className="text-xl text-slate-700 leading-relaxed">Quando puder, volte e faça a triagem de novo: vamos adorar ver você.</p>
        )}

        <section aria-labelledby="help-title" className="bg-slate-50 border-2 border-slate-200 rounded-2xl p-6 space-y-5">
          <h4 id="help-title" className="text-xl md:text-2xl font-bold text-slate-900">
            {temporary ? 'Enquanto isso, você pode ajudar' : 'Você pode ajudar de outro jeito'}
          </h4>
          <p className="text-xl text-slate-700 leading-relaxed" data-testid="invitation">
            {invitation}
          </p>
          <div className="flex flex-col sm:flex-row gap-4">
            <a
              href={whatsappShareUrl(SHARE_MESSAGES.campaign, url)}
              target="_blank"
              rel="noopener noreferrer"
              className={`${linkBase} bg-[#15803d] text-white hover:bg-[#166534]`}
            >
              <WhatsAppIcon />
              Compartilhar no WhatsApp
              <span className="sr-only"> (abre em nova aba)</span>
            </a>
            <a
              href={whatsappShareUrl(SHARE_MESSAGES.referral, url)}
              target="_blank"
              rel="noopener noreferrer"
              className={`${linkBase} bg-white border-[3px] border-[#15803d] text-[#14532d] hover:bg-green-50`}
            >
              Indicar alguém
              <span className="sr-only"> pelo WhatsApp (abre em nova aba)</span>
            </a>
          </div>
        </section>
      </div>
      <ButtonRow>
        <Button variant="secondary" onClick={onReview}>Corrigir resposta</Button>
        <Button variant="primary" onClick={onRestart}>Voltar ao início</Button>
      </ButtonRow>
    </div>
  )
}
