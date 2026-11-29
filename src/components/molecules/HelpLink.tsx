import { HELP_HASH } from '../../hooks/useHashRoute'

/**
 * "Ajuda" link to the FAQ. Same tab: the flow keeps its answers and position, and the help
 * page has "Voltar para onde eu estava".
 */
export function HelpLink({ className = '', children = 'Ajuda' }: { className?: string; children?: string }) {
  return (
    <a
      href={HELP_HASH}
      data-tour="help-link"
      className={`inline-flex items-center gap-2 min-h-[44px] px-1 text-lg font-semibold text-[#1d4ed8] underline underline-offset-4 hover:text-[#1e3a8a] rounded-lg focus:outline-none focus-visible:ring-4 focus-visible:ring-[#1d4ed8] focus-visible:ring-offset-2 ${className}`}
    >
      <span aria-hidden="true" className="inline-flex h-6 w-6 items-center justify-center rounded-full border-2 border-current text-sm font-bold no-underline">
        ?
      </span>
      {children}
    </a>
  )
}
