import { useRef, useState } from 'react'
import { motion, useScroll, useTransform, type MotionValue } from 'motion/react'
import { direction } from '../../content/profile'
import { Heading } from '../Heading'
import { Reveal } from '../ui'
import { TiltCard } from '../fx'
import { SMOOTH, spring, useMotionPref } from '../../lib/motion'

type Goal = 'shortTerm' | 'vision'

function GoalCard({ icon, label, title, quote, detail, delay, on, onHover }: { icon: 'flag' | 'star'; label: string; title: string; quote: string; detail: string; delay: number; on: boolean; onHover: (v: boolean) => void }) {
  return (
    <Reveal delay={delay} className="h-full">
      <TiltCard max={6} className="rounded-3xl">
        <div
          onMouseEnter={() => onHover(true)}
          onMouseLeave={() => onHover(false)}
          className={`panel group relative h-full overflow-hidden rounded-3xl p-6 transition-[border-color,box-shadow] duration-500 sm:p-8 ${on ? 'border-cream/50 shadow-[0_30px_70px_-40px_rgba(0,0,0,0.6)]' : ''}`}
        >
          <div className="glow-accent pointer-events-none absolute -right-16 -top-16 size-56 rounded-full blur-2xl" aria-hidden="true" />
          <div className="relative flex items-center gap-3">
            <motion.span className={`grid size-11 place-items-center rounded-xl border transition-colors duration-500 ${on ? 'border-cream bg-cream text-ink' : 'border-line bg-ink text-cream'}`} animate={{ rotate: on ? -10 : 0, scale: on ? 1.08 : 1 }} transition={spring} aria-hidden="true">
              <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
                {icon === 'flag' ? <path d="M5 21V4m0 0h11l-2 4 2 4H5" /> : <path d="M12 3l2.6 5.6L20 9.4l-4 3.9.9 5.7L12 16.3 7.1 19l.9-5.7-4-3.9 5.4-.8L12 3Z" />}
              </svg>
            </motion.span>
            <span className="font-mono text-[11px] font-semibold uppercase tracking-[0.18em] text-cream-2">{label}</span>
          </div>
          <h3 className="relative mt-5 font-display text-2xl font-bold text-cream">{title}</h3>
          <p className="relative mt-3 text-lg leading-relaxed text-cream">“{quote}”</p>
          <p className="relative mt-3 text-sm leading-relaxed text-cream-2">{detail}</p>
        </div>
      </TiltCard>
    </Reveal>
  )
}

