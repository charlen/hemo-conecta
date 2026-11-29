import { useEffect, useRef } from 'react'
import { useFlow } from '../hooks/useFlow'
import { HeuristicsTour } from './HeuristicsTour'
import { usePresentation } from './PresentationContext'

const pill =
  'inline-flex min-h-[48px] items-center rounded-full px-5 text-base font-semibold shadow-lg focus:outline-none focus-visible:ring-4 focus-visible:ring-[#1d4ed8] focus-visible:ring-offset-2'

/**
 * Floating controls of the presentation mode (Titan #948): "Tour das heurísticas" and
 * "Sair do modo apresentação". Rendered only while the mode is on; the public never sees it.
 */
export function PresentationLayer() {
  const { active, tourOpen, openTour, exit } = usePresentation()
  const { restart } = useFlow()
  const tourButton = useRef<HTMLButtonElement>(null)
  const wasOpen = useRef(false)

  // Back to the launcher when the tour closes (the dialog would restore focus too).
  useEffect(() => {
    // Next frame: after the dialog closed and restored its own focus.
    if (wasOpen.current && !tourOpen) window.requestAnimationFrame(() => tourButton.current?.focus())
    wasOpen.current = tourOpen
  }, [tourOpen])

  if (!active) return null

  return (
    <>
      {/* Room at the end of the page so the floating buttons never cover the last action. */}
      <div aria-hidden="true" className="h-24" />
      <aside aria-label="Modo apresentação" data-testid="presentation-controls" className={`fixed bottom-4 right-4 z-40 ${tourOpen ? 'opacity-0' : ''} flex flex-col items-end gap-2 sm:flex-row sm:items-center`}>
        <button type="button" ref={tourButton} onClick={() => openTour()} className={`${pill} bg-[#1e3a8a] text-white hover:bg-[#1d4ed8]`}>
          Tour das heurísticas
        </button>
        <button
          type="button"
          onClick={() => {
            exit()
            restart()
            window.location.hash = '#/'
          }}
          className={`${pill} border-2 border-slate-300 bg-white text-slate-800 hover:bg-slate-50`}
        >
          Sair do modo apresentação
        </button>
      </aside>
      <HeuristicsTour />
    </>
  )
}
