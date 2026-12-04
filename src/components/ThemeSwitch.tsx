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
const THROW_MS = 700 // the burnt match is flung away; a fresh one slides in after
const EASE = 'cubic-bezier(0.22, 1, 0.36, 1)'
const FLAME_ORIGIN = `${HEAD.x}px ${HEAD.y - 1}px`

// sparks thrown off the striker, as [angle, distance]
const SPARKS: [number, number][] = [
  [-2.6, 10], [-2.1, 13], [-1.7, 9], [-1.2, 12], [-0.6, 8], [2.5, 7], [-2.9, 8], [-1.45, 15], [-2.35, 6],
]

type Puff = { x: number; y: number; r: number; dx: number; dy: number; d: number; dur: number }
type Burst = { id: number; kind: 'strike' | 'snuff' }

// smoke from the striker as the head catches
const STRIKE_PUFFS: Puff[] = [-4, 0, 3, -1].map((dx, i) => ({ x: 13 + i * 2, y: 15, r: 1.3, dx, dy: -10 - i * 2, d: 0.26 + i * 0.03, dur: 0.9 }))
// a big plume where the flame dies, then a trail behind the flung match
const SNUFF_PUFFS: Puff[] = [
  ...[-6, 4, -3, 7, -8, 2, 5, -2].map((dx, i) => ({
    x: HEAD.x + ((i % 3) - 1) * 1.5,
    y: 11,
    r: 1.6 + (i % 3) * 0.5,
    dx,
    dy: -(14 + i * 3),
    d: i * 0.05,
    dur: 1.4 + i * 0.1,
  })),
  ...[
    [40, 6, 0.12],
    [50, -3, 0.2],
    [60, -8, 0.3],
    [70, -6, 0.4],
    [78, 0, 0.5],
    [84, 6, 0.6],
  ].map(([x, y, d], i) => ({ x, y, r: 1.4, dx: (i % 2 ? 3 : -3), dy: -9, d, dur: 1.1 })),
]
const WISPS = [
  { d: 'M31.5 10.5c-3-2.6 3-4.6 0-7.6s3-4.8 0-8.4', delay: 0.05, dx: 0 },
  { d: 'M30 10c2.6-2.4-2.8-4.4 0-7.4s-2.6-5 .4-8.8', delay: 0.18, dx: -3 },
  { d: 'M32.5 10.5c-2.2-3 2.4-4.4-.2-7.8s2.8-4.4-.6-8.6', delay: 0.3, dx: 3 },
]
const EMBERS = [
  { x: -1.2, delay: 0 },
  { x: 1.4, delay: 0.45 },
  { x: 0, delay: 0.9 },
]

/**
 * Light / dark as a match in a black matchbox.
 * Dark theme: an unlit match lies in the box. Click: it winds back, scrapes the striker
 * (sparks and a wisp of smoke), flashes alight, tilts up with a white flame throwing embers,
 * and light spreads over the page from the flame. Click again: the flame dies in a plume of
 * smoke, the burnt match is flung out of the box trailing smoke, and a fresh one slides in
 * as the dark spreads. Hover nudges the match toward the striker, or feeds the flame.
 * A real switch for assistive tech; with reduced motion it just swaps state.
 */
