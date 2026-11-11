import { useEffect, useRef, useState } from 'react'
import { motion, useMotionValue, useSpring, useTransform } from 'motion/react'
import { useTheme, type Theme } from '../lib/theme'
import { useMotionPref } from '../lib/motion'

const ROPE = 46 // resting length of the cord below the header, px
const PULL = 34 // how far a pull travels before the switch clicks

let switching = false // a reveal is still running: ignore further pulls until it ends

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
        { duration: 750, easing: 'cubic-bezier(0.22, 1, 0.36, 1)', pseudoElement: '::view-transition-new(root)' },
      )
    })
    .catch(() => {})
  t.finished.finally(() => (switching = false))
}

/**
 * Theme switch as a pull cord hanging under the header, like a lamp: a beaded chain with a
 * ceramic knob. Drag it down (or click / press Enter) and it springs back with a bounce as the
 * theme flips. It swings when the pointer brushes past. It's a real switch for assistive tech.
 */
export function RopeSwitch() {
  const { reduced } = useMotionPref()
  const { theme, setTheme } = useTheme()
  const dark = theme === 'dark'
  const knob = useRef<HTMLButtonElement>(null)
  const anchor = useRef<HTMLDivElement>(null)
  const y = useMotionValue(0) // how far the knob is pulled down
  const sy = useSpring(y, { stiffness: 520, damping: 13, mass: 0.6 })
  const swing = useMotionValue(0)
  const angle = useSpring(swing, { stiffness: 45, damping: 3.2, mass: 1 }) // a loose pendulum
  const cord = useTransform(sy, (v) => ROPE + v)
  const dragged = useRef(false) // true for a moment after a drag, so its trailing click is ignored
  const [hint, setHint] = useState(false)

  // brushing past swings the cord, depending on how fast and which way the pointer moves
  useEffect(() => {
    if (reduced) return
    let lastX = 0
    let lastT = 0
    const on = (e: PointerEvent) => {
      const a = anchor.current?.getBoundingClientRect()
      const now = performance.now()
      if (a && Math.abs(e.clientX - a.left) < 60 && e.clientY > a.top - 10 && e.clientY < a.top + ROPE + 70) {
        const vx = (e.clientX - lastX) / Math.max(1, now - lastT)
        const kick = Math.max(-22, Math.min(22, vx * 9))
        if (Math.abs(kick) > 1.5) {
          swing.set(kick)
          window.setTimeout(() => swing.set(0), 90)
        }
      }
      lastX = e.clientX
      lastT = now
    }
    window.addEventListener('pointermove', on, { passive: true })
    return () => window.removeEventListener('pointermove', on)
  }, [reduced, swing])

  const flip = () => {
    const r = knob.current?.getBoundingClientRect()
    switchTheme(dark ? 'light' : 'dark', setTheme, r ? r.left + r.width / 2 : innerWidth - 60, r ? r.top + r.height / 2 : 80, !reduced)
  }

  // a click or key press plays a full pull: down, click, back up with a bounce
  const pullOnce = () => {
    if (reduced) return flip()
    y.set(PULL)
    window.setTimeout(() => {
      flip()
      y.set(0)
      swing.set(dark ? 8 : -8)
      window.setTimeout(() => swing.set(0), 120)
    }, 170)
  }

  return (
    <div ref={anchor} className="pointer-events-none absolute right-[3.3rem] top-0 z-10 md:right-[3.6rem]">
      <motion.div className="relative origin-top" style={{ rotate: reduced ? 0 : angle }}>
        {/* beaded chain */}
        <motion.span
          className="absolute left-1/2 top-0 w-[3px] -translate-x-1/2 bg-[radial-gradient(circle,var(--color-cream-2)_1.1px,transparent_1.4px)] bg-[length:3px_5px]"
          style={{ height: cord }}
          aria-hidden="true"
        />
        {/* knob */}
        <motion.button
          ref={knob}
          type="button"
          role="switch"
          aria-checked={dark}
          aria-label="Dark theme"
          title={dark ? 'Pull for light theme' : 'Pull for dark theme'}
          onClick={() => !dragged.current && pullOnce()}
          onPointerEnter={() => setHint(true)}
          onPointerLeave={() => setHint(false)}
          onFocus={() => setHint(true)}
          onBlur={() => setHint(false)}
          drag={reduced ? false : 'y'}
          dragConstraints={{ top: 0, bottom: PULL + 18 }}
          dragElastic={0.15}
          dragSnapToOrigin
          dragTransition={{ bounceStiffness: 520, bounceDamping: 12 }}
          onDragStart={() => (dragged.current = true)}
          onDragEnd={(_, info) => {
            window.setTimeout(() => (dragged.current = false), 60)
            if (info.offset.y > PULL * 0.75) flip()
            swing.set(info.velocity.x / 60)
            window.setTimeout(() => swing.set(0), 100)
          }}
          className="pointer-events-auto absolute left-1/2 grid h-9 w-6 -translate-x-1/2 cursor-grab touch-none place-items-center rounded-full ring-1 ring-line bg-[linear-gradient(180deg,var(--color-ink),var(--color-ink-3))] text-cream-2 shadow-[0_8px_18px_-8px_rgba(0,0,0,0.6),inset_0_1px_0_rgba(255,255,255,0.35)] hover:shadow-none active:cursor-grabbing"
          style={{ top: ROPE, y: reduced ? 0 : sy }}
          whileHover={{ scale: 1.08 }}
        >
          {/* warm glow when the lights are "off" (dark theme) */}
          {dark && <span className="pointer-events-none absolute -inset-2 rounded-full bg-[#ffd27a]/25 blur-md" aria-hidden="true" />}
          <svg viewBox="0 0 24 24" className="relative size-3.5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
            {dark ? (
              <path d="M12 3v2M12 19v2M5 12H3M21 12h-2M6.3 6.3 4.9 4.9M19.1 19.1l-1.4-1.4M6.3 17.7l-1.4 1.4M19.1 4.9l-1.4 1.4M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8Z" />
            ) : (
              <path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5Z" />
            )}
          </svg>
          {/* hint label */}
          <motion.span
            className="pointer-events-none absolute right-full top-1/2 mr-3 -translate-y-1/2 whitespace-nowrap rounded-full bg-ink ring-1 ring-line px-2.5 py-1 font-mono text-[10px] uppercase tracking-[0.16em] text-cream-2 shadow-md"
            initial={false}
            animate={{ opacity: hint ? 1 : 0, x: hint ? 0 : 6 }}
            transition={{ duration: 0.2 }}
            aria-hidden="true"
          >
            Pull for {dark ? 'light' : 'dark'}
          </motion.span>
        </motion.button>
      </motion.div>
    </div>
  )
}
