import type { ReactNode } from 'react'
import { motion } from 'motion/react'
import { Reveal } from './ui'
import { SMOOTH, useMotionPref } from '../lib/motion'

/** Title words rise one after another from behind a mask and come into focus. */
export function BounceWords({ text, delay = 0.08 }: { text: string; delay?: number }) {
  const { reduced } = useMotionPref()
  const words = text.split(' ')
  if (reduced) return <>{text}</>
  return (
    <motion.span
      className="inline"
      initial="hidden"
      whileInView="show"
      viewport={{ once: true, margin: '0px 0px -10% 0px' }}
      transition={{ staggerChildren: 0.08, delayChildren: delay }}
      aria-label={text}
    >
      {words.map((w, i) => (
        <span key={i} className="inline-block overflow-hidden pb-[0.12em] align-bottom" aria-hidden="true">
          <motion.span
            className="inline-block"
            variants={{ hidden: { y: '110%', opacity: 0 }, show: { y: '0%', opacity: 1, transition: { duration: 1, ease: SMOOTH } } }}
          >
            {w}
            {i < words.length - 1 ? ' ' : ''}
          </motion.span>
        </span>
      ))}
    </motion.span>
  )
}

/** Hand-drawn clay underline that draws itself in from left to right. */
export function Squiggle({ className = 'mx-auto mt-4 h-3 w-28', delay = 0.45 }: { className?: string; delay?: number }) {
  return (
    <svg viewBox="0 0 120 12" preserveAspectRatio="none" className={`${className} overflow-visible text-accent`} aria-hidden="true">
      <motion.path
        d="M2 8 C 18 2, 30 2, 44 7 S 70 12, 84 6 S 108 2, 118 6"
        fill="none"
        stroke="currentColor"
        strokeWidth="3"
        strokeLinecap="round"
        initial={{ pathLength: 0, opacity: 0 }}
        whileInView={{ pathLength: 1, opacity: 1 }}
        viewport={{ once: true }}
        transition={{ pathLength: { duration: 1.1, delay, ease: SMOOTH }, opacity: { duration: 0.2, delay } }}
      />
    </svg>
  )
}

/**
 * Section heading, editorial style: a large serif title on the left and its short description
 * beside it on wide screens (stacked on narrow ones), resting on a hairline.
 * `pill` is kept for callers and used as the heading's accessible description only.
 */
export function Heading(props: { pill: string; title: ReactNode; id: string; children?: ReactNode }) {
  const { title, id, children } = props
  return (
    <Reveal className="mb-12 grid gap-4 border-b border-line pb-8 md:mb-16 md:grid-cols-[1fr_minmax(0,26rem)] md:items-end md:gap-12">
      <h2 id={id} className="font-display text-[clamp(2.5rem,6vw,4.5rem)] leading-[1] text-cream">
        {typeof title === 'string' ? <BounceWords text={title} /> : title}
      </h2>
      {children && <div className="max-w-[60ch] text-base leading-relaxed text-cream-2 md:pb-2 md:text-lg">{children}</div>}
    </Reveal>
  )
}

/** Friendly placeholder for a section that has no entries yet. */
export function EmptyState({ icon, title, body, action }: { icon: ReactNode; title: string; body: string; action?: ReactNode }) {
  return (
    <Reveal className="panel relative mx-auto max-w-2xl overflow-hidden rounded-3xl px-6 py-12 text-center sm:px-10">
      <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-accent/50 to-transparent" aria-hidden="true" />
      <div className="glow-accent pointer-events-none absolute left-1/2 top-0 size-72 -translate-x-1/2 -translate-y-1/2 rounded-full blur-2xl" aria-hidden="true" />
      <span className="relative mx-auto grid size-14 place-items-center rounded-2xl border border-accent/30 bg-accent/10 text-accent">{icon}</span>
      <p className="relative mt-5 font-display text-2xl font-bold text-cream">{title}</p>
      <p className="relative mx-auto mt-2 max-w-md text-cream-2">{body}</p>
      {action && <div className="relative mt-6 flex justify-center">{action}</div>}
    </Reveal>
  )
}
