import { KeyboardEvent as ReactKeyboardEvent, useCallback, useEffect, useId, useRef, useState } from 'react'
import { useFlow } from '../hooks/useFlow'
import { toIsoDate } from '../domain/eligibility'
import { usePresentation } from './PresentationContext'
import { HEURISTIC_NUMBERS, HEURISTICS, stepsByHeuristic, TOUR_STEPS, type TourStep } from './tourSteps'
import { screenTarget } from './tourScreens'

type Box = { top: number; left: number; width: number; height: number }

const SPOT_PADDING = 8
const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex="-1"])'

function prefersReducedMotion(): boolean {
  return typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

function isDesktop(): boolean {
  return window.innerWidth >= 768
}

/** Visible element for the step (the fallback when the target is hidden at this size). */
function findTarget(step: TourStep): HTMLElement | null {
  for (const id of [step.target, step.fallbackTarget]) {
    if (!id) continue
    const el = document.querySelector<HTMLElement>(`[data-tour="${id}"]`)
    if (el && el.getClientRects().length > 0) return el
  }
  return null
}

/** Scrolls the target into the part of the screen the card does not cover. */
function scrollToTarget(el: HTMLElement) {
  const rect = el.getBoundingClientRect()
  const behavior: ScrollBehavior = prefersReducedMotion() ? 'auto' : 'smooth'
  let offset: number
  if (isDesktop()) {
    offset = rect.height < window.innerHeight - 96 ? (window.innerHeight - rect.height) / 2 : 48
  } else {
    // Phones: the card is a bottom sheet over ~half of the screen; keep the target above it.
    offset = 16
  }
  window.scrollTo({ top: Math.max(0, window.scrollY + rect.top - offset), behavior })
}

/**
 * Presentation tour engine (Titan #948), dependency-free: a modal <dialog> (native focus
 * containment plus a Tab loop, Esc closes, ←/→ navigate) with a spotlight around
 * `[data-tour="<target>"]`. Each step may first drive the flow to its screen with demo
 * answers (tourScreens.ts). Smooth scrolling and the spotlight transition respect
 * prefers-reduced-motion. Rendered only while the presentation mode is on.
 */
export function HeuristicsTour() {
  const { tourOpen, stepIndex, setStepIndex, closeTour } = usePresentation()
  const { jump } = useFlow()
  const dialogRef = useRef<HTMLDialogElement>(null)
  const titleRef = useRef<HTMLHeadingElement>(null)
  const cardRef = useRef<HTMLDivElement>(null)
  const [box, setBox] = useState<Box | null>(null)
  const [missing, setMissing] = useState(false)
  const [showIndex, setShowIndex] = useState(false)
  const lastScreen = useRef('')
  const targetRef = useRef<HTMLElement | null>(null)
  const id = useId()
  const step = TOUR_STEPS[stepIndex] ?? TOUR_STEPS[0]
  const total = TOUR_STEPS.length

  // Open/close the modal dialog with the presentation state.
  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) return
    if (tourOpen && !dialog.open) {
      dialog.showModal()
      titleRef.current?.focus()
    } else if (!tourOpen && dialog.open) {
      dialog.close()
    }
    if (!tourOpen) {
      lastScreen.current = ''
      targetRef.current = null
      setBox(null)
    }
  }, [tourOpen])

  // Drive the app to the step's screen, then find and frame the target.
  useEffect(() => {
    if (!tourOpen) return
    const key = JSON.stringify(step.screen)
    if (key !== lastScreen.current) {
      lastScreen.current = key
      const target = screenTarget(step.screen, toIsoDate(new Date()))
      const current = window.location.hash || '#/'
      if (target.flow) jump(target.flow.state, target.flow.step)
      if (current !== target.hash) window.location.hash = target.hash
    }
    targetRef.current = null
    setMissing(false)
    // Each step starts at its title (the card scrolls on small screens).
    if (cardRef.current) cardRef.current.scrollTop = 0
    let cancelled = false
    let tries = 0
    const find = () => {
      if (cancelled) return
      const el = findTarget(step)
      if (el) {
        targetRef.current = el
        scrollToTarget(el)
        return
      }
      if (tries++ < 40) window.setTimeout(find, 50)
      else {
        setMissing(true)
        setBox(null)
      }
    }
    // Let React render the new screen first.
    window.setTimeout(find, 30)
    return () => {
      cancelled = true
    }
  }, [tourOpen, stepIndex, step, jump])

  // Follow the target while scrolling/resizing (one cheap rect read per frame).
  useEffect(() => {
    if (!tourOpen) return
    let frame = 0
    let previous = ''
    const loop = () => {
      const el = targetRef.current
      if (el && el.isConnected) {
        const r = el.getBoundingClientRect()
        const next = {
          top: r.top - SPOT_PADDING,
          left: r.left - SPOT_PADDING,
          width: r.width + SPOT_PADDING * 2,
          height: r.height + SPOT_PADDING * 2
        }
        const signature = `${Math.round(next.top)}:${Math.round(next.left)}:${Math.round(next.width)}:${Math.round(next.height)}`
        if (signature !== previous) {
          previous = signature
          setBox(next)
        }
      }
      frame = window.requestAnimationFrame(loop)
    }
    frame = window.requestAnimationFrame(loop)
    return () => window.cancelAnimationFrame(frame)
  }, [tourOpen])

  const go = useCallback(
    (index: number) => {
      const next = Math.min(total - 1, Math.max(0, index))
      setShowIndex(false)
      setStepIndex(next)
    },
    [setStepIndex, total]
  )

  const onKeyDown = (event: ReactKeyboardEvent<HTMLDialogElement>) => {
    if (event.key === 'ArrowRight') {
      event.preventDefault()
      go(stepIndex + 1)
      return
    }
    if (event.key === 'ArrowLeft') {
      event.preventDefault()
      go(stepIndex - 1)
      return
    }
    if (event.key === 'Tab') {
      // Keep Tab inside the card (the browser alone would also visit its own UI).
      const items = Array.from(dialogRef.current?.querySelectorAll<HTMLElement>(FOCUSABLE) ?? [])
      if (items.length === 0) return
      const first = items[0]
      const last = items[items.length - 1]
      if (event.shiftKey && (document.activeElement === first || !dialogRef.current?.contains(document.activeElement))) {
        event.preventDefault()
        last.focus()
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault()
        first.focus()
      }
    }
  }

  const index = stepsByHeuristic()
  const isLast = stepIndex === total - 1

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={`${id}-title`}
      aria-describedby={`${id}-ux`}
      data-testid="tour"
      onKeyDown={onKeyDown}
      onCancel={(event) => {
        event.preventDefault()
        closeTour()
      }}
      className="fixed inset-0 m-0 h-full max-h-none w-full max-w-none overflow-hidden bg-transparent p-0 backdrop:bg-transparent"
    >
      {/* Spotlight: a hole in a dark layer around the target (decorative). */}
      <div
        aria-hidden="true"
        data-testid="tour-spotlight"
        className="pointer-events-none fixed rounded-2xl motion-safe:transition-all motion-safe:duration-300"
        style={
          box && !missing
            ? {
                top: box.top,
                left: box.left,
                width: box.width,
                height: box.height,
                boxShadow: '0 0 0 4px #facc15, 0 0 0 9999px rgba(2, 6, 23, 0.6)'
              }
            : { top: 0, left: 0, width: '100%', height: '100%', background: 'rgba(2, 6, 23, 0.6)' }
        }
      />

      <div
        ref={cardRef}
        data-testid="tour-card"
        className="fixed inset-x-0 bottom-0 max-h-[52vh] overflow-y-auto rounded-t-3xl border-t-4 border-[#facc15] bg-white px-5 pt-5 shadow-2xl md:inset-x-auto md:bottom-6 md:left-6 md:max-h-[calc(100vh-3rem)] md:w-[min(30rem,38vw)] md:rounded-3xl md:border-4 md:px-7 md:pt-7"
      >
        <div className="flex items-start justify-between gap-3">
          <p className="text-base font-semibold text-slate-700" data-testid="tour-progress">
            Passo {stepIndex + 1} de {total}
          </p>
          <button
            type="button"
            onClick={closeTour}
            className="inline-flex min-h-[44px] items-center rounded-lg px-2 text-base font-semibold text-[#1d4ed8] underline underline-offset-4 focus:outline-none focus-visible:ring-4 focus-visible:ring-[#1d4ed8] focus-visible:ring-offset-2"
          >
            Fechar tour
          </button>
        </div>
        <p className="mt-1 inline-block rounded-full bg-[#dbeafe] px-3 py-1 text-base font-bold text-[#1e3a8a]" data-testid="tour-heuristic">
          Heurística {step.heuristic} · {HEURISTICS[step.heuristic]}
        </p>
        <h2 ref={titleRef} tabIndex={-1} id={`${id}-title`} className="mt-3 text-2xl font-extrabold leading-snug text-slate-900 focus:outline-none">
          {step.title}
        </h2>

        {showIndex ? (
          <nav aria-label="Índice das heurísticas" className="mt-4" data-testid="tour-index">
            <ol className="space-y-1">
              {HEURISTIC_NUMBERS.map((h) => {
                const steps = index[h]
                const current = step.heuristic === h
                return (
                  <li key={h}>
                    <button
                      type="button"
                      onClick={() => go(steps[0])}
                      aria-current={current ? 'step' : undefined}
                      className={`flex w-full min-h-[44px] items-center gap-3 rounded-xl px-3 py-2 text-left text-base focus:outline-none focus-visible:ring-4 focus-visible:ring-[#1d4ed8] focus-visible:ring-offset-2 ${
                        current ? 'bg-[#dbeafe] font-bold text-[#1e3a8a]' : 'text-slate-800 hover:bg-slate-100'
                      }`}
                    >
                      <span className="w-6 shrink-0 text-right font-bold">{h}.</span>
                      <span className="flex-1">{HEURISTICS[h]}</span>
                      <span className="shrink-0 text-sm text-slate-600">
                        {steps.length} {steps.length === 1 ? 'passo' : 'passos'}
                      </span>
                    </button>
                  </li>
                )
              })}
            </ol>
          </nav>
        ) : (
          <div className="mt-3 space-y-3">
            <div>
              <h3 className="text-base font-bold uppercase tracking-wide text-slate-600">O que a pessoa vê</h3>
              <p id={`${id}-ux`} className="text-lg leading-relaxed text-slate-800">
                {step.ux}
              </p>
            </div>
            <div>
              <h3 className="text-base font-bold uppercase tracking-wide text-slate-600">Como foi feito</h3>
              <p className="text-base leading-relaxed text-slate-800" data-testid="tour-technical">
                {step.technical}
              </p>
            </div>
            <p className="text-base text-slate-600">
              <span className="font-semibold">Como chegar: </span>
              {step.how}
            </p>
            {missing && (
              <p role="status" className="text-base font-semibold text-amber-900">
                Este elemento não aparece nesta tela agora.
              </p>
            )}
          </div>
        )}

        <p className="mt-3 hidden text-sm text-slate-600 md:block">Teclado: ← e → navegam, Esc fecha.</p>
        {/* Navigation stays at hand while the card scrolls (sticky footer). */}
        <div className="sticky bottom-0 -mx-5 mt-4 flex flex-wrap items-center gap-2 md:gap-3 border-t-2 border-slate-100 bg-white px-5 py-3 md:-mx-7 md:px-7">
          <button
            type="button"
            onClick={() => go(stepIndex - 1)}
            disabled={stepIndex === 0}
            className="min-h-[48px] rounded-2xl border border-slate-300 bg-white px-4 text-base md:px-5 md:text-lg font-semibold text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-400 focus:outline-none focus-visible:ring-4 focus-visible:ring-[#1d4ed8] focus-visible:ring-offset-2"
          >
            <span aria-hidden="true">← </span>Anterior
          </button>
          <button
            type="button"
            onClick={() => (isLast ? closeTour() : go(stepIndex + 1))}
            className="min-h-[48px] rounded-2xl bg-[#2563eb] px-4 text-base md:px-5 md:text-lg font-semibold text-white hover:bg-[#1d4ed8] focus:outline-none focus-visible:ring-4 focus-visible:ring-[#1d4ed8] focus-visible:ring-offset-2"
          >
            {isLast ? 'Concluir' : 'Próximo'}
            {!isLast && <span aria-hidden="true"> →</span>}
          </button>
          <button
            type="button"
            onClick={() => setShowIndex((v) => !v)}
            aria-expanded={showIndex}
            className="ml-auto min-h-[48px] rounded-2xl px-2 text-base md:text-lg font-semibold text-[#1d4ed8] underline underline-offset-4 focus:outline-none focus-visible:ring-4 focus-visible:ring-[#1d4ed8] focus-visible:ring-offset-2"
          >
            {showIndex ? 'Voltar ao passo' : 'Índice'}
          </button>
        </div>
        <p aria-live="polite" className="sr-only">
          {`Passo ${stepIndex + 1} de ${total}: ${step.title}`}
        </p>
      </div>
    </dialog>
  )
}
