import { FormEvent, useRef, useState } from 'react'
import { useFlow } from '../hooks/useFlow'
import { HeroPageTemplate } from '../components/templates/HeroPageTemplate'
import { Button } from '../components/atoms/Button'
import { ButtonRow } from '../components/molecules/ButtonRow'
import { DataUseNotice } from '../components/molecules/DataUseNotice'
import { TextField } from '../components/molecules/TextField'
import { BloodTypeField } from '../components/molecules/BloodTypeField'
import { RegistrationSuccess } from '../components/organisms/RegistrationSuccess'
import { DONATION_DAY_TIPS, formatDatePtBR } from '../domain/eligibility'
import { track } from '../services/metrics'
import { buildDonorPayload, CONSENT_TEXT, registerDonor, type BloodType, type FormField } from '../services/donorApi'

function CheckIcon() {
  return (
    <span aria-hidden="true" className="shrink-0 mt-1 h-7 w-7 rounded-full bg-[#2563eb] text-white flex items-center justify-center">
      <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={3.5} strokeLinecap="round" strokeLinejoin="round">
        <path d="M5 12.5l4.5 4.5L19 7.5" />
      </svg>
    </span>
  )
}

function DonationDayTips() {
  return (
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
  )
}

const FIELD_ORDER: FormField[] = ['nome', 'cepCidade', 'telefone', 'bloodType', 'consent']

/**
 * Registration step. Everyone who reaches it can register, also when they need to wait
 * (deferrals): the blood center calls them from `availableFrom` on (Titan #936).
 * Sends the registration with the WhatsApp consent to the backend (Titan #857, #816) and
 * shows the success state in the page; 422 messages appear next to each field.
 */
