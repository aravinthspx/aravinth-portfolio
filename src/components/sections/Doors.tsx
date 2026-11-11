import { useCallback, useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { AnimatePresence, motion } from 'motion/react'
import { projects, type Project } from '../../content/projects'
import { certificates, formatDate } from '../../content/certificates'
import { hackathons } from '../../content/records'
import { SMOOTH, spring, useMotionPref } from '../../lib/motion'

/* ------------------------------------------------------------------ content */

type Item = {
  key: string
  title: string
  kicker: string
  body: string
  img: { src: string; alt: string; w: number; h: number } | null
  note?: string
  links: { label: string; to?: string; href?: string }[]
}
type Door = { id: string; label: string; line: string; color: string; glow: string; items: Item[] }

const project = (slug: string) => projects.find((p) => p.slug === slug)!
const shot = (p: Project, title: string) => p.screens.find((s) => s.title === title) ?? p.screens.find((s) => s.image)!

function projectItem(p: Project, screenTitle: string, kicker?: string): Item {
  const s = shot(p, screenTitle)
  return {
    key: `${p.slug}-${screenTitle}`,
    title: p.name,
    kicker: kicker ?? p.type,
    body: p.summary,
    img: s.image ? { src: s.image.src, alt: s.image.alt, w: s.image.width, h: s.image.height } : null,
    note: s.note,
    links: [
      { label: 'Read the case study', to: `/work/${p.slug}` },
      ...(p.links.liveDemo ? [{ label: p.links.liveDemoLabel ?? 'View site', href: p.links.liveDemo }] : []),
      ...(p.links.github ? [{ label: 'GitHub', href: p.links.github }] : []),
    ],
  }
}

function certItem(id: string): Item {
  const c = certificates.find((x) => x.id === id)!
  return {
    key: c.id,
    title: c.kind === 'Job simulation' ? `${c.title} — Job Simulation` : c.title,
    kicker: `${c.provider}${c.issuer ? ` · via ${c.issuer}` : ''} · ${formatDate(c.completed)}`,
    body: c.description,
    img: c.thumb ? { src: c.thumb, alt: `${c.title} certificate from ${c.provider}`, w: 720, h: 450 } : null,
    note: c.kind === 'Job simulation' ? 'A practical task-based programme — not employment or an internship.' : undefined,
    links: [...(c.file ? [{ label: 'Open the certificate', href: c.file }] : []), ...(c.verifyUrl ? [{ label: 'Verify', href: c.verifyUrl }] : [])],
  }
}

const agri = project('agri-yield-pro')
const sitto = project('sitto')
const hack = hackathons[0]

const DOORS: Door[] = [
  {
    id: 'ai-ml',
    label: 'AI & ML',
    line: 'Models, data and honest evaluation',
    color: '#2f5aa8',
    glow: 'rgba(120,170,255,0.55)',
    items: [projectItem(agri, 'AI Yield Optimizer', 'Yield estimates · live mandi prices'), certItem('ai-prompting'), certItem('genai')],
  },
  {
    id: 'full-stack',
    label: 'Full-Stack',
    line: 'Interfaces wired to real APIs',
    color: '#6a44b8',
    glow: 'rgba(190,150,255,0.55)',
    items: [projectItem(agri, 'Dashboard and daily tasks'), projectItem(sitto, 'Student home')],
  },
  {
    id: 'hackathons',
    label: 'Hackathons',
    line: '24 hours, a team and a deadline',
    color: '#2f7a55',
    glow: 'rgba(130,230,170,0.5)',
    items: hack
      ? [
          {
            key: hack.id,
            title: hack.name,
            kicker: `${hack.date} · ${hack.organizer}`,
            body: hack.summary ?? '',
            img: hack.image ? { src: hack.image, alt: `SITTO, the project built at ${hack.name}`, w: 800, h: 369 } : null,
            links: [
              ...(hack.caseStudy ? [{ label: hack.caseStudy.label, to: hack.caseStudy.href }] : []),
              ...(hack.proof ? [{ label: 'Participation certificate', href: hack.proof.image }] : []),
            ],
          },
          projectItem(sitto, 'Seat map and booking summary', 'Built at the event · team of four'),
        ]
      : [],
  },
  {
    id: 'certificates',
    label: 'Certificates',
    line: 'Courses and job simulations',
    color: '#c0602a',
    glow: 'rgba(255,190,130,0.55)',
    items: ['ai-prompting', 'datacom', 'deloitte', 'genai'].map(certItem),
  },
]

/* --------------------------------------------------------------------- door */

function DoorButton({ door, index, opening, onOpen }: { door: Door; index: number; opening: boolean; onOpen: (d: Door, el: HTMLElement) => void }) {
  const { reduced } = useMotionPref()
  const peek = door.items.find((it) => it.img)?.img
  return (
    <motion.li
      initial={reduced ? false : { opacity: 0, y: 40 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.3 }}
      transition={{ duration: 0.8, delay: index * 0.1, ease: SMOOTH }}
    >
      <button
        type="button"
        onClick={(e) => onOpen(door, e.currentTarget.querySelector('[data-door-frame]') as HTMLElement)}
        className="group/door block w-full text-left shadow-none outline-offset-8 hover:shadow-none"
        aria-label={`Open the ${door.label} door: ${door.items.length} inside`}
      >
        {/* frame + opening */}
        <span data-door-frame className="relative block aspect-[3/5] w-full overflow-hidden rounded-t-full border-[6px] border-[#1d1d21] bg-[#121215] [perspective:900px]">
          {/* the room behind the door: light and a peek at what's inside */}
          <span className="absolute inset-0" style={{ background: `radial-gradient(120% 80% at 50% 70%, ${door.glow}, transparent 70%)` }} />
          {peek && <img src={peek.src} alt="" loading="lazy" className="absolute inset-x-[12%] bottom-[18%] w-[76%] rounded-md opacity-90 shadow-2xl" />}
          {/* the door leaf, hinged on the left */}
          <span
            className={`absolute inset-0 origin-left rounded-t-full transition-transform duration-700 [transition-timing-function:cubic-bezier(0.22,1,0.36,1)] [transform-style:preserve-3d] ${reduced ? '' : 'group-hover/door:[transform:rotateY(-62deg)] group-focus-visible/door:[transform:rotateY(-62deg)]'} ${opening && !reduced ? '[transform:rotateY(-100deg)]' : ''}`}
            style={{ backgroundColor: door.color, boxShadow: 'inset 0 0 0 1px rgba(255,255,255,0.12), inset -18px 0 30px -18px rgba(0,0,0,0.6)' }}
          >
            {/* panels */}
            <span className="absolute inset-x-[16%] top-[14%] h-[30%] rounded-t-full border border-white/15" />
            <span className="absolute inset-x-[16%] bottom-[10%] top-[50%] rounded-sm border border-white/15" />
            {/* knob */}
            <span className="absolute right-[12%] top-[52%] size-3 rounded-full bg-[#e8c27a] shadow-[0_0_10px_rgba(232,194,122,0.7)]" />
            {/* number plate */}
            <span className="absolute left-1/2 top-[30%] -translate-x-1/2 font-mono text-[11px] tracking-[0.3em] text-white/70">0{index + 1}</span>
          </span>
        </span>
        {/* light spilling onto the floor */}
        <span className="mx-auto mt-1 block h-3 w-3/4 rounded-[50%] opacity-0 blur-md transition-opacity duration-500 group-hover/door:opacity-100 group-focus-visible/door:opacity-100" style={{ background: door.glow }} aria-hidden="true" />
        <span className="mt-3 block">
          <span className="flex items-baseline justify-between gap-2">
            <span className="font-display text-xl font-bold text-white">{door.label}</span>
            <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-white/50">{door.items.length} inside</span>
          </span>
          <span className="mt-1 block text-sm text-white/60">{door.line}</span>
        </span>
      </button>
    </motion.li>
  )
}

/* --------------------------------------------------------------------- room */

type Inset = { top: number; right: number; bottom: number; left: number }

function Room({ door, from, onClose }: { door: Door; from: Inset | null; onClose: () => void }) {
  const { reduced } = useMotionPref()
  const [i, setI] = useState(0)
  const item = door.items[i]
  const clip = (r: Inset | null, round: string) => (r ? `inset(${r.top}px ${r.right}px ${r.bottom}px ${r.left}px round ${round})` : 'inset(0px round 0px)')

  return (
    <motion.div
      data-lenis-prevent
      className="h-full overflow-y-auto bg-[#0b0b0d] text-white"
      initial={reduced ? { opacity: 0 } : { clipPath: clip(from, '999px 999px 0px 0px') }}
      animate={reduced ? { opacity: 1 } : { clipPath: 'inset(0px 0px 0px 0px round 0px 0px 0px 0px)' }}
      exit={reduced ? { opacity: 0 } : { clipPath: clip(from, '999px 999px 0px 0px') }}
      transition={{ duration: reduced ? 0.2 : 0.8, ease: [0.76, 0, 0.24, 1] }}
      onKeyDown={(e) => {
        if (e.target instanceof HTMLElement && e.target.closest('[data-room-list]') && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
          e.preventDefault()
          setI((n) => (n + (e.key === 'ArrowDown' ? 1 : -1) + door.items.length) % door.items.length)
        }
      }}
    >
      {/* coloured light from the doorway */}
      <div className="pointer-events-none fixed inset-x-0 top-0 h-[60vh]" style={{ background: `radial-gradient(60% 70% at 50% 0%, ${door.glow.replace(/0\.\d+\)$/, '0.22)')}, transparent 70%)` }} aria-hidden="true" />

      <div className="sticky top-0 z-10 border-b border-white/10 bg-[#0b0b0d]/80 backdrop-blur-md">
        <div className="container-x flex h-16 items-center justify-between gap-4">
          <button type="button" data-autofocus onClick={onClose} className="inline-flex min-h-11 items-center gap-2 rounded-full border border-white/20 px-4 text-sm font-semibold text-white cursor-pointer">
            <span aria-hidden="true">←</span> Back to all doors
          </button>
          <span className="hidden font-mono text-[11px] uppercase tracking-[0.2em] text-white/50 sm:inline">Door 0{DOORS.indexOf(door) + 1} · Esc to close</span>
        </div>
      </div>

      <motion.div
        className="container-x relative pb-20 pt-10 md:pt-14"
        initial={{ opacity: 0, y: reduced ? 0 : 30 }}
        animate={{ opacity: 1, y: 0, transition: { delay: reduced ? 0 : 0.5, duration: 0.7, ease: SMOOTH } }}
        exit={{ opacity: 0, transition: { duration: 0.15 } }}
      >
        <p className="font-mono text-[11px] uppercase tracking-[0.25em]" style={{ color: door.glow.replace(/0\.\d+\)$/, '1)') }}>
          Behind door 0{DOORS.indexOf(door) + 1}
        </p>
        <h2 id="room-title" className="mt-3 font-display text-5xl font-bold tracking-tight sm:text-7xl">
          {door.label}
        </h2>
        <p className="mt-3 max-w-2xl text-lg text-white/65">{door.line}.</p>

        <div className="mt-10 grid gap-8 lg:grid-cols-[22rem_1fr]">
          {/* list */}
          <ol data-room-list className="order-2 space-y-2 lg:order-1" aria-label={`Inside ${door.label}`}>
            {door.items.map((it, n) => {
              const on = n === i
              return (
                <li key={it.key}>
                  <button
                    type="button"
                    onClick={() => setI(n)}
                    aria-pressed={on}
                    className={`relative flex w-full items-start gap-4 rounded-2xl px-4 py-3.5 text-left shadow-none transition-colors hover:shadow-none cursor-pointer ${on ? 'text-[#0b0b0d]' : 'text-white/80 hover:bg-white/5 hover:text-white'}`}
                  >
                    {on && <motion.span layoutId={`room-pill-${door.id}`} className="absolute inset-0 rounded-2xl bg-white" transition={spring} aria-hidden="true" />}
                    <span className="relative mt-0.5 font-mono text-[11px] opacity-60">{String(n + 1).padStart(2, '0')}</span>
                    <span className="relative min-w-0">
                      <span className="block font-display text-base font-bold leading-tight">{it.title}</span>
                      <span className="mt-1 block text-xs opacity-70">{it.kicker}</span>
                    </span>
                  </button>
                </li>
              )
            })}
            <li className="hidden px-4 pt-2 font-mono text-[10px] text-white/40 lg:block" aria-hidden="true">
              ↑ ↓ to move between items
            </li>
          </ol>

          {/* preview */}
          <div className="order-1 min-w-0 lg:order-2">
            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={item.key}
                initial={{ opacity: 0, y: reduced ? 0 : 14 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: reduced ? 0 : -10 }}
                transition={{ duration: 0.35, ease: SMOOTH }}
              >
                {item.img && (
                  <div className="overflow-hidden rounded-[1.5rem] border border-white/10 bg-white/5 p-2 shadow-[0_40px_100px_-40px_rgba(0,0,0,0.9)]">
                    <img src={item.img.src} alt={item.img.alt} width={item.img.w} height={item.img.h} className="block h-auto w-full rounded-[1.1rem] bg-white" />
                  </div>
                )}
                <p className="mt-6 font-mono text-[11px] uppercase tracking-[0.18em] text-white/50">{item.kicker}</p>
                <h3 className="mt-2 font-display text-2xl font-bold sm:text-3xl">{item.title}</h3>
                <p className="mt-3 max-w-3xl leading-relaxed text-white/75">{item.body}</p>
                {item.note && <p className="mt-3 max-w-3xl rounded-xl border border-white/15 bg-white/5 px-4 py-3 text-sm text-white/80">{item.note}</p>}
                {item.links.length > 0 && (
                  <div className="mt-6 flex flex-wrap gap-2">
                    {item.links.map((l, n) =>
                      l.to ? (
                        <Link key={l.label} to={l.to} onClick={() => {
                            // leaving the page: close the room without the animation and unlock scrolling
                            document.querySelector<HTMLDialogElement>('dialog[open]')?.close()
                            document.body.style.overflow = ''
                          }} className={`inline-flex min-h-11 items-center gap-2 rounded-full px-5 text-sm font-semibold ${n === 0 ? 'bg-white text-[#0b0b0d]' : 'border border-white/25 text-white'}`}>
                          {l.label} <span aria-hidden="true">→</span>
                        </Link>
                      ) : (
                        <a key={l.label} href={l.href} target="_blank" rel="noreferrer" className={`inline-flex min-h-11 items-center gap-2 rounded-full px-5 text-sm font-semibold ${n === 0 ? 'bg-white text-[#0b0b0d]' : 'border border-white/25 text-white'}`}>
                          {l.label} <span aria-hidden="true">↗</span>
                          <span className="sr-only">(opens in new tab)</span>
                        </a>
                      ),
                    )}
                  </div>
                )}
              </motion.div>
            </AnimatePresence>
          </div>
        </div>
      </motion.div>
    </motion.div>
  )
}

