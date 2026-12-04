import { useEffect, useRef, useState } from 'react'
import type { KeyboardEvent, MouseEvent, PointerEvent as ReactPointerEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { AnimatePresence, motion, useMotionTemplate, useMotionValue, useSpring, useTransform } from 'motion/react'
import { SMOOTH, spring, useMotionPref } from '../lib/motion'
import { scrollToTarget } from '../lib/scroll'
import { projects } from '../content/projects'

/**
 * Hero visual: the three projects inside an interactive code-editor workspace.
 * - Explorer (folders + files), tabs with a sliding indicator, a live preview / README view.
 * - A real terminal: it types each app's features, and visitors can type commands
 *   (help, ls, open <project>, readme, stack, whoami, contact, case, clear).
 * - Auto-cycles until the visitor interacts; the whole window tilts towards the pointer.
 */

type Key = 'agri' | 'sitto' | 'os'
type Mode = 'preview' | 'readme'
type Tone = 'cmd' | 'ok' | 'out' | 'err' | 'dim'
type Line = { t: string; tone: Tone }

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
const projectOf = (k: Key) => projects.find((p) => p.slug === WINDOWS[k].slug)
const stackOf = (k: Key) => projectOf(k)?.stack ?? []
const COMMANDS = ['help', 'ls', 'open', 'readme', 'preview', 'stack', 'whoami', 'contact', 'case', 'clear']

const autoLines = (k: Key, boot: boolean): Line[] => [
  ...(boot ? [{ t: 'booting workspace… 3 projects mounted', tone: 'dim' as Tone }] : []),
  { t: `npm run dev --workspace ${WINDOWS[k].dir}`, tone: 'cmd' },
  ...WINDOWS[k].log.map((t) => ({ t, tone: 'ok' as Tone })),
]

const findProject = (q: string): Key | undefined => {
  const s = q.trim().toLowerCase().replace(/\/$/, '')
  if (!s) return undefined
  return ORDER.find((k) => WINDOWS[k].dir.startsWith(s) || WINDOWS[k].name.toLowerCase().startsWith(s) || k === s)
}

/* ------------------------------------------------------------------ terminal */

function Terminal({ lines, typed, onRun, reduced }: { lines: Line[]; typed: number; onRun: (cmd: string) => void; reduced: boolean }) {
  const box = useRef<HTMLDivElement>(null)
  const input = useRef<HTMLInputElement>(null)
  const [value, setValue] = useState('')
  const history = useRef<string[]>([])
  const hi = useRef(-1)
  const total = lines.reduce((n, l) => n + l.t.length, 0)
  const done = typed >= total

  useEffect(() => {
    const el = box.current
    if (el) el.scrollTop = el.scrollHeight
  }, [typed, lines])

  const key = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      const v = value.trim()
      if (v) history.current.unshift(v)
      hi.current = -1
      onRun(v)
      setValue('')
    } else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
      e.preventDefault()
      const h = history.current
      hi.current = Math.max(-1, Math.min(h.length - 1, hi.current + (e.key === 'ArrowUp' ? 1 : -1)))
      setValue(hi.current < 0 ? '' : h[hi.current])
    } else if (e.key === 'Tab') {
      // autocomplete a command or a project name
      const parts = value.split(' ')
      if (parts.length === 1) {
        const m = COMMANDS.find((c) => c.startsWith(parts[0]) && parts[0])
        if (m) { e.preventDefault(); setValue(m + ' ') }
      } else {
        const k = findProject(parts.slice(1).join(' '))
        if (k) { e.preventDefault(); setValue(`${parts[0]} ${WINDOWS[k].dir}`) }
      }
    }
  }

  let left = typed
  return (
    <div
      ref={box}
      data-lenis-prevent
      onClick={() => input.current?.focus({ preventScroll: true })}
      className="h-full cursor-text overflow-y-auto px-3 py-2 font-mono text-[10px] leading-[1.7] [scrollbar-width:none] sm:text-[11px]"
    >
      {lines.map((l, i) => {
        const shown = reduced ? l.t : l.t.slice(0, Math.max(0, left))
        const typing = !reduced && left > 0 && left < l.t.length
        left -= l.t.length
        if (!shown) return null
        return (
          <div key={i} className={`whitespace-pre-wrap break-words ${l.tone === 'cmd' ? 'text-cream' : l.tone === 'err' ? 'text-red-400' : l.tone === 'dim' ? 'text-muted/60' : 'text-muted'}`}>
            {l.tone === 'cmd' && <span className="text-cream/50">~/projects $ </span>}
            {l.tone === 'ok' && <span className="text-leaf">✓ </span>}
            {l.tone === 'err' && <span>✗ </span>}
            {shown}
            {typing && <span className="ml-px inline-block h-3 w-1.5 translate-y-0.5 bg-cream" />}
          </div>
        )
      })}
      <label className={`flex items-center transition-opacity ${done || reduced ? 'opacity-100' : 'opacity-0'}`}>
        <span className="shrink-0 text-cream/50">~/projects $&nbsp;</span>
        <span className="sr-only">Terminal command</span>
        <input
          ref={input}
          value={value}
          onChange={(e) => setValue(e.target.value)}
          onKeyDown={key}
          spellCheck={false}
          autoComplete="off"
          autoCapitalize="off"
          placeholder="type help"
          className="min-w-0 flex-1 bg-transparent text-[16px] text-cream caret-cream outline-none placeholder:text-muted/40 sm:text-[11px]"
        />
      </label>
    </div>
  )
}

