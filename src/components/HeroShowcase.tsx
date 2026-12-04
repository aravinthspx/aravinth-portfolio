import { useEffect, useRef, useState } from 'react'
import type { MouseEvent, PointerEvent as ReactPointerEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { AnimatePresence, motion, useMotionTemplate, useMotionValue, useSpring, useTransform } from 'motion/react'
import { SMOOTH, spring, useMotionPref } from '../lib/motion'
import { projects } from '../content/projects'

/**
 * Hero visual: the three projects shown inside a code-editor workspace.
 * - Explorer (folders), tabs, a live preview of the real screenshot, a terminal that types
 *   what each app does, and a status bar with the project's real stack.
 * - Auto-cycles every few seconds (paused on hover / focus); tabs and folders switch by hand.
 * - The whole window tilts towards the pointer; clicking the preview opens the case study.
 */

type Key = 'agri' | 'sitto' | 'os'

const WINDOWS: Record<Key, { slug: string; src: string; w: number; h: number; name: string; dir: string; file: string; to: string; alt: string; dot: string; log: string[] }> = {
  agri: {
    slug: 'agri-yield-pro', src: '/images/agri/v2-dashboard-800.webp', w: 800, h: 364, name: 'Agri-Yield Pro', dir: 'agri-yield-pro', file: 'dashboard.tsx', to: '/work/agri-yield-pro', dot: 'text-leaf',
    alt: 'Agri-Yield Pro dashboard with crop progress, estimated yield and the daily task list',
    log: ['live weather for the farm', 'crop plan → daily tasks', 'harvest → live mandi prices', 'Krishi Mitra · அ · తె · ಕ · EN'],
  },
  sitto: {
    slug: 'sitto', src: '/images/sitto/home-800.webp', w: 800, h: 369, name: 'SITTO', dir: 'sitto', file: 'home.jsx', to: '/work/sitto', dot: 'text-accent',
    alt: 'SITTO campus space-booking home screen screenshot',
    log: ['choose a building → lab or reading hall', 'select seat, date & duration', 'QR check-in pass', 'admin scanner checks you in'],
  },
  os: {
    slug: 'aravinth-os', src: '/images/student-os/dashboard-800.webp', w: 800, h: 450, name: 'Aravinth OS', dir: 'aravinth-os', file: 'dashboard.tsx', to: '/work/aravinth-os', dot: 'text-accent-2',
    alt: 'Aravinth OS (Student OS) dashboard in demo mode with exam countdown and study progress',
    log: ['classes, exams & reminders', 'upload and search notes', 'revise with spaced cards', 'AI suggests · you approve'],
  },
}

const ORDER: Key[] = ['agri', 'sitto', 'os']
const CYCLE = 6 // seconds between swaps
const stackOf = (k: Key) => projects.find((p) => p.slug === WINDOWS[k].slug)?.stack ?? []

/** Types the project's log lines one after another. */
function Terminal({ k, reduced }: { k: Key; reduced: boolean }) {
  const w = WINDOWS[k]
  const lines = [`$ npm run dev --workspace ${w.dir}`, ...w.log.map((l) => `✓ ${l}`)]
  const total = lines.reduce((n, l) => n + l.length, 0)
  const [n, setN] = useState(reduced ? total : 0)

  useEffect(() => {
    if (reduced) {
      setN(total)
      return
    }
    setN(0)
    const t = window.setInterval(() => setN((v) => (v >= total ? v : v + 2)), 22)
    return () => window.clearInterval(t)
  }, [k, reduced, total])

  let left = n
  return (
    <div className="h-full overflow-hidden px-3 py-2 font-mono text-[10px] leading-[1.7] sm:text-[11px]" aria-hidden="true">
      {lines.map((l, i) => {
        const shown = l.slice(0, Math.max(0, left))
        const typing = left > 0 && left < l.length
        left -= l.length
        if (!shown) return null
        return (
          <div key={i} className={`truncate ${i === 0 ? 'text-cream' : 'text-muted'}`}>
            {i === 0 ? <span className="text-cream/50">~/projects </span> : null}
            {i === 0 ? shown : <><span className="text-leaf">{shown.slice(0, 1)}</span>{shown.slice(1)}</>}
            {typing && <span className="ml-px inline-block h-3 w-1.5 translate-y-0.5 animate-pulse bg-cream" />}
          </div>
        )
      })}
      {n >= total && (
        <div className="text-cream/50">
          ~/projects <span className="ml-px inline-block h-3 w-1.5 translate-y-0.5 animate-pulse bg-cream" />
        </div>
      )}
    </div>
  )
}

function Preview({ k, onOpen, reduced }: { k: Key; onOpen: () => void; reduced: boolean }) {
  const w = WINDOWS[k]
  const gx = useMotionValue(50)
  const gy = useMotionValue(50)
  const glare = useMotionTemplate`radial-gradient(380px circle at ${gx}% ${gy}%, rgba(255,255,255,0.45), transparent 45%)`
  const move = (e: ReactPointerEvent<HTMLAnchorElement>) => {
    const r = e.currentTarget.getBoundingClientRect()
    gx.set(((e.clientX - r.left) / r.width) * 100)
    gy.set(((e.clientY - r.top) / r.height) * 100)
  }
  const click = (e: MouseEvent<HTMLAnchorElement>) => {
    e.preventDefault()
    onOpen()
  }

  return (
    <a
      href={w.to}
      onClick={click}
      onPointerMove={move}
      className="group/win relative block h-full overflow-hidden bg-ink focus-visible:outline-2 focus-visible:-outline-offset-2"
      aria-label={`${w.name} case study`}
    >
      {/* faint grid behind the preview */}
      <span aria-hidden="true" className="absolute inset-0 opacity-40 [background-image:linear-gradient(var(--color-line)_1px,transparent_1px),linear-gradient(90deg,var(--color-line)_1px,transparent_1px)] [background-size:18px_18px]" />
      <AnimatePresence mode="popLayout" initial={false}>
        <motion.div
          key={k}
          className="absolute inset-0 flex items-center justify-center p-2.5"
          initial={reduced ? { opacity: 0 } : { opacity: 0, clipPath: 'inset(0 0 100% 0)' }}
          animate={reduced ? { opacity: 1 } : { opacity: 1, clipPath: 'inset(0 0 0% 0)' }}
          exit={{ opacity: 0, transition: { duration: 0.25 } }}
          transition={{ duration: 0.7, ease: SMOOTH }}
        >
          <img
            src={w.src}
            width={w.w}
            height={w.h}
            alt={w.alt}
            className="max-h-full w-auto max-w-full rounded-md border border-line shadow-[0_20px_40px_-20px_rgba(0,0,0,0.6)] transition-transform duration-700 [transition-timing-function:cubic-bezier(0.22,1,0.36,1)] group-hover/win:scale-[1.03]"
          />
          {/* scanline that "renders" the new screen */}
          {!reduced && (
            <motion.span
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 h-10 bg-gradient-to-b from-transparent via-cream/25 to-transparent"
              initial={{ top: '-10%', opacity: 1 }}
              animate={{ top: '105%', opacity: 0 }}
              transition={{ duration: 0.75, ease: SMOOTH }}
            />
          )}
        </motion.div>
      </AnimatePresence>
      <motion.span aria-hidden="true" className="pointer-events-none absolute inset-0 opacity-0 mix-blend-soft-light transition-opacity duration-500 group-hover/win:opacity-100" style={{ background: glare }} />
      <span className="pointer-events-none absolute left-2 top-2 rounded bg-ink/80 px-1.5 py-0.5 font-mono text-[9px] uppercase tracking-[0.16em] text-muted">
        <span className="mr-1 inline-block size-1.5 animate-pulse rounded-full bg-leaf align-middle" />preview
      </span>
      <span className="pointer-events-none absolute bottom-3 left-1/2 -translate-x-1/2 translate-y-2 whitespace-nowrap rounded-full bg-cream px-3.5 py-1.5 font-mono text-[10px] uppercase tracking-[0.16em] text-ink opacity-0 shadow-lg transition-all duration-300 group-hover/win:translate-y-0 group-hover/win:opacity-100 group-focus-visible/win:opacity-100">
        Open case study →
      </span>
    </a>
  )
}

function Clock() {
  const fmt = () => new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Kolkata' }).format(new Date())
  const [t, setT] = useState(fmt)
  useEffect(() => {
    const id = window.setInterval(() => setT(fmt()), 30_000)
    return () => window.clearInterval(id)
  }, [])
  return <span>IST {t}</span>
}

export function HeroShowcase() {
  const { reduced } = useMotionPref()
  const navigate = useNavigate()
  const [front, setFront] = useState<Key>('sitto')
  const [hover, setHover] = useState(false)
  const stage = useRef<HTMLDivElement>(null)

  // pointer → tilt
  const px = useMotionValue(0)
  const py = useMotionValue(0)
  const sx = useSpring(px, { stiffness: 120, damping: 20, mass: 0.6 })
  const sy = useSpring(py, { stiffness: 120, damping: 20, mass: 0.6 })
  const rotateY = useTransform(sx, [-1, 1], [-9, 9])
  const rotateX = useTransform(sy, [-1, 1], [7, -7])

  const onMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (reduced || e.pointerType === 'touch' || !stage.current) return
    const r = stage.current.getBoundingClientRect()
    px.set(((e.clientX - r.left) / r.width) * 2 - 1)
    py.set(((e.clientY - r.top) / r.height) * 2 - 1)
  }
  const onLeave = () => {
    setHover(false)
    px.set(0)
    py.set(0)
  }

  const paused = hover || reduced
  useEffect(() => {
    if (paused) return
    const t = window.setTimeout(() => setFront((f) => ORDER[(ORDER.indexOf(f) + 1) % ORDER.length]), CYCLE * 1000)
    return () => window.clearTimeout(t)
  }, [front, paused])

  const w = WINDOWS[front]
  const stack = stackOf(front)

  return (
    <div className="relative mx-auto w-full max-w-[36rem] [perspective:1400px]">
      <motion.div
        ref={stage}
        className="relative [transform-style:preserve-3d]"
        style={{ rotateX, rotateY }}
        initial={reduced ? false : { opacity: 0, y: 40, rotateX: 18 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.9, ease: SMOOTH }}
        onPointerEnter={() => setHover(true)}
        onPointerMove={onMove}
        onPointerLeave={onLeave}
        onFocus={() => setHover(true)}
        onBlur={() => setHover(false)}
      >
        <div className="glow-accent pointer-events-none absolute inset-[10%] rounded-full blur-3xl" style={{ transform: 'translateZ(-80px)' }} aria-hidden="true" />

        <div className="relative overflow-hidden rounded-xl border border-line bg-ink-2 shadow-[0_40px_80px_-30px_rgba(0,0,0,0.6)]">
          {/* title bar */}
          <div className="flex items-center gap-2 border-b border-line bg-ink-3/80 px-3 py-2 font-mono text-[10px] text-muted">
            <span className="flex gap-1.5" aria-hidden="true">
              <span className="size-2 rounded-full bg-cream/20" />
              <span className="size-2 rounded-full bg-cream/20" />
              <span className="size-2 rounded-full bg-cream/20" />
            </span>
            <span className="mx-auto truncate">~/aravinth/projects — workspace</span>
            <span className="hidden sm:inline">⎇ main</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-[9.5rem_1fr]">
            {/* explorer */}
            <nav className="hidden border-r border-line bg-ink-3/40 py-2 font-mono text-[10.5px] sm:block" aria-label="Projects">
              <p className="px-3 pb-1.5 text-[9px] uppercase tracking-[0.2em] text-muted/70">Explorer</p>
              <p className="px-3 text-muted">▾ projects/</p>
              <ul>
                {ORDER.map((k) => {
                  const on = k === front
                  return (
                    <li key={k}>
                      <button
                        type="button"
                        onClick={() => setFront(k)}
                        aria-pressed={on}
                        className={`relative flex w-full items-center gap-1.5 py-1 pl-5 pr-2 text-left transition-colors ${on ? 'text-cream' : 'text-muted hover:text-cream'}`}
                      >
                        {on && <motion.span layoutId="explorer-hl" className="absolute inset-0 border-l-2 border-cream bg-cream/[0.07]" transition={spring} aria-hidden="true" />}
                        <span className="relative">{on ? '▾' : '▸'}</span>
                        <span className={`relative ${WINDOWS[k].dot}`}>■</span>
                        <span className="relative truncate">{WINDOWS[k].dir}/</span>
                      </button>
                      <AnimatePresence initial={false}>
                        {on && (
                          <motion.ul
                            className="overflow-hidden text-muted"
                            initial={{ height: 0, opacity: 0 }}
                            animate={{ height: 'auto', opacity: 1 }}
                            exit={{ height: 0, opacity: 0 }}
                            transition={{ duration: 0.35, ease: SMOOTH }}
                            aria-hidden="true"
                          >
                            <li className="truncate py-0.5 pl-10 text-cream-2">{WINDOWS[k].file}</li>
                            <li className="truncate py-0.5 pl-10">README.md</li>
                          </motion.ul>
                        )}
                      </AnimatePresence>
                    </li>
                  )
                })}
              </ul>
              <p className="mt-3 px-3 pb-1 text-[9px] uppercase tracking-[0.2em] text-muted/70">Stack</p>
              <ul className="px-3 text-muted" aria-label={`${w.name} stack`}>
                <AnimatePresence mode="popLayout" initial={false}>
                  {stack.slice(0, 6).map((s, i) => (
                    <motion.li
                      key={front + s}
                      className="truncate py-px"
                      initial={reduced ? false : { opacity: 0, x: -8 }}
                      animate={{ opacity: 1, x: 0, transition: { delay: 0.05 * i, duration: 0.3 } }}
                      exit={{ opacity: 0, transition: { duration: 0.1 } }}
                    >
                      <span className="text-cream/40">·</span> {s}
                    </motion.li>
                  ))}
                </AnimatePresence>
              </ul>
            </nav>

            <div className="flex min-w-0 flex-col">
              {/* tabs */}
              <div className="flex border-b border-line bg-ink-3/30 font-mono text-[10px]" role="group" aria-label="Show project">
                {ORDER.map((k) => {
                  const on = k === front
                  return (
                    <button
                      key={k}
                      type="button"
                      onClick={() => setFront(k)}
                      aria-pressed={on}
                      className={`relative min-w-0 flex-1 truncate border-r border-line px-2 py-2 transition-colors sm:flex-none sm:px-3 ${on ? 'bg-ink-2 text-cream' : 'text-muted hover:text-cream'}`}
                    >
                      <span className={WINDOWS[k].dot}>●</span> {WINDOWS[k].name}
                      <AnimatePresence>
                        {on && !paused && (
                          <motion.span
                            key={front}
                            className="absolute inset-x-0 top-0 h-[2px] origin-left bg-cream"
                            initial={{ scaleX: 0 }}
                            animate={{ scaleX: 1, transition: { duration: CYCLE, ease: 'linear' } }}
                            exit={{ opacity: 0, transition: { duration: 0.2 } }}
                            aria-hidden="true"
                          />
                        )}
                      </AnimatePresence>
                    </button>
                  )
                })}
              </div>
              {/* breadcrumb */}
              <p className="truncate border-b border-line px-3 py-1 font-mono text-[9.5px] text-muted/80">
                projects › {w.dir} › <span className="text-cream-2">{w.file}</span>
              </p>

              <div className="aspect-[16/9]">
                <Preview k={front} reduced={reduced} onOpen={() => navigate(w.to)} />
              </div>

              {/* terminal */}
              <div className="border-t border-line bg-ink">
                <div className="flex gap-3 border-b border-line px-3 py-1 font-mono text-[9px] uppercase tracking-[0.18em] text-muted/70" aria-hidden="true">
                  <span className="text-cream">Terminal</span>
                  <span>Output</span>
                </div>
                <div className="h-[7rem]">
                  <Terminal k={front} reduced={reduced} />
                </div>
              </div>
            </div>
          </div>

          {/* status bar */}
          <div className="flex items-center gap-3 border-t border-line bg-cream px-3 py-1 font-mono text-[9.5px] text-ink">
            <span className="flex items-center gap-1.5"><span className="size-1.5 animate-pulse rounded-full bg-ink" />{w.name}</span>
            <span className="min-w-0 flex-1 truncate opacity-70">{stack.slice(0, 4).join(' · ')}</span>
            <span className="hidden opacity-70 sm:inline"><Clock /></span>
          </div>
        </div>

        {/* Phone: SITTO QR pass pops out of the window when SITTO is open */}
        <AnimatePresence>
          {front === 'sitto' && (
            <motion.div
              key="phone"
              className="pointer-events-none absolute -right-[5%] bottom-[16%] z-[4] hidden w-[19%] overflow-hidden rounded-[1rem] border-4 border-ink-3 bg-ink-2 shadow-[0_30px_60px_-24px_rgba(0,0,0,0.6)] sm:block"
              initial={reduced ? { opacity: 0 } : { opacity: 0, y: 40, rotate: 10 }}
              animate={{ opacity: 1, y: 0, rotate: 5, z: 90 }}
              exit={{ opacity: 0, y: 30, rotate: 12, transition: { duration: 0.3 } }}
              transition={{ ...spring, delay: reduced ? 0 : 0.35 }}
              aria-hidden="true"
            >
              <img src="/images/sitto/qr-pass-800.webp" width={585} height={783} alt="" className="block h-auto w-full" />
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>
    </div>
  )
}
