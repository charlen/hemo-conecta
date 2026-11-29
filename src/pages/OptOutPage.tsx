import { FormEvent, useEffect, useRef, useState } from 'react'
import { HeroPageTemplate } from '../components/templates/HeroPageTemplate'
import { Button } from '../components/atoms/Button'
import { TextField } from '../components/molecules/TextField'
import { optOut } from '../services/donorApi'
import { track } from '../services/metrics'

/**
 * "Não quero mais receber mensagens" (Titan #816), at `#/sair`. The confirmation is always
 * the same neutral text, so the page never reveals whether a phone is registered.
 */
export function OptOutPage() {
  const [telefone, setTelefone] = useState('')
  const [sending, setSending] = useState(false)
  const [done, setDone] = useState(false)
  const [error, setError] = useState('')
  const doneRef = useRef<HTMLHeadingElement>(null)

  // The form is replaced by the confirmation: move focus there so it is announced (Titan #811).
  useEffect(() => {
    if (done) doneRef.current?.focus()
  }, [done])

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault()
    if (!telefone.trim() || sending) return
    setSending(true)
    setError('')
    const result = await optOut(telefone)
    setSending(false)
    if (result.ok) {
      track('opt_out')
      setDone(true)
    }
    else setError(result.message)
  }

  return (
    <HeroPageTemplate title="Não quero mais receber mensagens" subtitle="Você decide quando o hemocentro pode falar com você">
      {done ? (
        <section role="status" data-testid="opt-out-done" className="bg-green-50 border-[3px] border-[#15803d] rounded-2xl p-6 space-y-4">
          <h2 ref={doneRef} tabIndex={-1} className="text-2xl font-extrabold text-[#14532d] focus:outline-none">
            Pedido recebido
          </h2>
          <p className="text-xl text-slate-800 leading-relaxed">
            Se este número estiver cadastrado, o hemocentro não vai mais enviar mensagens para ele pelo WhatsApp.
          </p>
          <p className="text-xl text-slate-800 leading-relaxed">Se mudar de ideia, é só fazer um novo cadastro.</p>
        </section>
      ) : (
        <form onSubmit={handleSubmit} noValidate className="space-y-6">
          <p className="text-xl text-slate-700 leading-relaxed">
            Informe o telefone com DDD que você cadastrou. Você também pode responder <span className="font-bold">SAIR</span> na
            conversa do WhatsApp.
          </p>
          <TextField
            id="optout-telefone"
            label="Telefone com DDD"
            type="tel"
            inputMode="tel"
            autoComplete="tel-national"
            placeholder="Ex.: (81) 98888-7777"
            value={telefone}
            onChange={(e) => setTelefone(e.target.value)}
          />
          {error && (
            <p role="alert" data-testid="form-error" className="text-xl font-semibold text-[#991b1b] bg-red-50 border-2 border-[#b91c1c] rounded-2xl p-5">
              {error}
            </p>
          )}
          <Button type="submit" variant="primary" disabled={!telefone.trim() || sending} className="w-full sm:w-auto">
            {sending ? 'Enviando…' : 'Parar de receber mensagens'}
          </Button>
        </form>
      )}
      <a href="#/" className="text-xl font-semibold text-[#1d4ed8] underline underline-offset-4">
        Voltar ao site
      </a>
    </HeroPageTemplate>
  )
}