/* ------------------------------------------------------------------ preview / readme */

function Preview({ k, mode, dir, onOpen, reduced }: { k: Key; mode: Mode; dir: number; onOpen: () => void; reduced: boolean }) {
  const w = WINDOWS[k]
  const p = projectOf(k)
  const gx = useMotionValue(50)
  const gy = useMotionValue(50)
  const glare = useMotionTemplate`radial-gradient(380px circle at ${gx}% ${gy}%, rgba(255,255,255,0.45), transparent 45%)`
  const move = (e: ReactPointerEvent<HTMLElement>) => {
    const r = e.currentTarget.getBoundingClientRect()
    gx.set(((e.clientX - r.left) / r.width) * 100)
    gy.set(((e.clientY - r.top) / r.height) * 100)
  }
  const click = (e: MouseEvent<HTMLAnchorElement>) => {
    e.preventDefault()
    onOpen()
  }

  const variants = {
    enter: (d: number) => (reduced ? { opacity: 0 } : { opacity: 0, x: d * 60, scale: 0.94, rotateY: d * -12, filter: 'blur(6px)' }),
    center: { opacity: 1, x: 0, scale: 1, rotateY: 0, filter: 'blur(0px)' },
    exit: (d: number) => (reduced ? { opacity: 0 } : { opacity: 0, x: d * -60, scale: 0.94, rotateY: d * 12, filter: 'blur(6px)' }),
  }

  return (
    <div className="relative h-full overflow-hidden bg-ink [perspective:900px]" onPointerMove={move}>
      <span aria-hidden="true" className="absolute inset-0 opacity-40 [background-image:linear-gradient(var(--color-line)_1px,transparent_1px),linear-gradient(90deg,var(--color-line)_1px,transparent_1px)] [background-size:18px_18px]" />
      <AnimatePresence mode="popLayout" initial={false} custom={dir}>
        {mode === 'preview' ? (
          <motion.a
            key={k + mode}
            href={w.to}
            onClick={click}
            custom={dir}
            variants={variants}
            initial="enter"
            animate="center"
            exit="exit"
            transition={{ duration: 0.6, ease: SMOOTH }}
            className="group/win absolute inset-0 flex items-center justify-center p-2.5 focus-visible:outline-2 focus-visible:-outline-offset-2"
            aria-label={`${w.name} case study`}
          >
            <img
              src={w.src}
              width={w.w}
              height={w.h}
              alt={w.alt}
              className="max-h-full w-auto max-w-full rounded-md border border-line shadow-[0_20px_40px_-20px_rgba(0,0,0,0.6)] transition-transform duration-700 [transition-timing-function:cubic-bezier(0.22,1,0.36,1)] group-hover/win:scale-[1.04]"
            />
            {!reduced && (
              <motion.span
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-0 h-12 bg-gradient-to-b from-transparent via-cream/25 to-transparent"
                initial={{ top: '-12%', opacity: 1 }}
                animate={{ top: '105%', opacity: 0 }}
                transition={{ duration: 0.8, delay: 0.1, ease: SMOOTH }}
              />
            )}
            <motion.span aria-hidden="true" className="pointer-events-none absolute inset-0 opacity-0 mix-blend-soft-light transition-opacity duration-500 group-hover/win:opacity-100" style={{ background: glare }} />
            <span className="pointer-events-none absolute bottom-3 left-1/2 -translate-x-1/2 translate-y-2 whitespace-nowrap rounded-full bg-cream px-3.5 py-1.5 font-mono text-[10px] uppercase tracking-[0.16em] text-ink opacity-0 shadow-lg transition-all duration-300 group-hover/win:translate-y-0 group-hover/win:opacity-100 group-focus-visible/win:opacity-100">
              Open case study →
            </span>
          </motion.a>
        ) : (
          <motion.div
            key={k + mode}
            custom={dir}
            variants={variants}
            initial="enter"
            animate="center"
            exit="exit"
            transition={{ duration: 0.5, ease: SMOOTH }}
            className="absolute inset-0 overflow-y-auto p-4 font-mono text-[10.5px] leading-relaxed text-muted [scrollbar-width:none] sm:text-[11px]"
            data-lenis-prevent
          >
            {[
              <p key="h" className="text-[15px] font-semibold text-cream"><span className="text-cream/40"># </span>{w.name}</p>,
              <p key="s" className="mt-2 line-clamp-4 text-cream-2">{p?.summary}</p>,
              <p key="h2" className="mt-3 text-cream"><span className="text-cream/40">## </span>stack</p>,
              <div key="st" className="mt-1.5 flex flex-wrap gap-1">
                {stackOf(k).map((s) => <span key={s} className="rounded border border-line bg-ink-2 px-1.5 py-0.5 text-[9.5px] text-cream-2">{s}</span>)}
              </div>,
              <button key="b" type="button" onClick={onOpen} className="mt-3 rounded-full bg-cream px-3 py-1.5 text-[10px] uppercase tracking-[0.16em] text-ink">Open case study →</button>,
            ].map((el, i) => (
              <motion.div key={i} initial={reduced ? false : { opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.15 + i * 0.07, duration: 0.4, ease: SMOOTH }}>
                {el}
              </motion.div>
            ))}
          </motion.div>
        )}
      </AnimatePresence>
      <span className="pointer-events-none absolute left-2 top-2 rounded bg-ink/80 px-1.5 py-0.5 font-mono text-[9px] uppercase tracking-[0.16em] text-muted">
        <span className="mr-1 inline-block size-1.5 animate-pulse rounded-full bg-leaf align-middle" />{mode}
      </span>
    </div>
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

/* ------------------------------------------------------------------ workspace */

export function HeroShowcase() {
  const { reduced } = useMotionPref()
  const navigate = useNavigate()
  const [front, setFront] = useState<Key>('sitto')
  const [mode, setMode] = useState<Mode>('preview')
  const [dir, setDir] = useState(1)
  const [hover, setHover] = useState(false)
  const [pinned, setPinned] = useState(false) // stops auto-cycling once the visitor takes over
  const [lines, setLines] = useState<Line[]>(() => autoLines('sitto', true))
  const [typed, setTyped] = useState(0)
  const stage = useRef<HTMLDivElement>(null)

  // typewriter: reveal characters until every line is shown
  const total = lines.reduce((n, l) => n + l.t.length, 0)
  useEffect(() => {
    if (reduced) { setTyped(total); return }
    if (typed >= total) return
    const t = window.setTimeout(() => setTyped((v) => Math.min(total, v + 3)), 18)
    return () => window.clearTimeout(t)
  }, [typed, total, reduced])

  const go = (k: Key, opts: { keepLog?: boolean; m?: Mode } = {}) => {
    setDir(ORDER.indexOf(k) >= ORDER.indexOf(front) ? 1 : -1)
    setFront(k)
    setMode(opts.m ?? 'preview')
    if (!opts.keepLog) {
      setLines(autoLines(k, false))
      setTyped(0)
    }
  }
  const pick = (k: Key, m: Mode = 'preview') => {
    setPinned(true)
    if (k === front) setMode(m)
    else go(k, { m })
  }

  const run = (raw: string) => {
    setPinned(true)
    const [cmd = '', ...rest] = raw.split(/\s+/)
    const arg = rest.join(' ')
    const out: Line[] = [{ t: raw, tone: 'cmd' }]
    const say = (t: string, tone: Tone = 'out') => out.push({ t, tone })
    switch (cmd.toLowerCase()) {
      case '': break
      case 'help':
        say('ls · open <project> · readme · preview · stack · whoami · contact · case · clear')
        say('tip: ↑ for history, tab to autocomplete', 'dim')
        break
      case 'ls':
        say(ORDER.map((k) => WINDOWS[k].dir + '/').join('   '))
        break
      case 'open':
      case 'cd': {
        const k = findProject(arg)
        if (!k) say(arg ? `no such project: ${arg}` : 'usage: open <project>  (try ls)', 'err')
        else { say(`opened ${WINDOWS[k].dir}/${WINDOWS[k].file}`, 'ok'); go(k, { keepLog: true }) }
        break
      }
      case 'readme':
      case 'cat':
        setMode('readme'); say(`showing ${WINDOWS[front].dir}/README.md`, 'ok')
        break
      case 'preview':
        setMode('preview'); say('showing live preview', 'ok')
        break
      case 'stack':
        say(stackOf(front).join(' · '))
        break
      case 'whoami':
        say('Aravinth M — AI/ML engineering student · Chennai, India')
        break
      case 'contact': {
        say('scrolling to contact…', 'ok')
        const el = document.getElementById('contact')
        window.setTimeout(() => (el ? scrollToTarget(el) : navigate('/#contact')), 350)
        break
      }
      case 'case':
      case 'view':
        say(`opening ${WINDOWS[front].name} case study…`, 'ok')
        window.setTimeout(() => navigate(WINDOWS[front].to), 400)
        break
      case 'clear':
        setLines([]); setTyped(0)
        return
      case 'sudo':
        say('permission denied: nice try', 'err')
        break
      default:
        say(`command not found: ${cmd} — try help`, 'err')
    }
    setLines((prev) => {
      // keep everything already typed visible, then type the new block
      const shown = prev.reduce((n, l) => n + l.t.length, 0)
      setTyped(shown)
      return [...prev, ...out].slice(-40)
    })
  }

  // pointer → tilt
  const px = useMotionValue(0)
  const py = useMotionValue(0)
  const sx = useSpring(px, { stiffness: 120, damping: 20, mass: 0.6 })
  const sy = useSpring(py, { stiffness: 120, damping: 20, mass: 0.6 })
  const rotateY = useTransform(sx, [-1, 1], [-8, 8])
  const rotateX = useTransform(sy, [-1, 1], [6, -6])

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

  const paused = hover || reduced || pinned
  useEffect(() => {
    if (paused) return
    const t = window.setTimeout(() => go(ORDER[(ORDER.indexOf(front) + 1) % ORDER.length]), CYCLE * 1000)
    return () => window.clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [front, paused])

  const w = WINDOWS[front]
  const stack = stackOf(front)
  const file = mode === 'readme' ? 'README.md' : w.file

  return (
    <div className="relative mx-auto w-full max-w-[36rem] [perspective:1400px]">
      <motion.div
        ref={stage}
        className="relative [transform-style:preserve-3d]"
        style={{ rotateX, rotateY }}
        initial={reduced ? false : { opacity: 0, y: 50, scale: 0.92, filter: 'blur(10px)' }}
        animate={{ opacity: 1, y: 0, scale: 1, filter: 'blur(0px)' }}
        transition={{ duration: 1, ease: SMOOTH }}
        onPointerEnter={() => setHover(true)}
        onPointerMove={onMove}
        onPointerLeave={onLeave}
        onFocus={() => setHover(true)}
        onBlur={() => setHover(false)}
      >
        <div className="glow-accent pointer-events-none absolute inset-[10%] rounded-full blur-3xl" style={{ transform: 'translateZ(-80px)' }} aria-hidden="true" />

        <div className="spot relative overflow-hidden rounded-xl border border-line bg-ink-2 shadow-[0_40px_80px_-30px_rgba(0,0,0,0.6)]">
          {/* title bar */}
          <div className="flex items-center gap-2 border-b border-line bg-ink-3/80 px-3 py-2 font-mono text-[10px] text-muted">
            <span className="group/dots flex gap-1.5" aria-hidden="true">
              <span className="size-2 rounded-full bg-cream/20 transition-colors group-hover/dots:bg-[#ff5f57]" />
              <span className="size-2 rounded-full bg-cream/20 transition-colors group-hover/dots:bg-[#febc2e]" />
              <span className="size-2 rounded-full bg-cream/20 transition-colors group-hover/dots:bg-[#28c840]" />
            </span>
            <span className="mx-auto truncate">
              ~/aravinth/projects/<AnimatePresence mode="wait" initial={false}><motion.span key={w.dir + file} className="inline-block text-cream-2" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.2 }}>{w.dir}/{file}</motion.span></AnimatePresence>
            </span>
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
                        onClick={() => pick(k)}
                        aria-pressed={on}
                        className={`relative flex w-full items-center gap-1.5 py-1 pl-5 pr-2 text-left transition-colors ${on ? 'text-cream' : 'text-muted hover:bg-cream/[0.04] hover:text-cream'}`}
                      >
                        {on && <motion.span layoutId="explorer-hl" className="absolute inset-0 border-l-2 border-cream bg-cream/[0.07]" transition={spring} aria-hidden="true" />}
                        <motion.span className="relative inline-block" animate={{ rotate: on ? 90 : 0 }} transition={spring}>▸</motion.span>
                        <span className={`relative ${WINDOWS[k].dot}`}>■</span>
                        <span className="relative truncate">{WINDOWS[k].dir}/</span>
                      </button>
                      <AnimatePresence initial={false}>
                        {on && (
                          <motion.ul
                            className="overflow-hidden"
                            initial={{ height: 0, opacity: 0 }}
                            animate={{ height: 'auto', opacity: 1 }}
                            exit={{ height: 0, opacity: 0 }}
                            transition={{ duration: 0.35, ease: SMOOTH }}
                          >
                            {(['preview', 'readme'] as Mode[]).map((m) => (
                              <li key={m}>
                                <button
                                  type="button"
                                  onClick={() => pick(k, m)}
                                  className={`block w-full truncate py-0.5 pl-10 text-left transition-colors ${mode === m ? 'text-cream' : 'text-muted hover:text-cream'}`}
                                >
                                  {mode === m && <span className="mr-1 text-cream/50">›</span>}
                                  {m === 'readme' ? 'README.md' : WINDOWS[k].file}
                                </button>
                              </li>
                            ))}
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
                      initial={reduced ? false : { opacity: 0, x: -10, filter: 'blur(4px)' }}
                      animate={{ opacity: 1, x: 0, filter: 'blur(0px)', transition: { delay: 0.05 * i, duration: 0.35 } }}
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
                      onClick={() => pick(k)}
                      aria-pressed={on}
                      className={`relative min-w-0 flex-1 truncate border-r border-line px-2 py-2 transition-colors sm:flex-none sm:px-3 ${on ? 'text-cream' : 'text-muted hover:text-cream'}`}
                    >
                      {on && <motion.span layoutId="tab-bg" className="absolute inset-0 bg-ink-2" transition={spring} aria-hidden="true" />}
                      {on && <motion.span layoutId="tab-line" className="absolute inset-x-0 top-0 h-[2px] bg-cream/30" transition={spring} aria-hidden="true" />}
                      <span className="relative"><span className={WINDOWS[k].dot}>●</span> {WINDOWS[k].name}</span>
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
              {/* breadcrumb + view switch */}
              <div className="flex items-center gap-2 border-b border-line px-3 py-1 font-mono text-[9.5px] text-muted/80">
                <p className="min-w-0 flex-1 truncate">projects › {w.dir} › <span className="text-cream-2">{file}</span></p>
                <div className="flex rounded border border-line" role="group" aria-label="View">
                  {(['preview', 'readme'] as Mode[]).map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => { setPinned(true); setMode(m) }}
                      aria-pressed={mode === m}
                      className={`relative px-1.5 py-px uppercase tracking-[0.12em] transition-colors ${mode === m ? 'text-ink' : 'hover:text-cream'}`}
                    >
                      {mode === m && <motion.span layoutId="view-pill" className="absolute inset-0 bg-cream" transition={spring} aria-hidden="true" />}
                      <span className="relative">{m === 'preview' ? 'ui' : 'md'}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="aspect-[16/9]">
                <Preview k={front} mode={mode} dir={dir} reduced={reduced} onOpen={() => navigate(w.to)} />
              </div>

              {/* terminal */}
              <div className="border-t border-line bg-ink">
                <div className="flex items-center gap-3 border-b border-line px-3 py-1 font-mono text-[9px] uppercase tracking-[0.18em] text-muted/70">
                  <span className="text-cream">Terminal</span>
                  <span aria-hidden="true">Output</span>
                  <span className="ml-auto normal-case tracking-normal text-muted/60">click &amp; type <kbd className="rounded border border-line px-1 text-cream-2">help</kbd></span>
                </div>
                <div className="h-[7.5rem]">
                  <Terminal lines={lines} typed={typed} onRun={run} reduced={reduced} />
                </div>
              </div>
            </div>
          </div>

          {/* status bar */}
          <div className="flex items-center gap-3 border-t border-line bg-cream px-3 py-1 font-mono text-[9.5px] text-ink">
            <span className="flex items-center gap-1.5"><span className="size-1.5 animate-pulse rounded-full bg-ink" />{w.name}</span>
            <span className="min-w-0 flex-1 truncate opacity-70">{stack.slice(0, 4).join(' · ')}</span>
            <span className="hidden opacity-70 sm:inline">{pinned ? 'manual' : 'auto-play'}</span>
            <span className="hidden opacity-70 sm:inline"><Clock /></span>
          </div>
        </div>

        {/* Phone: SITTO QR pass pops out of the window when SITTO is open */}
        <AnimatePresence>
          {front === 'sitto' && mode === 'preview' && (
            <motion.div
              key="phone"
              className="pointer-events-none absolute -right-[5%] bottom-[22%] z-[4] hidden w-[19%] overflow-hidden rounded-[1rem] border-4 border-ink-3 bg-ink-2 shadow-[0_30px_60px_-24px_rgba(0,0,0,0.6)] sm:block"
              initial={reduced ? { opacity: 0 } : { opacity: 0, y: 40, rotate: 14, scale: 0.8 }}
              animate={reduced ? { opacity: 1 } : { opacity: 1, y: [0, -6, 0], rotate: 5, scale: 1, z: 90 }}
              exit={{ opacity: 0, y: 30, rotate: 12, scale: 0.8, transition: { duration: 0.3 } }}
              transition={{ ...spring, delay: reduced ? 0 : 0.35, y: { duration: 4, repeat: Infinity, ease: 'easeInOut', delay: 0.8 } }}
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
