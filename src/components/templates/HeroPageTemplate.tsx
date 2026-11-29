import { ReactNode, useEffect } from 'react'
import { MAIN_CONTENT_ID, SkipLink } from '../atoms/SkipLink'
import { StepTemplate } from './StepTemplate'

const SITE_NAME = 'Hemo Conecta'

type HeroPageTemplateProps = {
  step?: number
  total?: number
  title: string
  subtitle?: string
  /** Fraction (0 to 1) of the current step already done; see StepTemplate. */
  stepProgress?: number
  children: ReactNode
}

/**
 * Two-column page: decorative side panel (desktop) and the `<main>` content. Landmarks, the
 * skip link and the per-screen document title come from here (WCAG 2.4.1/2.4.2, Titan #811).
 */
export function HeroPageTemplate({ step, total, title, subtitle, stepProgress, children }: HeroPageTemplateProps) {
  useEffect(() => {
    document.title = `${title} | ${SITE_NAME}`
  }, [title])

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col md:flex-row">
      <SkipLink />
      {/* Painel visual esquerdo - ocupa tela toda; repete o título, por isso não é um heading */}
      <aside aria-label={SITE_NAME} className="hidden md:flex w-5/12 relative overflow-hidden min-h-screen">
        <img src="/hero.jpeg" alt="" className="absolute inset-0 w-full h-full object-cover opacity-40" />
        <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-900/70 to-slate-950/20" />
        <div className="relative z-10 flex flex-col justify-between p-10 lg:p-16 text-white h-full">
          <div>
            <span className="inline-block text-sm font-bold uppercase tracking-wider bg-white/10 backdrop-blur-md px-4 py-2 rounded-full border border-white/20 mb-6">
              Plataforma Inclusiva
            </span>
            <p className="text-3xl md:text-4xl font-extrabold leading-tight">{title}</p>
            {subtitle && <p className="mt-4 text-slate-200 text-xl leading-relaxed">{subtitle}</p>}
          </div>
          <div className="text-slate-300 text-base border-t border-white/15 pt-6">
            Feito com carinho para a humanidade
          </div>
        </div>
      </aside>

      {/* Conteúdo direito ocupando todo o espaço */}
      <main id={MAIN_CONTENT_ID} tabIndex={-1} className="flex-1 bg-white min-h-screen flex flex-col focus:outline-none">
        <div className="flex-1 p-8 md:p-12 lg:p-16">
          <StepTemplate step={step} total={total} title={title} stepProgress={stepProgress}>
            <div className="space-y-8 h-full flex flex-col">
              {children}
            </div>
          </StepTemplate>
        </div>
      </main>
    </div>
  )
}
