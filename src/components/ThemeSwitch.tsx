import { useEffect, useId, useRef, useState } from 'react'
import { motion } from 'motion/react'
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

// Geometry, in the 64 × 32 viewBox (drawn 1:1 in px).
const HEAD = { x: 31, y: 16 } // match head at rest
const PIVOT = '56px 16px' // the end you hold: the match tilts up around it once lit
const TILT = 8 // degrees
const IGNITE_MS = 340 // the head leaves the striker and catches here
const EASE = 'cubic-bezier(0.22, 1, 0.36, 1)'
// sparks thrown off the striker, as [angle, distance]
const SPARKS: [number, number][] = [
  [-2.6, 9], [-2.1, 11], [-1.7, 8], [-1.2, 10], [-0.6, 7], [2.5, 6], [-2.9, 7],
]

/**
 * Light / dark as a match in a black matchbox.
 * Dark theme: the match lies unlit. Click: it winds back, scrapes across the striker
 * (sparks fly), catches, tilts up with a flickering flame, and light spreads over the page
 * from the flame. Click again: the flame goes out, a curl of smoke rises and the dark
 * spreads from the same spot. Hover nudges the match toward the striker, or feeds the flame.
 * A real switch for assistive tech; with reduced motion it just swaps state.
 */
export function ThemeSwitch({ className = '' }: { className?: string }) {
  const { reduced } = useMotionPref()
  const { theme, setTheme } = useTheme()
  const dark = theme === 'dark'
  const [lit, setLit] = useState(!dark) // light theme = match burning
  const [strikes, setStrikes] = useState(0)
  const [puffs, setPuffs] = useState(0)
  const btn = useRef<HTMLButtonElement>(null)
  const slide = useRef<SVGGElement>(null)
  const busy = useRef(false)
  const hatch = `hatch-${useId().replace(/[^a-zA-Z0-9-]/g, '')}`

  // follow theme changes made elsewhere
  useEffect(() => setLit(!dark), [dark])

  const flameAt = () => {
    const r = btn.current?.getBoundingClientRect()
    if (!r) return { x: innerWidth - 60, y: 40 }
    return { x: r.left + (HEAD.x / 64) * r.width, y: r.top + ((HEAD.y - 4) / 32) * r.height }
  }

  const flip = () => {
    if (busy.current || switching) return
    const next: Theme = dark ? 'light' : 'dark'
    if (reduced) return setTheme(next)
    busy.current = true
    setTimeout(() => (busy.current = false), 1200)

    if (dark) {
      // strike: wind back, scrape across the striker, return
      setStrikes((n) => n + 1)
      slide.current?.animate(
        [
          { transform: 'translateX(0)' },
          { transform: 'translateX(4px)', offset: 0.18 },
          { transform: 'translateX(-19px)', offset: 0.5 },
          { transform: 'translateX(-2px)', offset: 0.78 },
          { transform: 'translateX(0)' },
        ],
        { duration: 620, easing: 'ease-in-out' },
      )
      setLit(true)
      setTimeout(() => {
        const p = flameAt()
        switchTheme(next, setTheme, p.x, p.y, true)
      }, IGNITE_MS)
    } else {
      // blow out
      setPuffs((n) => n + 1)
      setLit(false)
      const p = flameAt()
      switchTheme(next, setTheme, p.x, p.y, true)
    }
  }

  const tr = (s: string) => (reduced ? 'none' : s)

  return (
    <button
      ref={btn}
      type="button"
      role="switch"
      aria-checked={dark}
      aria-label="Dark theme"
      title={dark ? 'Strike a match: light theme' : 'Blow it out: dark theme'}
      onClick={flip}
      className={`group relative inline-flex h-8 w-16 shrink-0 cursor-pointer rounded-full transition-transform duration-200 active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cream ${className}`}
    >
      <svg viewBox="0 0 64 32" width="64" height="32" aria-hidden="true" className="absolute inset-0 size-full overflow-visible">
        <defs>
          <pattern id={hatch} width="3" height="3" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
            <line x1="0" y1="0" x2="0" y2="3" stroke="#5a5a58" strokeWidth="1.3" />
          </pattern>
          <radialGradient id={`${hatch}-glow`}>
            <stop offset="0" stopColor="#fff" stopOpacity="0.45" />
            <stop offset="0.45" stopColor="#fff" stopOpacity="0.12" />
            <stop offset="1" stopColor="#fff" stopOpacity="0" />
          </radialGradient>
        </defs>

        {/* the matchbox */}
        <rect x="0.5" y="0.5" width="63" height="31" rx="15.5" fill="#121212" stroke="rgba(255,255,255,0.14)" />
        {/* striker strip */}
        <rect x="6" y="9" width="16" height="14" rx="4" fill="#1c1c1b" />
        <rect x="6" y="9" width="16" height="14" rx="4" fill={`url(#${hatch})`} opacity="0.9" />

        {/* firelight on the box */}
        <g style={{ opacity: lit ? 1 : 0, transition: tr(`opacity .5s ${EASE} ${lit ? IGNITE_MS : 0}ms`) }}>
          <circle cx={HEAD.x} cy={HEAD.y - 5} r="17" fill={`url(#${hatch}-glow)`} className={reduced ? '' : 'match-glow'} />
        </g>

        {/* the match: tilts up once lit */}
        <g
          style={{
            transformBox: 'view-box',
            transformOrigin: PIVOT,
            transform: `rotate(${lit ? TILT : 0}deg)`,
            transition: tr(`transform .45s ${EASE} ${lit ? IGNITE_MS : 120}ms`),
          }}
        >
          <g ref={slide}>
            {/* hover: an unlit match leans toward the striker */}
            <g className={`transition-transform duration-300 ${lit ? '' : 'group-hover:-translate-x-[3px]'}`}>
              <rect x={HEAD.x} y={HEAD.y - 1.4} width="25" height="2.8" rx="1.2" fill="#d9d6cf" />
              <ellipse
                cx={HEAD.x}
                cy={HEAD.y}
                rx="4"
                ry="3.3"
                style={{ fill: lit ? '#2b2b2a' : '#b8b8b6', transition: tr(`fill .3s ease ${lit ? IGNITE_MS : 900}ms`) }}
              />

              {/* flame: stays upright against the tilt; hover feeds it */}
              <g
                style={{
                  transformBox: 'view-box',
                  transformOrigin: `${HEAD.x}px ${HEAD.y - 1}px`,
                  transform: `rotate(${-TILT}deg) scale(${lit ? 1 : 0})`,
                  opacity: lit ? 1 : 0,
                  transition: tr(
                    lit
                      ? `transform .4s cubic-bezier(.34,1.56,.64,1) ${IGNITE_MS}ms, opacity .15s linear ${IGNITE_MS}ms`
                      : 'transform .2s ease-in, opacity .2s ease-in',
                  ),
                }}
              >
                <g
                  className="transition-[scale] duration-300 group-hover:scale-[1.18]"
                  style={{ transformBox: 'view-box', transformOrigin: `${HEAD.x}px ${HEAD.y - 1}px` }}
                >
                  <g
                    className={reduced ? '' : 'match-flicker'}
                    style={{ transformBox: 'view-box', transformOrigin: `${HEAD.x}px ${HEAD.y - 1}px`, filter: 'drop-shadow(0 0 3px rgba(255,255,255,0.75))' }}
                  >
                    <path d="M31 1.5C34.6 6 36.1 9.6 35.1 12.6A4.2 4.2 0 0 1 26.9 12.6C25.9 9.6 27.4 6 31 1.5Z" fill="#cfcfcd" />
                    <path d="M31 6.8C32.9 9.4 33.5 11.2 33.1 12.9A2.1 2.1 0 0 1 28.9 12.9C28.5 11.2 29.1 9.4 31 6.8Z" fill="#fff" />
                  </g>
                </g>
              </g>
            </g>
          </g>
        </g>

        {/* sparks off the striker */}
        {!reduced &&
          strikes > 0 &&
          SPARKS.map(([a, d], i) => (
            <motion.circle
              key={`${strikes}-${i}`}
              fill="#fff"
              initial={{ cx: 14, cy: 16, r: 1, opacity: 0 }}
              animate={{ cx: 14 + Math.cos(a) * d, cy: 16 + Math.sin(a) * d, r: 0.3, opacity: [1, 0] }}
              transition={{ duration: 0.45, delay: 0.24 + i * 0.012, ease: 'easeOut' }}
            />
          ))}

        {/* smoke after blowing out */}
        {!reduced && puffs > 0 && (
          <motion.path
            key={puffs}
            d="M31.5 10.5c-3-2.6 3-4.6 0-7.6s3-4.8 0-8.4"
            fill="none"
            stroke="#a3a3a1"
            strokeWidth="1.3"
            strokeLinecap="round"
            initial={{ pathLength: 0, opacity: 0.85, y: 0 }}
            animate={{ pathLength: 1, opacity: 0, y: -5 }}
            transition={{ duration: 1.2, ease: 'easeOut' }}
          />
        )}
      </svg>
    </button>
  )
}
