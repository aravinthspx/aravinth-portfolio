import { useCallback, useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { AnimatePresence, motion, useMotionTemplate, useMotionValue, useSpring, useTransform } from 'motion/react'
import { projects, type Project } from '../../content/projects'
import { certificates, formatDate } from '../../content/certificates'
import { hackathons } from '../../content/records'
import { SMOOTH, spring, useMotionPref } from '../../lib/motion'
import { WordReveal } from '../fx'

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
const os = project('aravinth-os')
const hack = hackathons[0]

const DOORS: Door[] = [
  {
    id: 'ai-ml',
    label: 'AI & ML',
    line: 'Models, data and honest evaluation',
    color: '#2f5aa8',
    glow: 'rgba(120,170,255,0.55)',
    items: [projectItem(agri, 'AI Yield Optimizer', 'Yield estimates · live mandi prices'), projectItem(os, 'AI Secretary', 'AI that suggests, you approve'), certItem('ai-prompting'), certItem('genai')],
  },
  {
    id: 'full-stack',
    label: 'Full-Stack',
    line: 'Interfaces wired to real APIs',
    color: '#6a44b8',
    glow: 'rgba(190,150,255,0.55)',
    items: [projectItem(agri, 'Dashboard and daily tasks'), projectItem(sitto, 'Student home'), projectItem(os, 'Dashboard')],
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

const solid = (glow: string) => glow.replace(/0\.\d+\)$/, '1)')

/** A few motes of dust drifting up through the light of an open door. */
const MOTES = [
  { x: 22, d: 0, s: 3.4 },
  { x: 38, d: 1.1, s: 4.2 },
  { x: 55, d: 0.5, s: 3.8 },
  { x: 68, d: 1.6, s: 4.6 },
  { x: 80, d: 0.9, s: 3.2 },
  { x: 46, d: 2.2, s: 5 },
]

/**
 * One door. On scroll its arch draws itself in, then the leaf settles into the frame.
 * At rest a thin line of light pulses under it. Hover (or focus) tilts it towards the pointer,
 * swings the leaf ajar in 3D so the light spills out across the floor, with dust drifting in
 * the beam, and a card beside it lists what's inside. Clicking swings it fully open.
 */
function DoorButton({
  door,
  index,
  lit,
  faded,
  entering,
  onHover,
  onEnter,
}: {
  door: Door
  index: number
  lit: boolean
  faded: boolean
  entering: boolean
  onHover: (id: string | null) => void
  onEnter: (d: Door, frame: HTMLElement) => void
}) {
  const { reduced } = useMotionPref()
  const cardRight = index < 2 // the card opens towards the middle of the row
  const glow = solid(door.glow)
  const delay = index * 0.14

  // tilt towards the pointer
  const px = useMotionValue(0)
  const py = useMotionValue(0)
  const rotY = useSpring(useTransform(px, [-0.5, 0.5], [-10, 10]), { stiffness: 150, damping: 18 })
  const rotX = useSpring(useTransform(py, [-0.5, 0.5], [7, -7]), { stiffness: 150, damping: 18 })
  const move = (e: React.PointerEvent<HTMLElement>) => {
    if (reduced || e.pointerType === 'touch') return
    const r = e.currentTarget.getBoundingClientRect()
    px.set((e.clientX - r.left) / r.width - 0.5)
    py.set((e.clientY - r.top) / r.height - 0.5)
  }
  const reset = () => {
    px.set(0)
    py.set(0)
  }

  const leafAngle = reduced ? 0 : entering ? -105 : lit ? -32 : 0

  return (
    <motion.li
      className="relative"
      initial={reduced ? false : { opacity: 0, y: 60 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.3 }}
      transition={{ duration: 1, delay, ease: SMOOTH }}
    >
      <motion.button
        type="button"
        onClick={(e) => onEnter(door, e.currentTarget.querySelector('[data-door-frame]') as HTMLElement)}
        onPointerEnter={(e) => e.pointerType !== 'touch' && onHover(door.id)}
        onPointerMove={move}
        onPointerLeave={() => {
          reset()
          onHover(null)
        }}
        onFocus={() => onHover(door.id)}
        onBlur={() => onHover(null)}
        animate={{ opacity: faded ? 0.2 : 1, scale: lit ? 1.04 : faded ? 0.97 : 1, filter: faded ? 'blur(1.5px)' : 'blur(0px)' }}
        transition={{ duration: 0.5, ease: SMOOTH }}
        className="relative block w-full text-left shadow-none outline-offset-8 [perspective:1000px] hover:shadow-none"
        aria-label={`${door.label}: ${door.items.length} inside. Enter`}
      >
        <motion.span className="relative block [transform-style:preserve-3d]" style={reduced ? undefined : { rotateX: rotX, rotateY: rotY }}>
          {/* light spilling out across the floor in front of the open leaf */}
          <motion.span
            className="pointer-events-none absolute left-[-30%] right-[-30%] top-[96%] h-[38%] origin-top [clip-path:polygon(32%_0,68%_0,100%_100%,0_100%)]"
            style={{ background: `linear-gradient(180deg, ${glow}, transparent 85%)` }}
            initial={false}
            animate={{ opacity: lit || entering ? 0.45 : 0, scaleY: lit || entering ? 1 : 0.2 }}
            transition={{ duration: 0.6, ease: SMOOTH }}
            aria-hidden="true"
          />

          {/* arched frame */}
          <motion.span
            data-door-frame
            className="relative block aspect-[3/5] w-full overflow-hidden rounded-t-full bg-[#050506] p-[5px] [perspective:800px]"
            initial={false}
            animate={{
              boxShadow: lit
                ? `0 0 70px -8px ${door.glow}, 0 30px 60px -30px rgba(0,0,0,0.9)`
                : `0 0 0px 0px rgba(0,0,0,0), 0 30px 60px -30px rgba(0,0,0,0.9)`,
            }}
            transition={{ duration: 0.5 }}
          >
            {/* light inside the doorway, seen as the leaf swings */}
            <span className="absolute inset-[5px] rounded-t-full" style={{ background: `radial-gradient(90% 70% at 50% 60%, ${glow}, ${door.color} 70%)` }} />
            {/* rays inside the doorway */}
            {!reduced && (
              <motion.span
                className="absolute inset-[5px] rounded-t-full mix-blend-screen"
                style={{ background: `repeating-conic-gradient(from -60deg at 50% 100%, rgba(255,255,255,0.22) 0deg 4deg, transparent 4deg 14deg)` }}
                animate={{ opacity: [0.3, 0.6, 0.3] }}
                transition={{ duration: 4, repeat: Infinity, ease: 'easeInOut' }}
                aria-hidden="true"
              />
            )}

            {/* dust in the beam */}
            {!reduced && (lit || entering) &&
              MOTES.map((m, k) => (
                <motion.span
                  key={k}
                  className="absolute bottom-[6%] size-1 rounded-full bg-white"
                  style={{ left: `${m.x}%`, boxShadow: `0 0 6px ${glow}` }}
                  initial={{ y: 0, opacity: 0 }}
                  animate={{ y: [0, -140, -260], opacity: [0, 0.9, 0], x: [0, k % 2 ? 8 : -8, 0] }}
                  transition={{ duration: m.s, delay: m.d * 0.5, repeat: Infinity, ease: 'easeOut' }}
                  aria-hidden="true"
                />
              ))}

            {/* the leaf: dark at rest, its colour fades in when lit; swings ajar on hover, open on enter */}
            <motion.span
              className="absolute inset-[5px] origin-left overflow-hidden rounded-t-full bg-[#1c1c20] [transform-style:preserve-3d]"
              initial={reduced ? false : { opacity: 0, scale: 0.94 }}
              whileInView={{ opacity: 1, scale: 1 }}
              viewport={{ once: true, amount: 0.3 }}
              animate={{ rotateY: leafAngle }}
              transition={{
                opacity: { duration: 0.6, delay: delay + 0.9 },
                scale: { duration: 0.8, delay: delay + 0.9, ease: SMOOTH },
                rotateY: entering ? { duration: 0.6, ease: [0.65, 0, 0.35, 1] } : { type: 'spring', stiffness: 120, damping: 14 },
              }}
              style={{ boxShadow: 'inset 0 0 0 1px rgba(255,255,255,0.06), inset -16px 0 28px -16px rgba(0,0,0,0.7)' }}
            >
              <motion.span className="absolute inset-0" style={{ backgroundColor: door.color }} initial={false} animate={{ opacity: lit || entering ? 1 : 0 }} transition={{ duration: 0.5 }} />
              {/* shade across the leaf as it turns away from the light */}
              <motion.span className="absolute inset-0 bg-gradient-to-l from-black/60 to-transparent" initial={false} animate={{ opacity: lit || entering ? 0.9 : 0 }} transition={{ duration: 0.5 }} />
              {/* soft top light + panels */}
              <span className="absolute inset-0 bg-[radial-gradient(80%_45%_at_50%_0%,rgba(255,255,255,0.12),transparent_70%)]" />
              <span className="absolute inset-x-[16%] top-[13%] h-[30%] rounded-t-full border border-white/10" />
              <span className="absolute inset-x-[16%] bottom-[12%] top-[49%] rounded-sm border border-white/10" />
              {/* brass plaque + handle */}
              <motion.span
                className="absolute left-1/2 top-[26%] -translate-x-1/2 rounded-[3px] bg-[linear-gradient(180deg,#f0d49a,#b8893f)] px-2 py-0.5 font-mono text-[10px] font-semibold tracking-[0.25em] text-[#3b2a0e]"
                initial={false}
                animate={{ boxShadow: lit ? '0 0 14px rgba(240,212,154,0.8)' : '0 0 0px rgba(240,212,154,0)' }}
              >
                0{index + 1}
              </motion.span>
              <motion.span
                className="absolute right-[10%] top-[50%] h-1.5 w-5 origin-right rounded-full bg-[#e8c27a] shadow-[0_0_8px_rgba(232,194,122,0.5)]"
                initial={false}
                animate={lit && !reduced ? { rotate: [0, 24, 0] } : { rotate: 0 }}
                transition={{ duration: 0.5, ease: SMOOTH }}
              />
              {/* "Explore" pill at the foot of the lit door */}
              <motion.span
                className="absolute bottom-[5%] left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full bg-white px-3 py-1 text-[11px] font-semibold text-[#0b0b0d]"
                initial={false}
                animate={{ opacity: lit ? 1 : 0, y: lit ? 0 : 6 }}
                transition={{ duration: 0.35 }}
              >
                Explore →
              </motion.span>
            </motion.span>

            {/* a thin line of light under the closed door, breathing */}
            {!reduced && (
              <motion.span
                className="absolute inset-x-[8%] bottom-[5px] h-[3px] rounded-full"
                style={{ background: glow, boxShadow: `0 0 12px 2px ${door.glow}` }}
                animate={{ opacity: lit || entering ? 0 : [0.25, 0.85, 0.25] }}
                transition={lit || entering ? { duration: 0.3 } : { duration: 2.6 + index * 0.3, repeat: Infinity, ease: 'easeInOut' }}
                aria-hidden="true"
              />
            )}

            {/* the arch draws itself in */}
            <svg viewBox="0 0 60 100" className="pointer-events-none absolute inset-0 size-full overflow-visible" aria-hidden="true">
              <motion.path
                d="M1.5 100 V30 A28.5 28.5 0 0 1 58.5 30 V100"
                fill="none"
                stroke={lit ? glow : 'rgba(255,255,255,0.35)'}
                strokeWidth="1.5"
                vectorEffect="non-scaling-stroke"
                initial={reduced ? false : { pathLength: 0, opacity: 1 }}
                whileInView={{ pathLength: 1, opacity: lit ? 1 : 0.5 }}
                viewport={{ once: true, amount: 0.3 }}
                transition={{ pathLength: { duration: 1.2, delay: delay + 0.15, ease: SMOOTH }, opacity: { duration: 0.4 } }}
                style={{ transition: 'stroke 0.4s' }}
              />
            </svg>
          </motion.span>
        </motion.span>

        {/* name under the door */}
        <span className="relative mt-5 block">
          <span className="flex items-baseline justify-between gap-2">
            <motion.span className="font-display text-xl font-bold text-white" initial={false} animate={{ x: lit ? 4 : 0 }} transition={spring}>
              {door.label}
            </motion.span>
            <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-white/50">{door.items.length} inside</span>
          </span>
          <span className="mt-1 block text-sm text-white/60">{door.line}</span>
          {/* underline that grows in the door's colour */}
          <motion.span className="mt-3 block h-px origin-left" style={{ background: glow }} initial={false} animate={{ scaleX: lit ? 1 : 0 }} transition={{ duration: 0.5, ease: SMOOTH }} aria-hidden="true" />
        </span>
      </motion.button>

      {/* the card beside the lit door: what's inside (desktop) */}
      <AnimatePresence>
        {lit && !entering && (
          <motion.div
            className={`pointer-events-none absolute top-[14%] z-20 hidden w-64 rounded-2xl border border-white/10 bg-[#121215]/90 p-5 shadow-[0_30px_60px_-20px_rgba(0,0,0,0.9)] backdrop-blur-md lg:block ${cardRight ? 'left-[calc(100%+1.25rem)]' : 'right-[calc(100%+1.25rem)]'}`}
            initial={{ opacity: 0, x: cardRight ? -24 : 24, rotateY: cardRight ? -25 : 25, scale: 0.94 }}
            animate={{ opacity: 1, x: 0, rotateY: 0, scale: 1 }}
            exit={{ opacity: 0, x: cardRight ? -10 : 10, transition: { duration: 0.15 } }}
            transition={{ duration: 0.45, ease: SMOOTH }}
            style={{ transformPerspective: 900 }}
            aria-hidden="true"
          >
            <p className="font-display text-xl font-bold text-white">{door.label}</p>
            <p className="mt-1 font-mono text-[10px] uppercase tracking-[0.18em]" style={{ color: glow }}>
              {door.items.length} inside
            </p>
            <ul className="mt-4 space-y-2">
              {door.items.slice(0, 4).map((it, k) => (
                <motion.li
                  key={it.key}
                  className="flex gap-2.5 text-sm text-white/80"
                  initial={{ opacity: 0, x: -6 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: 0.08 + k * 0.06 }}
                >
                  <span className="mt-1.5 size-1.5 shrink-0 rounded-full" style={{ background: glow }} />
                  <span className="leading-snug">{it.title}</span>
                </motion.li>
              ))}
            </ul>
            <p className="mt-4 text-xs text-white/50">Click the door to step inside.</p>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.li>
  )
}

/* --------------------------------------------------------------------- room */

/** The page behind a door: arrives as the view comes through the doorway, settling from a slight push-in. */
function Room({ door, onClose }: { door: Door; onClose: () => void }) {
  const { reduced } = useMotionPref()
  const [i, setI] = useState(0)
  const item = door.items[i]

  return (
    <motion.div
      data-lenis-prevent
      className="h-full overflow-y-auto bg-[#0b0b0d] text-white"
      initial={reduced ? { opacity: 0 } : { opacity: 0, scale: 1.12 }}
      animate={{ opacity: 1, scale: 1 }}
      // leaving: the room shrinks back into the doorway as the view pulls out
      exit={reduced ? { opacity: 0, transition: { duration: 0.2 } } : { opacity: 0, scale: 0.82, transition: { duration: 0.4, ease: [0.55, 0, 0.75, 0] } }}
      transition={{ duration: reduced ? 0.2 : 0.7, ease: SMOOTH }}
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

const ZOOM_S = 1.05 // how long the walk through the doorway takes

/**
 * "Magic happens behind the doors", as in the reel: four dark doors. Hover one and it lights up
 * in its colour while the others fall back, with a card of what's inside. Click and you go in:
 * the door swings open and the view pushes straight through the doorway, then the room (a
 * full-screen page of that category's work) takes over. Escape / Back plays it in reverse: the
 * room shrinks into the doorway and the view pulls back out to the row of doors, focus on the one
 * you entered. With reduced motion the room simply fades in and out.
 */
export function DoorsSection() {
  const { reduced } = useMotionPref()
  const dlg = useRef<HTMLDialogElement>(null)
  const opener = useRef<HTMLElement | null>(null)
  const stage = useRef<HTMLUListElement>(null)
  const [door, setDoor] = useState<Door | null>(null)
  const [hovered, setHovered] = useState<string | null>(null)
  // the walk: idle → entering (push through the doorway) → inside (room on top, doors held
  // zoomed in behind it) → leaving (pull back out through the doorway) → idle
  const [phase, setPhase] = useState<'idle' | 'entering' | 'inside' | 'leaving'>('idle')
  const [active, setActive] = useState<string | null>(null)
  const [origin, setOrigin] = useState({ x: 0.5, y: 0.5 })
  const busy = phase !== 'idle'
  const lx = useMotionValue(-999)
  const ly = useMotionValue(-999)
  const tint = DOORS.find((d) => d.id === hovered)?.glow.replace(/0\.\d+\)$/, '0.16)') ?? 'rgba(255,255,255,0.06)'
  const lantern = useMotionTemplate`radial-gradient(420px circle at ${lx}px ${ly}px, ${tint}, transparent 70%)`

  const enter = (d: Door, frame: HTMLElement) => {
    if (busy) return
    opener.current = frame.closest('button')
    if (reduced) return setDoor(d)
    // zoom towards the middle of this doorway
    const s = stage.current?.getBoundingClientRect()
    const r = frame.getBoundingClientRect()
    if (s) setOrigin({ x: (r.left + r.width / 2 - s.left) / s.width, y: (r.top + r.height * 0.55 - s.top) / s.height })
    setActive(d.id)
    setPhase('entering')
    window.setTimeout(() => {
      setDoor(d)
      setPhase('inside')
    }, (0.3 + ZOOM_S) * 1000)
  }

  // "Back to all doors": the room shrinks back into the doorway, then the view pulls out
  const close = useCallback(() => {
    setDoor(null)
    if (reduced) return
    setPhase('leaving')
    window.setTimeout(() => setPhase('idle'), (0.35 + ZOOM_S + 0.15) * 1000)
  }, [reduced])

  useEffect(() => {
    if (phase === 'idle') {
      setActive(null)
      setHovered(null)
    }
  }, [phase])

  useEffect(() => {
    const d = dlg.current
    if (!d || !door) return
    if (!d.open) d.showModal()
    d.querySelector<HTMLElement>('[data-autofocus]')?.focus()
    document.body.style.overflow = 'hidden'
    const onCancel = (e: Event) => {
      e.preventDefault()
      close()
    }
    d.addEventListener('cancel', onCancel)
    return () => d.removeEventListener('cancel', onCancel)
  }, [door, close])

  const finished = () => {
    dlg.current?.close()
    document.body.style.overflow = ''
    opener.current?.focus({ preventScroll: true })
  }

  const going = DOORS.find((d) => d.id === active)
  // the row of doors: pushed in while entering, held while inside, eased back out when leaving
  const zoom =
    phase === 'entering'
      ? { scale: 9, transition: { delay: 0.3, duration: ZOOM_S, ease: [0.7, 0, 0.84, 0] as const } }
      : phase === 'inside'
        ? { scale: 9, transition: { duration: 0 } }
        : phase === 'leaving'
          ? { scale: 1, transition: { delay: 0.35, duration: ZOOM_S, ease: [0.16, 1, 0.3, 1] as const } }
          : { scale: 1, transition: { duration: 0 } }
  const hideText = phase === 'entering' || phase === 'inside'

  return (
    <section id="doors" aria-labelledby="doors-title" className="relative px-2 py-10 sm:px-4 md:py-16">
      <div
        className="relative overflow-hidden rounded-[2rem] bg-[#0b0b0d] py-20 text-white shadow-[0_40px_120px_-60px_rgba(0,0,0,0.8)] ring-1 ring-white/10 md:rounded-[2.5rem] md:py-28"
        onPointerMove={(e) => {
          if (reduced || e.pointerType === 'touch') return
          const r = e.currentTarget.getBoundingClientRect()
          lx.set(e.clientX - r.left)
          ly.set(e.clientY - r.top)
        }}
      >
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(70%_50%_at_50%_0%,rgba(255,255,255,0.07),transparent_70%)]" aria-hidden="true" />
        {/* a lantern of light that follows the cursor, tinted by the door you're on */}
        {!reduced && <motion.div className="pointer-events-none absolute inset-0 transition-opacity duration-500" style={{ background: lantern }} aria-hidden="true" />}
        {/* a faint floor line the doors stand on */}
        <div className="pointer-events-none absolute inset-x-0 top-[62%] h-px bg-gradient-to-r from-transparent via-white/10 to-transparent max-lg:hidden" aria-hidden="true" />
        <div className="container-x relative">
          <motion.div animate={{ opacity: hideText ? 0 : 1 }} transition={{ duration: 0.4, delay: phase === 'leaving' ? 0.9 : 0 }}>
            <p className="text-center font-mono text-[11px] uppercase tracking-[0.3em] text-white/50">Behind the doors</p>
            <h2 id="doors-title" className="mx-auto mt-4 max-w-3xl text-center font-display text-4xl font-bold leading-[1.05] tracking-tight sm:text-6xl">
              <WordReveal text="Magic happens behind the doors." stagger={0.07} />
            </h2>
            <p className="mx-auto mt-5 max-w-xl text-center text-white/60">Four rooms — AI &amp; ML, full-stack builds, a hackathon and certificates. Hover a door, then step inside.</p>
          </motion.div>

          <motion.ul
            ref={stage}
            className="mx-auto mt-14 grid max-w-5xl grid-cols-2 gap-x-5 gap-y-10 sm:gap-x-8 lg:grid-cols-4"
            style={{ originX: origin.x, originY: origin.y }}
            animate={zoom}
            onMouseLeave={() => !busy && setHovered(null)}
          >
            {DOORS.map((d, i) => (
              <DoorButton
                key={d.id}
                door={d}
                index={i}
                lit={hovered === d.id || active === d.id}
                faded={(hovered !== null && hovered !== d.id) || (active !== null && active !== d.id)}
                entering={active === d.id && phase !== 'idle'}
                onHover={(id) => !busy && setHovered(id)}
                onEnter={enter}
              />
            ))}
          </motion.ul>

          <motion.div className="mt-20 flex flex-col items-center gap-6 text-center" animate={{ opacity: hideText ? 0 : 1 }} transition={{ duration: 0.4, delay: phase === 'leaving' ? 0.9 : 0 }}>
            <p className="font-display text-3xl font-bold leading-tight sm:text-5xl">
              Got an idea?
              <br />
              <span className="text-white/50">Let’s build it together.</span>
            </p>
            <a href="#contact" className="inline-flex min-h-11 items-center gap-2 rounded-full bg-white px-6 text-sm font-semibold text-[#0b0b0d]">
              Start a conversation <span aria-hidden="true">→</span>
            </a>
          </motion.div>
        </div>
      </div>

      {/* the doorway's light: fills the screen as you reach it, and clears as you step back out */}
      <AnimatePresence>
        {going && phase !== 'idle' && (
          <motion.div
            key={going.id}
            className="pointer-events-none fixed inset-0 z-[80]"
            style={{ background: `radial-gradient(circle at 50% 50%, ${solid(going.glow)}, #0b0b0d 75%)` }}
            initial={{ opacity: 0 }}
            animate={
              phase === 'leaving'
                ? { opacity: 0, transition: { delay: 0.3, duration: 0.5 } }
                : { opacity: 1, transition: { delay: 0.3 + ZOOM_S * 0.7, duration: ZOOM_S * 0.35 } }
            }
            exit={{ opacity: 0, transition: { duration: 0.2 } }}
            aria-hidden="true"
          />
        )}
      </AnimatePresence>

      <dialog ref={dlg} aria-labelledby="room-title" className="fixed inset-0 m-0 h-dvh max-h-none w-screen max-w-none bg-transparent p-0 backdrop:bg-transparent">
        <AnimatePresence onExitComplete={finished}>{door && <Room key={door.id} door={door} onClose={close} />}</AnimatePresence>
      </dialog>
    </section>
  )
}
