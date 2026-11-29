import { useEffect, useId, useRef } from 'react'
import { Button } from '../atoms/Button'

type ConfirmDialogProps = {
  open: boolean
  title: string
  description: string
  confirmLabel: string
  cancelLabel?: string
  onConfirm: () => void
  onCancel: () => void
}

/**
 * Confirmation before a destructive action (Nielsen heuristics 3 and 5, Titan #948), on the
 * native modal `<dialog>`: the page behind is inert, Tab stays inside and Esc cancels. Focus
 * starts on the safe choice ("Cancelar") and the browser returns it to the opener on close.
 */
export function ConfirmDialog({ open, title, description, confirmLabel, cancelLabel = 'Cancelar', onConfirm, onCancel }: ConfirmDialogProps) {
  const ref = useRef<HTMLDialogElement>(null)
  const cancelRef = useRef<HTMLButtonElement>(null)
  const id = useId()

  useEffect(() => {
    const dialog = ref.current
    if (!dialog) return
    if (open && !dialog.open) {
      if (typeof dialog.showModal === 'function') dialog.showModal()
      else dialog.setAttribute('open', '')
      cancelRef.current?.focus()
    } else if (!open && dialog.open) {
      if (typeof dialog.close === 'function') dialog.close()
      else dialog.removeAttribute('open')
    }
  }, [open])

  return (
    <dialog
      ref={ref}
      role="alertdialog"
      aria-labelledby={`${id}-title`}
      aria-describedby={`${id}-desc`}
      data-testid="confirm-dialog"
      onCancel={(event) => {
        event.preventDefault()
        onCancel()
      }}
      className="m-auto w-[calc(100%-2rem)] max-w-xl rounded-2xl border-2 border-slate-200 bg-white p-6 md:p-8 shadow-2xl backdrop:bg-slate-950/60"
    >
      <h2 id={`${id}-title`} className="text-2xl font-bold text-slate-900">
        {title}
      </h2>
      <p id={`${id}-desc`} className="mt-3 text-xl text-slate-700 leading-relaxed">
        {description}
      </p>
      <div className="mt-8 flex flex-col-reverse sm:flex-row sm:justify-end gap-4">
        <Button ref={cancelRef} type="button" variant="secondary" onClick={onCancel}>
          {cancelLabel}
        </Button>
        <Button type="button" variant="primary" onClick={onConfirm}>
          {confirmLabel}
        </Button>
      </div>
    </dialog>
  )
}
