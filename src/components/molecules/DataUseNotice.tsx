import { OPT_OUT_HASH } from '../../hooks/useHashRoute'

/**
 * "Como usamos seus dados" (Titan #816): what is stored, for what and how to cancel.
 * Kept next to the consent checkbox; part of consent text version CONSENT_TEXT_VERSION.
 */
export function DataUseNotice() {
  return (
    <section aria-labelledby="data-use-title" className="bg-slate-50 border-2 border-slate-200 rounded-2xl p-6 space-y-3" data-testid="data-use" data-tour="data-use">
      <h3 id="data-use-title" className="text-xl font-bold text-slate-900">
        Como usamos seus dados
      </h3>
      <ul className="space-y-3 text-lg text-slate-800 leading-relaxed list-disc pl-6">
        <li>
          <span className="font-bold">O que guardamos:</span> nome, telefone, local (CEP ou bairro/cidade), seu tipo
          sanguíneo (se você informar), a partir de quando você pode doar e um resumo da triagem (sexo, idade, se já doou
          e os prazos de espera).
        </li>
        <li>
          <span className="font-bold">Para quê:</span> só para o hemocentro convidar você a doar sangue pelo WhatsApp.
        </li>
        <li>
          <span className="font-bold">Como cancelar:</span> responda <span className="font-bold">SAIR</span> no WhatsApp
          ou use a página{' '}
          <a href={OPT_OUT_HASH} target="_blank" rel="noopener" className="font-semibold text-[#1d4ed8] underline underline-offset-4">
            Não quero mais receber mensagens
            <span className="sr-only"> (abre em nova aba)</span>
          </a>
          .
        </li>
        <li>Respostas sobre condições de saúde definitivas não são enviadas nem guardadas.</li>
      </ul>
    </section>
  )
}
