import { useState } from 'react'
import { useFlow } from '../hooks/useFlow'
import { HeroPageTemplate } from '../components/templates/HeroPageTemplate'
import { Button } from '../components/atoms/Button'
import { ButtonRow } from '../components/molecules/ButtonRow'
import { DONATION_DAY_TIPS, formatDatePtBR } from '../domain/eligibility'
import { buildRegistration } from '../utils/registration'

function CheckIcon() {
  return (
    <span aria-hidden="true" className="shrink-0 mt-1 h-7 w-7 rounded-full bg-[#2563eb] text-white flex items-center justify-center">
      <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={3.5} strokeLinecap="round" strokeLinejoin="round">
        <path d="M5 12.5l4.5 4.5L19 7.5" />
      </svg>
    </span>
  )
}

/**
 * Registration step. Everyone who reaches it can register, also when they need to wait
 * (deferrals): the blood center calls them from `availableFrom` on (Titan #936).
 */
export function ResultPage() {
  const { state, updateTriagem, prevStep } = useFlow()
  const [nome, setNome] = useState(state.nome || '')
  const [cepCidade, setCepCidade] = useState(state.cepCidade || '')
  const [telefone, setTelefone] = useState(state.telefone || '')
  const deferred = state.deferrals.length > 0
  const showItemDates = state.deferrals.filter((d) => d.availableFrom).length > 1

  const handleSubmit = () => {
    const registration = buildRegistration({
      nome,
      cepCidade,
      telefone,
      availableFrom: state.availableFrom,
      availabilityNote: state.availabilityNote,
      notices: state.notices
    })
    updateTriagem({ nome, cepCidade, telefone, registration })
    alert('Cadastro concluído! Entraremos em contato pelo WhatsApp.')
  }

  const completo = nome && cepCidade && telefone

  return (
    <HeroPageTemplate
      step={3}
      total={3}
      title="Seu cadastro de doador"
      subtitle={deferred ? 'Obrigado por querer ajudar: você já pode se cadastrar' : 'Parabéns, você pode doar'}
    >
      <div className="space-y-8">
        <p className="text-xl text-slate-700 leading-relaxed">
          {deferred
            ? 'Você pode se cadastrar agora. O hemocentro vai chamar você quando chegar a hora de doar.'
            : 'Você passou pela pré-triagem. Deixe seus dados para o hemocentro chamar você para doar.'}
        </p>

        {deferred && (
          <section
            aria-labelledby="availability-title"
            data-testid="availability"
            data-available-from={state.availableFrom ?? ''}
            className="bg-[#dbeafe] border-[3px] border-[#2563eb] rounded-2xl p-6 space-y-5"
          >
            <div>
              <h2 id="availability-title" className="text-xl text-slate-800">
                {state.availableFrom ? 'Disponível para doar a partir de' : 'Quando você poderá doar'}
              </h2>
              {state.availableFrom ? (
                <p className="text-3xl md:text-4xl font-extrabold text-[#1e3a8a] mt-2" data-testid="available-from">
                  {formatDatePtBR(state.availableFrom)}
                </p>
              ) : (
                <p className="text-2xl md:text-3xl font-extrabold text-[#1e3a8a] mt-2 leading-snug" data-testid="availability-note">
                  {state.availabilityNote}
                </p>
              )}
            </div>
            <div className="space-y-3">
              <p className="text-xl font-bold text-slate-900">Por quê?</p>
              <ul className="space-y-3" data-testid="deferral-reasons">
                {state.deferrals.map((d) => (
                  <li key={d.questionId} className="text-xl text-slate-800 leading-relaxed">
                    <span className="font-bold">{d.title}: </span>
                    {d.reason}
                    {showItemDates && d.availableFrom && (
                      <span className="block text-lg text-slate-700">A partir de {formatDatePtBR(d.availableFrom)}.</span>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          </section>
        )}

        {state.notices.length > 0 && (
          <div className="space-y-3">
            {state.notices.map((notice) => (
              <p key={notice} className="text-xl text-amber-900 bg-amber-50 border-2 border-amber-300 rounded-2xl p-5 leading-relaxed">
                <span className="font-bold">Importante: </span>
                {notice}
              </p>
            ))}
          </div>
        )}

        <section aria-labelledby="donation-day-title" className="bg-slate-50 border-2 border-slate-200 rounded-2xl p-6 space-y-4">
          <h2 id="donation-day-title" className="text-xl md:text-2xl font-bold text-slate-900">
            No dia da doação
          </h2>
          <ul className="space-y-3" data-testid="donation-day-tips">
            {DONATION_DAY_TIPS.map((tip) => (
              <li key={tip.text} className="flex gap-3 text-xl text-slate-800 leading-relaxed">
                <CheckIcon />
                <span>{tip.text}</span>
              </li>
            ))}
          </ul>
        </section>

        <section aria-labelledby="contact-title" className="space-y-4">
          <h2 id="contact-title" className="text-xl md:text-2xl font-bold text-slate-900">
            Seus dados para contato
          </h2>
          <input value={nome} onChange={e=>setNome(e.target.value)} placeholder="Nome completo" aria-label="Nome completo" className="w-full p-4 text-xl border-2 rounded-2xl" />
          <input value={cepCidade} onChange={e=>setCepCidade(e.target.value)} placeholder="CEP ou Bairro/Cidade" aria-label="CEP ou Bairro/Cidade" className="w-full p-4 text-xl border-2 rounded-2xl" />
          <input value={telefone} onChange={e=>setTelefone(e.target.value)} placeholder="Telefone com DDD" aria-label="Telefone com DDD" className="w-full p-4 text-xl border-2 rounded-2xl" />
        </section>
        <ButtonRow>
          <Button variant="secondary" onClick={prevStep}>Voltar</Button>
          <Button variant="primary" disabled={!completo} onClick={handleSubmit}>Confirmar cadastro</Button>
        </ButtonRow>
      </div>
    </HeroPageTemplate>
  )
}
