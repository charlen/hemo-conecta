import { useEffect, useRef, useState } from 'react'
import { HeroPageTemplate } from '../components/templates/HeroPageTemplate'
import { Button } from '../components/atoms/Button'
import { useFlow } from '../hooks/useFlow'
import { usePresentation } from './PresentationContext'
import { parsePresentationToken, verifyPresentationToken } from './session'

type Status = 'checking' | 'invalid' | 'error'

/** Leaves the entry route without keeping the token in the address bar or the history. */
function replaceWithHome() {
  window.location.replace(`${window.location.pathname}${window.location.search}#/`)
}

/**
 * `#/apresentacao?t=<token>` (Titan #948): verifies the token with the backend. Valid →
 * presentation mode on and back to the home page; invalid/expired → a short message; the
 * public site is unchanged either way.
 */
export function PresentationGatePage({ hash }: { hash: string }) {
  const { activate } = usePresentation()
  const { restart } = useFlow()
  const [status, setStatus] = useState<Status>('checking')
  const [attempt, setAttempt] = useState(0)
  const headingRef = useRef<HTMLHeadingElement>(null)

  useEffect(() => {
    let cancelled = false
    const token = parsePresentationToken(hash)
    if (!token) {
      setStatus('invalid')
      return
    }
    setStatus('checking')
    verifyPresentationToken(token).then((result) => {
      if (cancelled) return
      if (result === 'valid') {
        activate()
        restart()
        replaceWithHome()
        return
      }
      setStatus(result)
    })
    return () => {
      cancelled = true
    }
  }, [hash, attempt, activate, restart])

  useEffect(() => {
    if (status !== 'checking') headingRef.current?.focus()
  }, [status])

  if (status === 'checking') {
    return (
      <HeroPageTemplate title="Modo apresentação" subtitle="Verificando o link">
        <p role="status" className="text-xl text-slate-700" data-testid="presentation-checking">
          Verificando o link de apresentação…
        </p>
      </HeroPageTemplate>
    )
  }

  if (status === 'error') {
    return (
      <HeroPageTemplate title="Modo apresentação" subtitle="Não foi possível verificar o link">
        <section role="alert" className="space-y-4" data-testid="presentation-error">
          <h2 ref={headingRef} tabIndex={-1} className="text-2xl font-bold text-slate-900 focus:outline-none">
            Não conseguimos verificar o link agora
          </h2>
          <p className="text-xl text-slate-700 leading-relaxed">
            A conexão falhou ou o serviço está fora do ar. Verifique a internet e tente de novo em alguns instantes.
          </p>
        </section>
        <div className="flex flex-wrap gap-4">
          <Button variant="primary" onClick={() => setAttempt((n) => n + 1)}>
            Tentar de novo
          </Button>
          <Button variant="secondary" onClick={replaceWithHome}>
            Ir para a página inicial
          </Button>
        </div>
      </HeroPageTemplate>
    )
  }

  return (
    <HeroPageTemplate title="Modo apresentação" subtitle="Link de apresentação inválido ou expirado">
      <section className="space-y-4" data-testid="presentation-invalid">
        <h2 ref={headingRef} tabIndex={-1} className="text-2xl font-bold text-slate-900 focus:outline-none">
          Link de apresentação inválido ou expirado
        </h2>
        <p className="text-xl text-slate-700 leading-relaxed">
          Peça um novo link a quem organizou a apresentação. O site continua funcionando normalmente.
        </p>
      </section>
      <Button variant="primary" onClick={replaceWithHome} className="w-full sm:w-auto">
        Ir para a página inicial
      </Button>
    </HeroPageTemplate>
  )
}
