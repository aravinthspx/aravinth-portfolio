import { useRef, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { useTheme, type Theme } from '../lib/theme'
import { useMotionPref } from '../lib/motion'

let switching = false // a reveal is still running: ignore further clicks until it ends

/** Switch theme; where supported, the new theme spreads out in a circle from (x, y). */
function switchTheme(next: Theme, set: (t: Theme) => void, x: number, y: number, animate: boolean) {
  if (switching) return
  const doc = document as Document & { startViewTransition?: (cb: () => void) => { ready: Promise<void>; finished: Promise<void> } }
  // hidden tabs hold view transitions until shown, so switch instantly there
  if (!animate || !doc.startViewTransition || document.visibilityState !== 'visible') return set(next)
  switching = true
  const r = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y))
  const t = doc.startViewTransition(() => set(next))
  t.ready
    .then(() => {
      document.documentElement.animate(
        { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${r}px at ${x}px ${y}px)`] },
        { duration: 800, easing: 'cubic-bezier(0.22, 1, 0.36, 1)', pseudoElement: '::view-transition-new(root)' },
      )
    })
    .catch(() => {})
  t.finished.finally(() => (switching = false))
}

// Pure black and white, whatever the theme tokens say.
const BLACK = '#0b0b0b'
const WHITE = '#f7f7f5'
const TRAVEL = 28 // knob travel, px (track 60 − padding 8 − knob 24)
const SPRING = { type: 'spring', stiffness: 420, damping: 30, mass: 0.8 } as const

const STARS = [
  { x: 9, y: 9, s: 2, d: 0 },
  { x: 18, y: 19, s: 1.5, d: 0.35 },
  { x: 25, y: 8, s: 1.2, d: 0.7 },
  { x: 7, y: 20, s: 1, d: 1.05 },
  { x: 30, y: 15, s: 1, d: 0.5 },
]
const RAYS = Array.from({ length: 8 }, (_, i) => (i * Math.PI) / 4)
const CRATERS = [
  { cx: 9.5, cy: 9, r: 2.2 },
  { cx: 15, cy: 14.5, r: 1.6 },
  { cx: 9, cy: 15.5, r: 1.1 },
]

/**
 * Day / night switch in the header, in black and white.
 * Light: a white track with drifting clouds and a black sun whose rays turn slowly.
 * Dark: a black track with twinkling stars and a white, cratered moon.
 * The knob squashes as it slides and rolls over; a ring pulses out on each click, and the
 * new theme spreads across the page in a circle from the knob. A real switch for assistive tech.
 */
export function ThemeSwitch({ className = '' }: { className?: string }) {
  const { reduced } = useMotionPref()
  const { theme, setTheme } = useTheme()
  const dark = theme === 'dark'
  const knob = useRef<HTMLSpanElement>(null)
  const [pulse, setPulse] = useState(0)

  const flip = () => {
    const r = knob.current?.getBoundingClientRect()
    if (!reduced) setPulse((n) => n + 1)
    switchTheme(dark ? 'light' : 'dark', setTheme, r ? r.left + r.width / 2 : innerWidth - 60, r ? r.top + r.height / 2 : 40, !reduced)
  }

  const mode = dark ? 'dark' : 'light'
  const t = reduced ? { duration: 0 } : SPRING

  return (
    <motion.button
      type="button"
      role="switch"
      aria-checked={dark}
      aria-label="Dark theme"
      title={dark ? 'Switch to light theme' : 'Switch to dark theme'}
      onClick={flip}
      initial={false}
      animate={mode}
      whileHover={reduced ? undefined : 'hover'}
      whileTap={reduced ? undefined : { scale: 0.93 }}
      className={`group relative inline-flex h-8 w-[60px] shrink-0 cursor-pointer items-center rounded-full p-1 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cream ${className}`}
    >
      {/* track */}
      <motion.span
        aria-hidden="true"
        className="absolute inset-0 overflow-hidden rounded-full"
        variants={{
          light: { backgroundColor: WHITE, boxShadow: 'inset 0 1px 3px rgba(0,0,0,0.18), 0 0 0 1px rgba(0,0,0,0.12)' },
          dark: { backgroundColor: BLACK, boxShadow: 'inset 0 1px 3px rgba(0,0,0,0.6), 0 0 0 1px rgba(255,255,255,0.16)' },
        }}
        transition={reduced ? { duration: 0 } : { duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
      >
        {/* stars (night), on the left while the moon sits right */}
        {STARS.map((s, i) => (
          <motion.span
            key={i}
            className="absolute rounded-full"
            style={{ left: s.x, top: s.y, width: s.s, height: s.s, background: WHITE }}
            variants={{
              light: { opacity: 0, scale: 0, y: 6, transition: { duration: 0.2 } },
              dark: { opacity: 1, scale: 1, y: 0, transition: reduced ? { duration: 0 } : { delay: 0.12 + i * 0.05, ...SPRING } },
            }}
          >
            {!reduced && dark && (
              <motion.span
                className="absolute inset-0 rounded-full"
                style={{ background: WHITE, boxShadow: `0 0 4px 1px ${WHITE}` }}
                animate={{ opacity: [0.15, 1, 0.15], scale: [0.7, 1.5, 0.7] }}
                transition={{ duration: 2.2, delay: s.d, repeat: Infinity, ease: 'easeInOut' }}
              />
            )}
          </motion.span>
        ))}

        {/* clouds (day), on the right while the sun sits left */}
        {[
          { x: 33, y: 7, w: 14, d: 0 },
          { x: 40, y: 17, w: 11, d: 0.6 },
        ].map((c, i) => (
          <motion.span
            key={i}
            className="absolute"
            style={{ left: c.x, top: c.y }}
            variants={{
              light: { opacity: 1, x: 0, transition: reduced ? { duration: 0 } : { delay: 0.1 + i * 0.08, ...SPRING } },
              dark: { opacity: 0, x: 14, transition: { duration: 0.2 } },
            }}
          >
            <motion.svg
              width={c.w}
              height={c.w * 0.5}
              viewBox="0 0 20 10"
              animate={reduced ? undefined : { x: [0, 3, 0] }}
              transition={{ duration: 4 + i, delay: c.d, repeat: Infinity, ease: 'easeInOut' }}
            >
              <path d="M4 10a4 4 0 0 1 .6-7.95A5 5 0 0 1 14 3.2 3.5 3.5 0 1 1 16.5 10Z" fill="rgba(0,0,0,0.13)" />
            </motion.svg>
          </motion.span>
        ))}
      </motion.span>

      {/* knob: slides, squashes mid-way and rolls over; hover lifts it */}
      <motion.span
        ref={knob}
        aria-hidden="true"
        className="relative z-[1] grid size-6 place-items-center"
        variants={{
          light: { x: 0, rotate: 0, scaleX: reduced ? 1 : [1, 1.3, 1], transition: { ...t, scaleX: { duration: 0.42, times: [0, 0.4, 1] } } },
          dark: { x: TRAVEL, rotate: 360, scaleX: reduced ? 1 : [1, 1.3, 1], transition: { ...t, scaleX: { duration: 0.42, times: [0, 0.4, 1] } } },
          hover: { scale: 1.12, transition: { type: 'spring', stiffness: 500, damping: 18 } },
        }}
      >
        {/* soft glow behind the knob */}
        <motion.span
          className="absolute -inset-1.5 rounded-full blur-[6px]"
          variants={{ light: { opacity: 0.25, backgroundColor: 'rgba(0,0,0,0.35)' }, dark: { opacity: 0.55, backgroundColor: 'rgba(255,255,255,0.5)' }, hover: { opacity: 0.8 } }}
          transition={{ duration: 0.4 }}
        />
        <svg viewBox="0 0 24 24" className="relative size-6 overflow-visible">
          {/* sun rays: grow out in daylight and turn slowly */}
          <motion.g
            style={{ originX: '12px', originY: '12px' }}
            animate={reduced || dark ? { rotate: 0 } : { rotate: 360 }}
            transition={reduced || dark ? { duration: 0 } : { duration: 14, repeat: Infinity, ease: 'linear' }}
          >
            {RAYS.map((a, i) => (
              <motion.line
                key={i}
                x1={12 + Math.cos(a) * 8}
                y1={12 + Math.sin(a) * 8}
                x2={12 + Math.cos(a) * 11}
                y2={12 + Math.sin(a) * 11}
                stroke={BLACK}
                strokeWidth={1.8}
                strokeLinecap="round"
                variants={{
                  light: { pathLength: 1, opacity: 1, transition: reduced ? { duration: 0 } : { delay: 0.15 + i * 0.03, duration: 0.3 } },
                  dark: { pathLength: 0, opacity: 0, transition: { duration: 0.15 } },
                }}
              />
            ))}
          </motion.g>
          {/* body: a small black sun that swells into a full white moon */}
          <motion.circle
            cx={12}
            cy={12}
            variants={{ light: { r: 5.5, fill: BLACK }, dark: { r: 11, fill: WHITE } }}
            transition={reduced ? { duration: 0 } : { duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
          />
          {/* moon craters */}
          {CRATERS.map((c, i) => (
            <motion.circle
              key={i}
              cx={c.cx}
              cy={c.cy}
              fill="rgba(0,0,0,0.16)"
              variants={{
                light: { r: 0, transition: { duration: 0.12 } },
                dark: { r: c.r, transition: reduced ? { duration: 0 } : { delay: 0.22 + i * 0.06, type: 'spring', stiffness: 500, damping: 16 } },
              }}
            />
          ))}
        </svg>

        {/* a ring that pulses out on each click */}
        <AnimatePresence>
          {pulse > 0 && (
            <motion.span
              key={pulse}
              className="pointer-events-none absolute inset-0 rounded-full"
              style={{ boxShadow: `0 0 0 1.5px ${dark ? WHITE : BLACK}` }}
              initial={{ scale: 1, opacity: 0.9 }}
              animate={{ scale: 2.6, opacity: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
            />
          )}
        </AnimatePresence>
      </motion.span>
    </motion.button>
  )
}
