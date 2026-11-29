import { ReactNode, useEffect, useRef } from 'react'
import { formatDatePtBR, type IsoDate } from '../../domain/eligibility'
import { OPT_OUT_HASH } from '../../hooks/useHashRoute'
import { ShareLinks } from '../molecules/ShareLinks'

type RegistrationSuccessProps = {
  telefone: string
  availableFrom?: IsoDate
  availabilityNote?: string
  /** Rendered between "O que acontece agora" and the invitation (donation-day tips). */
  children?: ReactNode
}

/** In-page confirmation after the backend accepted the registration (Titan #857). */
export function RegistrationSuccess({ telefone, availableFrom, availabilityNote, children }: RegistrationSuccessProps) {
  const headingRef = useRef<HTMLHeadingElement>(null)

  useEffect(() => {
    window.scrollTo({ top: 0 })
    headingRef.current?.focus()
  }, [])

  return (
    <div className="space-y-8" data-testid="registration-success">
      <section role="status" data-tour="success-status" className="bg-green-50 border-[3px] border-[#15803d] rounded-2xl p-6 space-y-4">
        <h2 ref={headingRef} tabIndex={-1} className="text-2xl md:text-3xl font-extrabold text-[#14532d] focus:outline-none">
          Obrigado! Seus dados chegaram ao hemocentro.
        </h2>
        <p className="text-xl text-slate-800 leading-relaxed">
          O hemocentro vai chamar você pelo WhatsApp no número <span className="font-bold whitespace-nowrap">{telefone}</span>{' '}
          para combinar a doação.
        </p>
        {availableFrom && (
          <p className="text-xl text-slate-800 leading-relaxed" data-testid="success-available-from">
            Como você pode doar a partir de <span className="font-bold">{formatDatePtBR(availableFrom)}</span>, o contato
            será a partir dessa data.
          </p>
        )}
        {!availableFrom && availabilityNote && (
          <p className="text-xl text-slate-800 leading-relaxed" data-testid="success-availability-note">
            {availabilityNote}
          </p>
        )}
      </section>

      <section aria-labelledby="next-title" className="space-y-3" data-tour="success-next">
        <h2 id="next-title" className="text-xl md:text-2xl font-bold text-slate-900">
          O que acontece agora
        </h2>
        <ul className="space-y-3 text-xl text-slate-800 leading-relaxed list-disc pl-6">
          <li>Salve o contato do hemocentro quando ele chamar e responda para combinar o dia.</li>
          <li>No dia da doação, siga as dicas abaixo e leve um documento oficial com foto.</li>
          <li>
            Mudou de ideia? Responda <span className="font-bold">SAIR</span> no WhatsApp ou use a página{' '}
            <a href={OPT_OUT_HASH} data-tour="success-optout" className="font-semibold text-[#1d4ed8] underline underline-offset-4">
              Não quero mais receber mensagens
            </a>
            .
          </li>
        </ul>
      </section>

      {children}

      <section aria-labelledby="invite-title" className="bg-slate-50 border-2 border-slate-200 rounded-2xl p-6 space-y-5">
        <h2 id="invite-title" className="text-xl md:text-2xl font-bold text-slate-900">
          Convide mais alguém para doar
        </h2>
        <p className="text-xl text-slate-700 leading-relaxed">
          Uma doação pode salvar até quatro vidas. Compartilhe a pré-triagem com familiares e amigos.
        </p>
        <ShareLinks />
      </section>
    </div>
  )
}