export function ResultPage() {
  const { state, updateTriagem, prevStep } = useFlow()
  const [nome, setNome] = useState(state.nome || '')
  const [cepCidade, setCepCidade] = useState(state.cepCidade || '')
  const [telefone, setTelefone] = useState(state.telefone || '')
  const [bloodType, setBloodType] = useState<BloodType | undefined>(state.bloodType)
  const [consent, setConsent] = useState(false)
  const [website, setWebsite] = useState('')
  const [sending, setSending] = useState(false)
  const [fieldErrors, setFieldErrors] = useState<Partial<Record<FormField, string>>>({})
  const [formError, setFormError] = useState('')
  const sendingRef = useRef(false)
  const refs = {
    nome: useRef<HTMLInputElement>(null),
    cepCidade: useRef<HTMLInputElement>(null),
    telefone: useRef<HTMLInputElement>(null),
    bloodType: useRef<HTMLDivElement>(null),
    consent: useRef<HTMLInputElement>(null)
  }
  const deferred = state.deferrals.length > 0
  const showItemDates = state.deferrals.filter((d) => d.availableFrom).length > 1
  const complete = Boolean(nome.trim() && cepCidade.trim() && telefone.trim())
  const canSubmit = complete && consent && !sending

  const clearError = (field: FormField) => {
    if (fieldErrors[field]) setFieldErrors((errors) => ({ ...errors, [field]: undefined }))
  }

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault()
    if (!canSubmit || sendingRef.current) return
    sendingRef.current = true
    track('registration_submitted')
    setSending(true)
    setFormError('')
    setFieldErrors({})
    updateTriagem({ nome, cepCidade, telefone, bloodType })
    const payload = buildDonorPayload({
      nome,
      cepCidade,
      telefone,
      bloodType,
      answers: state.answers,
      deferrals: state.deferrals,
      availableFrom: state.availableFrom,
      availabilityNote: state.availabilityNote,
      consent,
      website
    })
    const result = await registerDonor(payload)
    sendingRef.current = false
    setSending(false)
    if (result.ok) {
      track('registration_success')
      updateTriagem({ registered: { id: result.id } })
      return
    }
    setFormError(result.message)
    if (result.kind === 'validation') {
      setFieldErrors(result.fieldErrors)
      const first = FIELD_ORDER.find((f) => result.fieldErrors[f])
      if (first) refs[first].current?.focus()
    }
  }

  if (state.registered) {
    return (
      <HeroPageTemplate step={3} total={3} title="Cadastro recebido!" subtitle="Obrigado por querer doar sangue">
        <RegistrationSuccess
          telefone={state.telefone ?? telefone}
          availableFrom={state.availableFrom}
          availabilityNote={state.availabilityNote}
        >
          <DonationDayTips />
        </RegistrationSuccess>
      </HeroPageTemplate>
    )
  }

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

        <DonationDayTips />

        <form onSubmit={handleSubmit} noValidate aria-labelledby="contact-title" className="space-y-8">
          <section className="space-y-6">
            <h2 id="contact-title" className="text-xl md:text-2xl font-bold text-slate-900">
              Seus dados para contato
            </h2>
            <TextField
              ref={refs.nome}
              id="nome"
              name="name"
              label="Nome completo"
              autoComplete="name"
              value={nome}
              error={fieldErrors.nome}
              onChange={(e) => {
                setNome(e.target.value)
                clearError('nome')
              }}
            />
            <TextField
              ref={refs.cepCidade}
              id="cepCidade"
              name="location"
              label="CEP ou Bairro/Cidade"
              placeholder="Ex.: Boa Viagem, Recife"
              value={cepCidade}
              error={fieldErrors.cepCidade}
              onChange={(e) => {
                setCepCidade(e.target.value)
                clearError('cepCidade')
              }}
            />
            <TextField
              ref={refs.telefone}
              id="telefone"
              name="phone"
              label="Telefone com DDD (WhatsApp)"
              type="tel"
              inputMode="tel"
              autoComplete="tel-national"
              placeholder="Ex.: (81) 98888-7777"
              value={telefone}
              error={fieldErrors.telefone}
              onChange={(e) => {
                setTelefone(e.target.value)
                clearError('telefone')
              }}
            />
            <BloodTypeField
              ref={refs.bloodType}
              value={bloodType}
              error={fieldErrors.bloodType}
              onChange={(value) => {
                setBloodType(value)
                clearError('bloodType')
              }}
            />
            {/* Honeypot: hidden from people and assistive tech; bots that fill it get a fake success. */}
            <div aria-hidden="true" className="absolute -left-[10000px] top-auto h-px w-px overflow-hidden">
              <label htmlFor="website">Não preencha este campo</label>
              <input
                id="website"
                name="website"
                type="text"
                tabIndex={-1}
                autoComplete="off"
                value={website}
                onChange={(e) => setWebsite(e.target.value)}
              />
            </div>
          </section>

          <section aria-labelledby="consent-title" className="space-y-4">
            <h2 id="consent-title" className="text-xl md:text-2xl font-bold text-slate-900">
              Autorização de contato
            </h2>
            <div
              className={`rounded-2xl border-[3px] p-5 ${
                fieldErrors.consent ? 'border-[#b91c1c] bg-red-50' : consent ? 'border-[#2563eb] bg-[#dbeafe]' : 'border-slate-300 bg-white'
              }`}
            >
              <label htmlFor="consent" className="flex items-start gap-4 cursor-pointer">
                <input
                  ref={refs.consent}
                  id="consent"
                  name="consent"
                  type="checkbox"
                  required
                  checked={consent}
                  aria-invalid={fieldErrors.consent ? true : undefined}
                  aria-describedby={fieldErrors.consent ? 'consent-error' : undefined}
                  onChange={(e) => {
                    setConsent(e.target.checked)
                    clearError('consent')
                  }}
                  className="mt-1 h-8 w-8 shrink-0 accent-[#2563eb] cursor-pointer"
                />
                <span className="text-xl text-slate-900 leading-relaxed">
                  {CONSENT_TEXT} <span className="text-slate-600">(obrigatório)</span>
                </span>
              </label>
              {fieldErrors.consent && (
                <p id="consent-error" className="mt-3 text-lg font-semibold text-[#991b1b]">
                  {fieldErrors.consent}
                </p>
              )}
            </div>
            <DataUseNotice />
          </section>

          {formError && (
            <p role="alert" data-testid="form-error" className="text-xl font-semibold text-[#991b1b] bg-red-50 border-2 border-[#b91c1c] rounded-2xl p-5 leading-relaxed">
              {formError}
            </p>
          )}

          <ButtonRow>
            <Button type="button" variant="secondary" onClick={prevStep} disabled={sending}>
              Voltar
            </Button>
            <Button
              type="submit"
              variant="primary"
              disabled={!canSubmit}
              aria-busy={sending || undefined}
              aria-describedby={!canSubmit && !sending ? 'submit-hint' : undefined}
            >
              {sending ? 'Enviando cadastro…' : 'Confirmar cadastro'}
            </Button>
          </ButtonRow>
          {!canSubmit && !sending && (
            <p id="submit-hint" className="text-lg text-slate-600 leading-relaxed" data-testid="submit-hint">
              Para confirmar, preencha nome, local e telefone e marque a autorização de contato.
            </p>
          )}
        </form>
      </div>
    </HeroPageTemplate>
  )
}