/** Now → next 12 months → career direction, as a path whose stops light up with the hovered card. */
function Path({ active, setActive }: { active: Goal | null; setActive: (g: Goal | null) => void }) {
  const { reduced } = useMotionPref()
  const stops: { id: Goal | 'now'; label: string }[] = [
    { id: 'now', label: 'Now · student' },
    { id: 'shortTerm', label: direction.shortTerm.label },
    { id: 'vision', label: direction.vision.label },
  ]
  const reach = active === 'vision' ? 2 : active === 'shortTerm' ? 1 : 0
  return (
    <div className="relative mx-auto mb-10 max-w-3xl px-[var(--pad)] [--pad:0.5rem] sm:[--pad:1.5rem]">
      {/* the line runs between the centres of the first and last stops */}
      <div className="absolute left-[calc(var(--pad)+9px)] right-[calc(var(--pad)+9px)] top-[9px] h-px bg-line" aria-hidden="true" />
      <motion.div
        className="absolute left-[calc(var(--pad)+9px)] right-[calc(var(--pad)+9px)] top-[9px] h-px origin-left bg-cream"
        initial={{ scaleX: 0 }}
        animate={{ scaleX: reach / 2 }}
        transition={{ duration: 0.6, ease: SMOOTH }}
        aria-hidden="true"
      />
      {/* travelling dot along the path */}
      {!reduced && (
        <motion.span
          className="absolute top-[6px] size-[7px] rounded-full bg-cream"
          animate={{ left: ['calc(var(--pad) + 6px)', 'calc(100% - var(--pad) - 13px)'], opacity: [0, 1, 1, 0] }}
          transition={{ duration: 3.2, repeat: Infinity, ease: 'easeInOut' }}
          aria-hidden="true"
        />
      )}
      <ol className="relative flex justify-between">
        {stops.map((s, i) => {
          const on = i <= reach
          // end stops align their label inwards so it never runs off a narrow screen
          const align = i === 0 ? 'items-start text-left' : i === stops.length - 1 ? 'items-end text-right' : 'items-center text-center'
          return (
            <li key={s.id} className={`flex flex-col ${align}`}>
              <button
                type="button"
                onMouseEnter={() => setActive(s.id === 'now' ? null : s.id)}
                onFocus={() => setActive(s.id === 'now' ? null : s.id)}
                onMouseLeave={() => setActive(null)}
                onBlur={() => setActive(null)}
                aria-label={s.id === 'now' ? 'Now: student' : `Highlight goal: ${s.label}`}
                className={`flex min-h-11 flex-col gap-2 shadow-none hover:shadow-none ${align}`}
              >
                <motion.span className={`size-[19px] rounded-full border-2 transition-colors duration-300 ${on ? 'border-cream bg-cream' : 'border-line bg-ink'}`} animate={{ scale: i === reach ? 1.25 : 1 }} transition={spring} />
                <span className={`max-w-[6.5rem] font-mono text-[10px] uppercase tracking-[0.16em] transition-colors sm:max-w-none sm:whitespace-nowrap ${on ? 'text-cream' : 'text-muted'}`}>{s.label}</span>
              </button>
            </li>
          )
        })}
      </ol>
    </div>
  )
}

/** One word of the conviction: fades from faint to solid as the quote scrolls through view. */
function Word({ w, i, total, p }: { w: string; i: number; total: number; p: MotionValue<number> }) {
  const start = i / total
  const opacity = useTransform(p, [start, start + 1 / total], [0.15, 1])
  return (
    <motion.span className="inline-block" style={{ opacity }}>
      {w}&nbsp;
    </motion.span>
  )
}

function Conviction() {
  const { reduced } = useMotionPref()
  const ref = useRef<HTMLParagraphElement>(null)
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start 85%', 'end 45%'] })
  const words = `“${direction.conviction}”`.split(' ')
  return (
    <p ref={ref} className="mx-auto mt-3 max-w-3xl font-display text-xl font-semibold leading-snug text-cream sm:text-2xl" aria-label={direction.conviction}>
      {reduced ? `“${direction.conviction}”` : words.map((w, i) => <Word key={i} w={w} i={i} total={words.length} p={scrollYProgress} />)}
    </p>
  )
}

/** "Where I'm heading": short-term objective, longer-term direction, and a guiding conviction. */
export function DirectionSection() {
  const [active, setActive] = useState<Goal | null>(null)
  return (
    <section id="direction" aria-labelledby="direction-title" className="relative py-24 md:py-32">
      <div className="container-x">
        <Heading pill="Direction & north star" title="Where I’m heading" id="direction-title">
          Goals grounded in what I’m building now — not claims about what I’ve already done.
        </Heading>
        <Path active={active} setActive={setActive} />
        <div className="mx-auto grid max-w-5xl gap-5 md:grid-cols-2">
          <GoalCard icon="flag" {...direction.shortTerm} delay={0} on={active === 'shortTerm'} onHover={(v) => setActive(v ? 'shortTerm' : null)} />
          <GoalCard icon="star" {...direction.vision} delay={0.08} on={active === 'vision'} onHover={(v) => setActive(v ? 'vision' : null)} />
        </div>
        <Reveal delay={0.12} className="relative mx-auto mt-5 max-w-5xl overflow-hidden rounded-3xl border border-accent/25 bg-[linear-gradient(120deg,rgba(0,0,0,0.024),rgba(212,212,212,0.06))] px-6 py-8 text-center sm:px-12">
          <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-accent">The guiding conviction</p>
          <Conviction />
        </Reveal>
      </div>
    </section>
  )
}