/* ------------------------------------------------------------------ section */

/**
 * "Behind the doors": the work, grouped into four arched doors. A door swings open on hover,
 * spilling its colour onto the floor; clicking walks through it into a full-screen room with a
 * list of what's inside beside a large preview. Built on a native <dialog> (Escape / Back close
 * it and focus returns to the door). With reduced motion the doors stay shut and rooms fade.
 */
export function DoorsSection() {
  const { reduced } = useMotionPref()
  const dlg = useRef<HTMLDialogElement>(null)
  const opener = useRef<HTMLElement | null>(null)
  const [door, setDoor] = useState<Door | null>(null)
  const [swinging, setSwinging] = useState<string | null>(null)
  const [from, setFrom] = useState<Inset | null>(null)

  const open = (d: Door, frame: HTMLElement) => {
    opener.current = frame.closest('button')
    const r = frame.getBoundingClientRect()
    setFrom({ top: Math.max(0, r.top), left: Math.max(0, r.left), right: Math.max(0, window.innerWidth - r.right), bottom: Math.max(0, window.innerHeight - r.bottom) })
    setSwinging(d.id)
    // let the door swing open first, then walk through
    window.setTimeout(() => setDoor(d), reduced ? 0 : 380)
  }
  const close = useCallback(() => setDoor(null), [])

  useEffect(() => {
    const d = dlg.current
    if (!d || !door) return
    if (!d.open) d.showModal()
    d.querySelector<HTMLElement>('[data-autofocus]')?.focus()
    document.body.style.overflow = 'hidden'
    const onCancel = (e: Event) => {
      e.preventDefault()
      setDoor(null)
    }
    d.addEventListener('cancel', onCancel)
    return () => d.removeEventListener('cancel', onCancel)
  }, [door])

  const finished = () => {
    dlg.current?.close()
    document.body.style.overflow = ''
    setSwinging(null)
    opener.current?.focus()
  }

  return (
    <section id="doors" aria-labelledby="doors-title" className="relative px-2 py-10 sm:px-4 md:py-16">
      <div className="relative overflow-hidden rounded-[2rem] bg-[#0b0b0d] py-20 text-white shadow-[0_40px_120px_-60px_rgba(0,0,0,0.8)] md:rounded-[2.5rem] md:py-28">
        {/* soft light and a faint floor line */}
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(70%_50%_at_50%_0%,rgba(255,255,255,0.08),transparent_70%)]" aria-hidden="true" />
        <div className="container-x relative">
          <p className="text-center font-mono text-[11px] uppercase tracking-[0.3em] text-white/50">Behind the doors</p>
          <h2 id="doors-title" className="mx-auto mt-4 max-w-3xl text-center font-display text-4xl font-bold leading-[1.05] tracking-tight sm:text-6xl">
            Every door opens onto real work.
          </h2>
          <p className="mx-auto mt-5 max-w-xl text-center text-white/60">Four rooms — AI &amp; ML, full-stack builds, a hackathon and certificates. Pick a door and walk in.</p>

          <ul className="mx-auto mt-14 grid max-w-5xl grid-cols-2 gap-x-5 gap-y-10 sm:gap-x-8 lg:grid-cols-4">
            {DOORS.map((d, i) => (
              <DoorButton key={d.id} door={d} index={i} opening={swinging === d.id} onOpen={open} />
            ))}
          </ul>
          <div className="mx-auto mt-6 h-px max-w-5xl bg-gradient-to-r from-transparent via-white/15 to-transparent" aria-hidden="true" />

          <div className="mt-20 flex flex-col items-center gap-6 text-center">
            <p className="font-display text-3xl font-bold leading-tight sm:text-5xl">
              Got an idea?
              <br />
              <span className="text-white/50">Let’s build it together.</span>
            </p>
            <a href="#contact" className="inline-flex min-h-11 items-center gap-2 rounded-full bg-white px-6 text-sm font-semibold text-[#0b0b0d]">
              Start a conversation <span aria-hidden="true">→</span>
            </a>
          </div>
        </div>
      </div>

      <dialog ref={dlg} aria-labelledby="room-title" className="fixed inset-0 m-0 h-dvh max-h-none w-screen max-w-none bg-transparent p-0 backdrop:bg-transparent">
        <AnimatePresence onExitComplete={finished}>{door && <Room key={door.id} door={door} from={from} onClose={close} />}</AnimatePresence>
      </dialog>
    </section>
  )
}
