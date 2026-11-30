import { useCallback, useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { AnimatePresence, motion } from 'motion/react'
import type { Project } from '../content/projects'
import { mockups } from './mockups'
import { ProjectLinks } from './ProjectLinks'
import { ArrowIcon, StatusTag } from './ui'
import { SMOOTH, spring, useMotionPref } from '../lib/motion'

type Inset = { top: number; right: number; bottom: number; left: number }

/**
 * "Open project": the card grows into a full-screen view of the project — a numbered list of
 * its screens beside a large preview, then what it does, what's next, the stack and the links.
 * Built on a native <dialog> (page inert, focus contained); Escape or "Back" plays the reverse
 * animation back into the card and returns focus to the button that opened it.
 */
export function ProjectReveal({ project }: { project: Project }) {
  const { reduced } = useMotionPref()
  const btn = useRef<HTMLButtonElement>(null)
  const dlg = useRef<HTMLDialogElement>(null)
  const [open, setOpen] = useState(false)
  const [from, setFrom] = useState<Inset | null>(null)
  const [i, setI] = useState(0)
  const green = project.accent === 'green'
  const screens = project.screens
  const screen = screens[i]
  const proven = project.features.filter((f) => f.status === 'implemented' || f.status === 'documented')
  const upcoming = project.features.filter((f) => f.status === 'planned' || f.status === 'development')
  const code = project.slug === 'agri-yield-pro' ? 'AGRI_YIELD // PROTOTYPE' : project.slug === 'aravinth-os' ? 'ARAVINTH_OS // WORKSPACE' : 'SITTO // CAMPUS'

  const openIt = () => {
    // grow out of the card the button sits in
    const r = btn.current?.closest('article')?.getBoundingClientRect()
    if (r) setFrom({ top: Math.max(0, r.top), left: Math.max(0, r.left), right: Math.max(0, window.innerWidth - r.right), bottom: Math.max(0, window.innerHeight - r.bottom) })
    setI(0)
    setOpen(true)
  }
  const close = useCallback(() => setOpen(false), [])

  useEffect(() => {
    const d = dlg.current
    if (!d || !open) return
    d.showModal()
    // showModal would focus the scrollable panel itself; start on "Back" instead
    d.querySelector<HTMLElement>('[data-autofocus]')?.focus()
    document.body.style.overflow = 'hidden'
    const onCancel = (e: Event) => {
      e.preventDefault() // let the closing animation play first
      setOpen(false)
    }
    d.addEventListener('cancel', onCancel)
    return () => d.removeEventListener('cancel', onCancel)
  }, [open])

  const finished = () => {
    // after the closing animation: release the page and hand focus back
    dlg.current?.close()
    document.body.style.overflow = ''
    btn.current?.focus()
  }

  const clip = (r: Inset | null) => (r ? `inset(${r.top}px ${r.right}px ${r.bottom}px ${r.left}px round 28px)` : 'inset(0px 0px 0px 0px round 0px)')
  const full = 'inset(0px 0px 0px 0px round 0px)'

  const step = (d: number) => setI((n) => (n + d + screens.length) % screens.length)

  return (
    <>
      <motion.button
        ref={btn}
        type="button"
        onClick={openIt}
        whileTap={{ scale: 0.95 }}
        transition={spring}
        aria-haspopup="dialog"
        className="group/open inline-flex items-center gap-2 rounded-full border border-line px-4 py-2.5 text-sm font-semibold text-cream-2 transition-colors hover:text-cream cursor-pointer"
      >
        {/* a small "door" that swings open on hover */}
        <span className="relative block h-4 w-3 [perspective:60px]" aria-hidden="true">
          <span className="absolute inset-0 rounded-[2px] border border-current" />
          <span className="absolute inset-0 origin-left rounded-[2px] bg-current opacity-80 transition-transform duration-500 [transition-timing-function:cubic-bezier(0.22,1,0.36,1)] group-hover/open:[transform:rotateY(-70deg)] group-focus-visible/open:[transform:rotateY(-70deg)]" />
        </span>
        Open project<span className="sr-only">: {project.name}</span>
      </motion.button>

      <dialog
        ref={dlg}
        aria-labelledby={`reveal-${project.slug}`}
        className="fixed inset-0 m-0 h-dvh max-h-none w-screen max-w-none bg-transparent p-0 text-cream backdrop:bg-transparent"
      >
        <AnimatePresence onExitComplete={finished}>
          {open && (
            <motion.div
              key="reveal"
              data-lenis-prevent
              className="h-full overflow-y-auto bg-ink"
              initial={reduced ? { opacity: 0 } : { clipPath: clip(from) }}
              animate={reduced ? { opacity: 1 } : { clipPath: full }}
              exit={reduced ? { opacity: 0 } : { clipPath: clip(from) }}
              transition={{ duration: reduced ? 0.2 : 0.75, ease: [0.76, 0, 0.24, 1] }}
              onKeyDown={(e) => {
                if (e.target instanceof HTMLElement && e.target.closest('[data-screen-list]') && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
                  e.preventDefault()
                  step(e.key === 'ArrowDown' ? 1 : -1)
                }
              }}
            >
              {/* top bar */}
              <div className="glass sticky top-0 z-10 rounded-none border-x-0 border-t-0">
                <div className="container-x flex h-16 items-center justify-between gap-4">
                  <button type="button" onClick={close} data-autofocus className="inline-flex min-h-11 items-center gap-2 rounded-full border border-line px-4 text-sm font-semibold cursor-pointer">
                    <span aria-hidden="true">←</span> Back to projects
                  </button>
                  <span className="hidden font-mono text-[11px] tracking-wider text-muted sm:inline">{code} · Esc to close</span>
                </div>
              </div>

              <motion.div
                className="container-x pb-20 pt-8 md:pt-12"
                initial={{ opacity: 0, y: reduced ? 0 : 24 }}
                animate={{ opacity: 1, y: 0, transition: { delay: reduced ? 0 : 0.45, duration: 0.6, ease: SMOOTH } }}
                exit={{ opacity: 0, transition: { duration: 0.15 } }}
              >
                {/* title */}
                <div className="flex flex-wrap items-center gap-2">
                  <span className={`rounded-full border px-2.5 py-0.5 font-mono text-[10px] uppercase tracking-wider ${green ? 'border-leaf/40 bg-leaf/10 text-leaf' : 'border-accent/40 bg-accent/10 text-accent'}`}>{project.type}</span>
                  {project.overview.team && <span className="font-mono text-[11px] text-muted">{project.overview.team}</span>}
                </div>
                <h2 id={`reveal-${project.slug}`} className="mt-4 font-display text-4xl font-bold tracking-tight sm:text-6xl">
                  {project.name}
                </h2>
                <p className="mt-3 max-w-3xl font-display text-xl font-semibold text-cream-2 sm:text-2xl">{project.caseTitle}</p>
                <p className="mt-3 max-w-3xl leading-relaxed text-cream-2">{project.summary}</p>
                {project.overview.context && <p className="mt-2 max-w-3xl text-sm text-muted">{project.overview.context}</p>}

                {/* screens: list + large preview */}
                <div className="mt-10 grid gap-6 lg:grid-cols-[18rem_1fr]">
                  <div className="order-2 lg:order-1">
                    <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-muted">Screens · {screens.length}</p>
                    <ol data-screen-list className="mt-3 grid gap-1.5 sm:grid-cols-2 lg:grid-cols-1" aria-label={`${project.name} screens`}>
                      {screens.map((s, n) => {
                        const on = n === i
                        return (
                          <li key={s.title}>
                            <button
                              type="button"
                              onClick={() => setI(n)}
                              aria-pressed={on}
                              className={`relative flex min-h-11 w-full items-center gap-3 rounded-[var(--radius-md)] px-3 py-2.5 text-left text-sm shadow-none transition-colors hover:shadow-none cursor-pointer ${on ? 'text-ink' : 'text-cream-2 hover:bg-ink-3/70 hover:text-cream'}`}
                            >
                              {on && <motion.span layoutId={`reveal-pill-${project.slug}`} className="absolute inset-0 rounded-[var(--radius-md)] bg-cream" transition={spring} aria-hidden="true" />}
                              <span className="relative font-mono text-[10px] opacity-60">{String(n + 1).padStart(2, '0')}</span>
                              <span className="relative min-w-0 flex-1 font-medium">{s.title}</span>
                              {!s.image && <span className="relative font-mono text-[9px] uppercase tracking-wider opacity-60">Concept</span>}
                            </button>
                          </li>
                        )
                      })}
                    </ol>
                    <p className="mt-3 hidden font-mono text-[10px] text-muted lg:block">↑ ↓ to switch screens</p>
                  </div>

                  <figure className="order-1 min-w-0 lg:order-2">
                    <div className="panel relative grid min-h-[14rem] place-items-center overflow-hidden rounded-[var(--radius-lg)] p-2 sm:p-3">
                      <AnimatePresence mode="wait" initial={false}>
                        <motion.div
                          key={screen.title}
                          className="w-full"
                          initial={{ opacity: 0, scale: reduced ? 1 : 0.98 }}
                          animate={{ opacity: 1, scale: 1 }}
                          exit={{ opacity: 0, scale: reduced ? 1 : 1.01 }}
                          transition={{ duration: 0.3, ease: SMOOTH }}
                        >
                          {screen.image ? (
                            <img
                              src={screen.image.src}
                              width={screen.image.width}
                              height={screen.image.height}
                              alt={screen.image.alt}
                              className={`mx-auto block h-auto rounded-[var(--radius-md)] ${screen.image.height > screen.image.width ? 'max-h-[70vh] w-auto' : 'w-full'}`}
                            />
                          ) : (
                            (() => {
                              const M = screen.mockup ? mockups[screen.mockup] : null
                              return M ? <M /> : null
                            })()
                          )}
                        </motion.div>
                      </AnimatePresence>
                    </div>
                    <figcaption className="mt-4">
                      <div className="flex flex-wrap items-center gap-2">
                        <StatusTag status={screen.image ? 'screenshot' : 'illustrative'} />
                        <span className="font-display text-lg font-bold">{screen.title}</span>
                      </div>
                      <p className="mt-2 text-sm leading-relaxed text-cream-2">{screen.caption}</p>
                      {screen.note && <p className="mt-2 text-sm text-warn">{screen.note}</p>}
                      {screen.annotations.length > 0 && (
                        <ul className="mt-3 flex flex-wrap gap-1.5">
                          {screen.annotations.map((a) => (
                            <li key={a} className="rounded-full border border-line bg-ink-2 px-2.5 py-1 text-xs text-cream-2">{a}</li>
                          ))}
                        </ul>
                      )}
                    </figcaption>
                  </figure>
                </div>

                {/* facts */}
                <div className="mt-14 grid gap-10 border-t border-line pt-10 lg:grid-cols-2">
                  <div>
                    <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-muted">What it does</p>
                    <ul className="mt-3 space-y-2.5">
                      {proven.map((f) => (
                        <li key={f.label} className="flex flex-wrap items-start justify-between gap-2 text-sm text-cream-2">
                          <span className="min-w-0 flex-1">
                            {f.label}
                            {f.note && <span className="block text-xs text-muted">{f.note}</span>}
                          </span>
                          <StatusTag status={f.status} />
                        </li>
                      ))}
                    </ul>
                  </div>
                  <div>
                    {upcoming.length > 0 && (
                      <>
                        <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-muted">Next / in progress</p>
                        <ul className="mt-3 space-y-2.5">
                          {upcoming.map((f) => (
                            <li key={f.label} className="flex flex-wrap items-start justify-between gap-2 text-sm text-cream-2">
                              <span className="min-w-0 flex-1">{f.label}</span>
                              <StatusTag status={f.status} />
                            </li>
                          ))}
                        </ul>
                      </>
                    )}
                    <p className={`font-mono text-[10px] uppercase tracking-[0.18em] text-muted ${upcoming.length ? 'mt-8' : ''}`}>Tech stack</p>
                    <ul className="mt-3 flex flex-wrap gap-1.5">
                      {project.stack.map((s) => (
                        <li key={s} className="rounded-md border border-line bg-ink-3/60 px-2 py-0.5 font-mono text-[11px] text-cream-2">{s}</li>
                      ))}
                    </ul>
                    <div className="mt-8">
                      <ProjectLinks links={project.links} name={project.name} compact />
                    </div>
                  </div>
                </div>

                <div className="mt-12 flex flex-wrap items-center gap-3 border-t border-line pt-8">
                  <Link
                    to={`/work/${project.slug}`}
                    onClick={() => {
                      dlg.current?.close()
                      document.body.style.overflow = ''
                    }}
                    className="inline-flex items-center gap-2 rounded-full bg-accent px-5 py-2.5 text-sm font-semibold text-ink"
                  >
                    Read the full case study <ArrowIcon />
                  </Link>
                  <button type="button" onClick={close} className="inline-flex min-h-11 items-center rounded-full border border-line px-5 text-sm font-semibold cursor-pointer">
                    Back to projects
                  </button>
                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>
      </dialog>
    </>
  )
}
