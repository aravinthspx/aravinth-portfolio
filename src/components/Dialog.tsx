import { useEffect, useId, useRef, type ReactNode } from 'react'

/**
 * Accessible modal built on the native <dialog> element: showModal() makes the rest of the
 * page inert, Escape closes it, and focus returns to the element that opened it.
 */
export function Dialog({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null)
  const returnTo = useRef<HTMLElement | null>(null)
  const titleId = useId() // unique per dialog: many dialogs share the page

  useEffect(() => {
    const d = ref.current
    if (!d) return
    if (open && !d.open) {
      returnTo.current = document.activeElement as HTMLElement
      d.showModal()
      document.body.style.overflow = 'hidden'
      d.querySelector<HTMLElement>('[data-autofocus]')?.focus()
    } else if (!open && d.open) {
      d.close()
    }
  }, [open])

  useEffect(() => {
    const d = ref.current
    if (!d) return
    const handleClose = () => {
      document.body.style.overflow = ''
      returnTo.current?.focus()
      onClose()
    }
    d.addEventListener('close', handleClose)
    return () => d.removeEventListener('close', handleClose)
  }, [onClose])

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onClick={(e) => e.target === ref.current && ref.current?.close()}
      className="glass-dialog m-auto w-[min(64rem,calc(100vw-1.5rem))] max-h-[calc(100dvh-1.5rem)] overflow-hidden rounded-[var(--radius-xl)] p-0 text-cream"
    >
      <div className="flex items-center justify-between gap-4 border-b border-line/70 px-5 py-4">
        <h2 id={titleId} className="min-w-0 font-display text-lg font-semibold">
          {title}
        </h2>
        <button
          type="button"
          data-autofocus
          onClick={() => ref.current?.close()}
          className="glass grid size-11 shrink-0 place-items-center rounded-full cursor-pointer"
          aria-label={`Close: ${title}`}
        >
          <svg viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
            <path d="M6 6l12 12M18 6 6 18" />
          </svg>
        </button>
      </div>
      <div data-lenis-prevent className="max-h-[calc(100dvh-7rem)] overflow-auto p-4 sm:p-6">{children}</div>
    </dialog>
  )
}
