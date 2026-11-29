import { MouseEvent } from 'react'

/** Id of the page's main content (`<main>`), target of {@link SkipLink}. */
export const MAIN_CONTENT_ID = 'conteudo'

/**
 * "Pular para o conteúdo" (WCAG 2.4.1, Titan #811): first focusable element, visible only on
 * keyboard focus. The app routes by hash (`#/sair`), so instead of following `#conteudo`
 * (which would change the route) it moves focus to the main landmark.
 */
export function SkipLink() {
  const handleClick = (event: MouseEvent<HTMLAnchorElement>) => {
    event.preventDefault()
    const main = document.getElementById(MAIN_CONTENT_ID)
    main?.focus()
    main?.scrollIntoView()
  }
  return (
    <a
      href={`#${MAIN_CONTENT_ID}`}
      onClick={handleClick}
      className="sr-only focus:not-sr-only focus:fixed focus:top-4 focus:left-4 focus:z-50 focus:inline-flex focus:items-center focus:min-h-[56px] focus:px-6 focus:py-3 focus:rounded-2xl focus:bg-white focus:text-xl focus:font-bold focus:text-[#1e3a8a] focus:shadow-lg focus:outline-none focus:ring-4 focus:ring-[#1d4ed8]"
    >
      Pular para o conteúdo
    </a>
  )
}