export function ThemeSwitch({ className = '' }: { className?: string }) {
  const { reduced } = useMotionPref()
  const { theme, setTheme } = useTheme()
  const dark = theme === 'dark'
  const [lit, setLit] = useState(!dark) // light theme = match burning
  const [strikes, setStrikes] = useState(0)
  const [bursts, setBursts] = useState<Burst[]>([])
  const btn = useRef<HTMLButtonElement>(null)
  const slide = useRef<SVGGElement>(null)
  const flung = useRef<SVGGElement>(null)
  const busy = useRef(false)
  const uid = useId().replace(/[^a-zA-Z0-9-]/g, '')
  const hatch = `hatch-${uid}`

  // follow theme changes made elsewhere
  useEffect(() => setLit(!dark), [dark])

  const smoke = (kind: Burst['kind']) => {
    const id = performance.now()
    setBursts((b) => [...b, { id, kind }])
    setTimeout(() => setBursts((b) => b.filter((x) => x.id !== id)), 2400)
  }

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
    setTimeout(() => (busy.current = false), 1300)

    if (dark) {
      // strike: wind back, scrape across the striker, return
      setStrikes((n) => n + 1)
      smoke('strike')
      slide.current?.animate(
        [
          { transform: 'translateX(0)' },
          { transform: 'translateX(5px)', offset: 0.18 },
          { transform: 'translateX(-20px)', offset: 0.5 },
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
      // snuff it and fling the burnt match away; a fresh one slides in
      const p = flameAt()
      smoke('snuff')
      setLit(false)
      const el = flung.current
      if (el) {
        el.getAnimations().forEach((a) => a.cancel())
        el.animate(
          [
            { transform: 'translate(0, 0) rotate(0deg)', opacity: 1 },
            { transform: 'translate(-3px, 2px) rotate(-14deg)', opacity: 1, offset: 0.15 },
            { transform: 'translate(18px, -22px) rotate(210deg)', opacity: 1, offset: 0.55 },
            { transform: 'translate(34px, -14px) rotate(390deg)', opacity: 0.6, offset: 0.8 },
            { transform: 'translate(46px, 2px) rotate(480deg)', opacity: 0 },
          ],
          { duration: THROW_MS, easing: 'cubic-bezier(.3,.7,.4,1)', fill: 'forwards' },
        )
        setTimeout(() => {
          el.getAnimations().forEach((a) => a.cancel())
          el.animate(
            [
              { transform: 'translateX(30px)', opacity: 0 },
              { transform: 'translateX(-2px)', opacity: 1, offset: 0.7 },
              { transform: 'translateX(0)', opacity: 1 },
            ],
            { duration: 460, easing: 'cubic-bezier(.34,1.4,.64,1)' },
          )
        }, THROW_MS)
      }
      switchTheme(next, setTheme, p.x, p.y, true)
    }
  }

  const tr = (s: string) => (reduced ? 'none' : s)
  // once out, tilt and head colour reset in one step while the match is off-screen
  const resetLater = `0s linear ${THROW_MS - 20}ms`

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
      <svg viewBox="0 0 64 32" width="64" height="32" aria-hidden="true" className="pointer-events-none absolute inset-0 size-full overflow-visible">
        <defs>
          <pattern id={hatch} width="3" height="3" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
            <line x1="0" y1="0" x2="0" y2="3" stroke="#5a5a58" strokeWidth="1.3" />
          </pattern>
          <radialGradient id={`${hatch}-glow`}>
            <stop offset="0" stopColor="#fff" stopOpacity="0.55" />
            <stop offset="0.4" stopColor="#fff" stopOpacity="0.16" />
            <stop offset="1" stopColor="#fff" stopOpacity="0" />
          </radialGradient>
          <linearGradient id={`${hatch}-flame`} x1="0" y1="1" x2="0" y2="0">
            <stop offset="0" stopColor="#fff" stopOpacity="0.55" />
            <stop offset="0.35" stopColor="#fff" />
            <stop offset="1" stopColor="#fff" stopOpacity="0.85" />
          </linearGradient>
          <filter id={`${hatch}-blur`} x="-60" y="-60" width="200" height="140" filterUnits="userSpaceOnUse">
            <feGaussianBlur stdDeviation="1.3" />
          </filter>
        </defs>

        {/* the matchbox */}
        <rect x="0.5" y="0.5" width="63" height="31" rx="15.5" fill="#121212" stroke="rgba(255,255,255,0.14)" />
        {/* striker strip */}
        <rect x="6" y="9" width="16" height="14" rx="4" fill="#1c1c1b" />
        <rect x="6" y="9" width="16" height="14" rx="4" fill={`url(#${hatch})`} opacity="0.9" />

        {/* firelight on the box */}
        <g style={{ opacity: lit ? 1 : 0, transition: tr(`opacity .5s ${EASE} ${lit ? IGNITE_MS : 0}ms`) }}>
          <circle cx={HEAD.x} cy={HEAD.y - 6} r="20" fill={`url(#${hatch}-glow)`} className={reduced ? '' : 'match-glow'} />
        </g>

        {/* the match: flung away when burnt out */}
        <g ref={flung} style={{ transformBox: 'view-box', transformOrigin: '43px 15px' }}>
          {/* tilts up once lit */}
          <g
            style={{
              transformBox: 'view-box',
              transformOrigin: PIVOT,
              transform: `rotate(${lit ? TILT : 0}deg)`,
              transition: tr(lit ? `transform .45s ${EASE} ${IGNITE_MS}ms` : `transform ${resetLater}`),
            }}
          >
            <g ref={slide}>
              {/* hover: an unlit match leans toward the striker */}
              <g className={`transition-transform duration-300 ${lit ? '' : 'group-hover:-translate-x-[3px]'}`}>
                <rect x={HEAD.x} y={HEAD.y - 1.4} width="25" height="2.8" rx="1.2" fill="#d9d6cf" />
                {/* scorch creeping along the stick while it burns */}
                <rect
                  x={HEAD.x}
                  y={HEAD.y - 1.4}
                  height="2.8"
                  rx="1.2"
                  fill="#3a3a39"
                  style={{
                    width: lit ? 7 : 0,
                    transition: tr(lit ? `width 6s linear ${IGNITE_MS}ms` : `width ${resetLater}`),
                  }}
                />
                <ellipse
                  cx={HEAD.x}
                  cy={HEAD.y}
                  rx="4"
                  ry="3.3"
                  style={{ fill: lit ? '#2b2b2a' : '#b8b8b6', transition: tr(lit ? `fill .3s ease ${IGNITE_MS}ms` : `fill ${resetLater}`) }}
                />

                {/* flame: stays upright against the tilt; hover feeds it */}
                <g
                  style={{
                    transformBox: 'view-box',
                    transformOrigin: FLAME_ORIGIN,
                    transform: `rotate(${-TILT}deg) scale(${lit ? 1 : 0})`,
                    opacity: lit ? 1 : 0,
                    transition: tr(
                      lit
                        ? `transform .45s cubic-bezier(.34,1.7,.64,1) ${IGNITE_MS}ms, opacity .12s linear ${IGNITE_MS}ms`
                        : 'transform .16s ease-in, opacity .16s ease-in',
                    ),
                  }}
                >
                  <g className="transition-[scale] duration-300 group-hover:scale-[1.22]" style={{ transformBox: 'view-box', transformOrigin: FLAME_ORIGIN }}>
                    {/* embers drifting up off the tip */}
                    {!reduced &&
                      EMBERS.map((e, i) => (
                        <circle
                          key={i}
                          cx={HEAD.x + e.x}
                          cy={HEAD.y - 14}
                          r="0.6"
                          fill="#fff"
                          className="match-ember"
                          style={{ animationDelay: `${e.delay}s`, ['--ex' as string]: `${e.x * 2}px` }}
                        />
                      ))}
                    <g className={reduced ? '' : 'match-flicker'} style={{ transformBox: 'view-box', transformOrigin: FLAME_ORIGIN }}>
                      {/* halo */}
                      <ellipse cx={HEAD.x} cy={HEAD.y - 7} rx="7" ry="9.5" fill="#fff" opacity="0.18" filter={`url(#${hatch}-blur)`} />
                      {/* outer flame */}
                      <path
                        d="M31 -1C35.4 4.6 37.2 9 36 12.8A5 5 0 0 1 26 12.8C24.8 9 26.6 4.6 31 -1Z"
                        fill={`url(#${hatch}-flame)`}
                        style={{ filter: 'drop-shadow(0 0 3px rgba(255,255,255,0.95)) drop-shadow(0 0 7px rgba(255,255,255,0.5))' }}
                      />
                    </g>
                    {/* white-hot core flickers on its own beat */}
                    <g className={reduced ? '' : 'match-flicker-fast'} style={{ transformBox: 'view-box', transformOrigin: FLAME_ORIGIN }}>
                      <path d="M31 5C33.2 8 34 10.4 33.4 12.9A2.4 2.4 0 0 1 28.6 12.9C28 10.4 28.8 8 31 5Z" fill="#fff" />
                      {/* the dim gap at the base of a real flame */}
                      <ellipse cx={HEAD.x} cy={HEAD.y - 2.6} rx="1.9" ry="1.2" fill="#8e8e8c" opacity="0.55" />
                    </g>
                  </g>
                </g>
              </g>
            </g>
          </g>
        </g>

        {/* flash as it catches */}
        {!reduced && strikes > 0 && (
          <motion.circle
            key={`flash-${strikes}`}
            cx={HEAD.x}
            cy={HEAD.y - 4}
            fill="#fff"
            initial={{ r: 1, opacity: 0 }}
            animate={{ r: 16, opacity: [0, 0.85, 0] }}
            transition={{ duration: 0.4, delay: IGNITE_MS / 1000, ease: 'easeOut' }}
          />
        )}

        {/* sparks off the striker */}
        {!reduced &&
          strikes > 0 &&
          SPARKS.map(([a, d], i) => (
            <motion.circle
              key={`${strikes}-${i}`}
              fill="#fff"
              initial={{ cx: 14, cy: 16, r: 1.1, opacity: 0 }}
              animate={{ cx: 14 + Math.cos(a) * d, cy: 16 + Math.sin(a) * d + 3, r: 0.25, opacity: [1, 1, 0] }}
              transition={{ duration: 0.5, delay: 0.22 + i * 0.015, ease: 'easeOut' }}
            />
          ))}

        {/* smoke */}
        {!reduced &&
          bursts.map((b) => (
            <g key={b.id}>
              <g filter={`url(#${hatch}-blur)`}>
                {(b.kind === 'strike' ? STRIKE_PUFFS : SNUFF_PUFFS).map((p, i) => (
                  <motion.circle
                    key={i}
                    cx={p.x}
                    cy={p.y}
                    fill="#a9a9a7"
                    initial={{ r: p.r, x: 0, y: 0, opacity: 0 }}
                    animate={{ r: p.r * 3.4, x: p.dx, y: p.dy, opacity: [0, 0.6, 0] }}
                    transition={{ duration: p.dur, delay: p.d, ease: 'easeOut', opacity: { duration: p.dur, delay: p.d, times: [0, 0.18, 1] } }}
                  />
                ))}
              </g>
              {b.kind === 'snuff' &&
                WISPS.map((w, i) => (
                  <motion.path
                    key={i}
                    d={w.d}
                    fill="none"
                    stroke="#b0b0ae"
                    strokeWidth="1.2"
                    strokeLinecap="round"
                    initial={{ pathLength: 0, opacity: 0.85, x: 0, y: 0 }}
                    animate={{ pathLength: 1, opacity: 0, x: w.dx, y: -9 }}
                    transition={{ duration: 1.5, delay: w.delay, ease: 'easeOut' }}
                  />
                ))}
            </g>
          ))}
      </svg>
    </button>
  )
}
