import { useEffect, useId, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { motion } from 'motion/react'
import { useTheme, type Theme } from '../lib/theme'
import { useMotionPref } from '../lib/motion'

let switching = false // a reveal is still running: ignore further clicks until it ends

const BURN_MS = 1500
const BURN_POINTS = 160
const BURN_FRAMES = 60

/** The fire front at progress p (0–1): a ragged ring of flame tongues, licking higher on the upper side. */
function burnFront(cx: number, cy: number, R: number, p: number, grow = 0): [number, number][] {
  const s = p * (BURN_MS / 1000)
  // gentle start, steady spread, soft finish
  const e = p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2
  const base = (R + 110) * (0.35 * (1 - Math.pow(1 - p, 2)) + 0.65 * e)
  const A = Math.min(120, 0.26 * base + 6)
  const pts: [number, number][] = []
  // pointed tongues: peaks of sin^4 at a few frequencies, each flickering at its own speed
  const tongue = (a: number, k: number, v: number, ph: number) => Math.pow(0.5 + 0.5 * Math.sin(k * a + v * s + ph), 3)
  for (let i = 0; i < BURN_POINTS; i++) {
    const a = (i / BURN_POINTS) * Math.PI * 2
    const flick = 0.8 + 0.2 * Math.sin(5 * a - 7 * s)
    const n = (0.55 * tongue(a, 14, 4, 0) + 0.35 * tongue(a, 25, -6, 1.7) + 0.25 * tongue(a, 39, 8, 4.1)) * flick - 0.25 + 0.12 * Math.sin(4 * a + 2 * s)
    const up = Math.max(0, -Math.sin(a)) * 0.5 * tongue(a, 11, 5, 2.4)
    const r = Math.max(0, base + A * (n + up) + grow)
    pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r])
  }
  return pts
}

/** The flame drawn along the burn front, plus embers, live on top of the reveal. */
function burnLayer(cx: number, cy: number, R: number) {
  const c = document.createElement('canvas')
  const dpr = Math.min(1.25, devicePixelRatio || 1) // soft glow needs no retina pixels; keeps frames cheap
  c.width = innerWidth * dpr
  c.height = innerHeight * dpr
  c.setAttribute('aria-hidden', 'true')
  Object.assign(c.style, { position: 'fixed', inset: '0', width: '100vw', height: '100vh', pointerEvents: 'none', zIndex: '9999', viewTransitionName: 'burn' })
  const g = c.getContext('2d')!
  g.scale(dpr, dpr)
  const embers: { x: number; y: number; vx: number; vy: number; life: number; r: number }[] = []
  const trace = (pts: [number, number][]) => {
    // smooth curve through the midpoints, so the edge reads as fire, not a polyline
    g.beginPath()
    const n = pts.length
    g.moveTo((pts[n - 1][0] + pts[0][0]) / 2, (pts[n - 1][1] + pts[0][1]) / 2)
    for (let i = 0; i < n; i++) {
      const [x, y] = pts[i]
      const [nx, ny] = pts[(i + 1) % n]
      g.quadraticCurveTo(x, y, (x + nx) / 2, (y + ny) / 2)
    }
    g.closePath()
  }
  let last = 0
  const draw = (p: number) => {
    const dt = Math.min(0.05, (p - last) * (BURN_MS / 1000))
    last = p
    g.clearRect(0, 0, innerWidth, innerHeight)
    const fade = p < 0.8 ? 1 : Math.pow((1 - p) / 0.2, 1.5)
    g.globalAlpha = fade
    // scorch: the paper browns just ahead of the flames
    trace(burnFront(cx, cy, R, p, 18))
    g.lineJoin = 'round'
    g.strokeStyle = 'rgba(70,30,5,0.12)'
    g.lineWidth = 60
    g.stroke()
    g.strokeStyle = 'rgba(70,30,5,0.2)'
    g.lineWidth = 30
    g.stroke()
    // the flame front: wide orange glow, hot yellow body, white-hot edge
    const front = burnFront(cx, cy, R, p)
    trace(front)
    g.shadowBlur = 0
    g.strokeStyle = 'rgba(255,90,0,0.18)'
    g.lineWidth = 56
    g.stroke()
    g.strokeStyle = 'rgba(255,100,10,0.3)'
    g.lineWidth = 34
    g.stroke()
    g.shadowColor = '#ff7a00'
    g.shadowBlur = 24
    g.strokeStyle = 'rgba(255,120,15,0.6)'
    g.lineWidth = 16
    g.stroke()
    g.shadowBlur = 0
    g.strokeStyle = 'rgba(255,195,70,0.95)'
    g.lineWidth = 7
    g.stroke()
    g.strokeStyle = '#fff6dc'
    g.lineWidth = 2.5
    g.stroke()
    // embers thrown up off the front
    if (p < 0.8) {
      for (let k = 0; k < 4; k++) {
        const [x, y] = front[(Math.random() * front.length) | 0]
        embers.push({ x, y, vx: (Math.random() - 0.5) * 60, vy: -60 - Math.random() * 140, life: 0.5 + Math.random() * 0.5, r: 0.8 + Math.random() * 1.8 })
      }
    }
    g.shadowColor = '#ffa020'
    g.shadowBlur = 0 // per-ember blur is costly; the small bright dots read fine
    for (let k = embers.length - 1; k >= 0; k--) {
      const m = embers[k]
      m.life -= dt
      if (m.life <= 0) {
        embers.splice(k, 1)
        continue
      }
      m.x += m.vx * dt
      m.y += m.vy * dt
      m.vx += (Math.random() - 0.5) * 120 * dt
      g.globalAlpha = fade * Math.min(1, m.life * 2)
      g.fillStyle = m.life > 0.4 ? '#fff1c4' : '#ff8a1e'
      g.beginPath()
      g.arc(m.x, m.y, m.r, 0, Math.PI * 2)
      g.fill()
    }
    g.globalAlpha = 1
  }
  return { el: c, draw }
}

/** Switch theme; where supported, the new theme burns outward from (x, y) behind a ragged flame front. */
function switchTheme(next: Theme, set: (t: Theme) => void, x: number, y: number, animate: boolean) {
  if (switching) return
  const doc = document as Document & { startViewTransition?: (cb: () => void) => { ready: Promise<void>; finished: Promise<void> } }
  // hidden tabs hold view transitions until shown, so switch instantly there
  if (!animate || !doc.startViewTransition || document.visibilityState !== 'visible') return set(next)
  switching = true
  const R = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y))
  const fire = burnLayer(x, y, R)
  const t = doc.startViewTransition(() => {
    set(next)
    document.body.appendChild(fire.el) // live in the new view, so the flames animate above the reveal
  })
  t.ready
    .then(() => {
      const frames = Array.from({ length: BURN_FRAMES + 1 }, (_, i) => ({
        clipPath: `polygon(${burnFront(x, y, R, i / BURN_FRAMES).map(([px, py]) => `${px.toFixed(1)}px ${py.toFixed(1)}px`).join(',')})`,
      }))
      const anim = document.documentElement.animate(frames, { duration: BURN_MS, easing: 'linear', pseudoElement: '::view-transition-new(root)' })
      const tick = () => {
        fire.draw(Math.min(1, Number(anim.currentTime ?? 0) / BURN_MS))
        if (anim.playState !== 'finished') requestAnimationFrame(tick)
      }
      requestAnimationFrame(tick)
    })
    .catch(() => {})
  t.finished.finally(() => {
    fire.el.remove()
    switching = false
  })
}

// Geometry, in the 64 × 32 viewBox (drawn 1:1 in px).
const HEAD = { x: 31, y: 16 } // match head at rest
const PIVOT = '56px 16px' // the end you hold: the match tilts up around it once lit
const TILT = 8 // degrees
const IGNITE_MS = 340 // the head leaves the striker and catches here
const DRAWER_MS = 250 // after a throw, the drawer slides out with a fresh match
const EASE = 'cubic-bezier(0.22, 1, 0.36, 1)'
const FLAME_ORIGIN = `${HEAD.x}px ${HEAD.y - 1}px`
const STICK = '#d9d6cf'
const CHAR = '#2b2b2a'
const SMOKE = '#a3a3a1'

// sparks thrown off the striker, as [angle, distance]
const SPARKS: [number, number][] = [
  [-2.6, 10], [-2.1, 13], [-1.7, 9], [-1.2, 12], [-0.6, 8], [2.5, 7], [-2.9, 8], [-1.45, 15], [-2.35, 6],
]

type Puff = { x: number; y: number; r: number; dx: number; dy: number; d: number; dur: number }
type Burst = { id: number; kind: 'strike' | 'snuff' }
type Flung = { id: number; x: number; y: number; s: number }

// smoke from the striker as the head catches
const STRIKE_PUFFS: Puff[] = [-4, 0, 3, -1].map((dx, i) => ({ x: 13 + i * 2, y: 15, r: 1.3, dx, dy: -10 - i * 2, d: 0.26 + i * 0.03, dur: 0.9 }))
// a big plume where the flame dies
const SNUFF_PUFFS: Puff[] = [-6, 4, -3, 7, -8, 2, 5, -2].map((dx, i) => ({
  x: HEAD.x + ((i % 3) - 1) * 1.5,
  y: 11,
  r: 1.6 + (i % 3) * 0.5,
  dx,
  dy: -(14 + i * 3),
  d: i * 0.05,
  dur: 1.4 + i * 0.1,
}))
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
 * The burnt match, flung out of the box onto the page: it arcs up, drops, bounces where it
 * lands, smoulders with a few curls of smoke, then fades. Fixed to the viewport, ignores the pointer.
 */
function FlungMatch({ x, y, s, onDone }: Omit<Flung, 'id'> & { onDone: () => void }) {
  const done = useRef(onDone)
  done.current = onDone
  useEffect(() => {
    const t = setTimeout(() => done.current(), 5700)
    return () => clearTimeout(t)
  }, [])
  // tossed up and away, then dropped all the way to the bottom edge of the screen
  const fall = Math.max(60, window.innerHeight - y - 10 * s)
  const drift = -Math.min(240, Math.max(0, x - 40))
  const times = [0, 0.08, 0.3, 0.82, 0.9, 1]
  const flight = { duration: 1.5, times, ease: 'easeOut' as const }
  const LAND = 1.5 * 0.82 // s, when it first hits the bottom
  return createPortal(
    <motion.div
      aria-hidden="true"
      className="pointer-events-none fixed z-[60]"
      style={{ left: x, top: y, width: 0, height: 0 }}
      initial={{ opacity: 1 }}
      animate={{ opacity: [1, 1, 0] }}
      transition={{ duration: 5.5, times: [0, 0.86, 1] }}
    >
      <motion.div
        className="absolute"
        initial={{ x: 0, y: 0 }}
        animate={{ x: [0, 6, drift * 0.3, drift * 0.85, drift * 0.94, drift], y: [0, 3, -50 * s, fall, fall - 16 * s, fall] }}
        transition={{
          x: flight,
          // gravity: slow at the top of the arc, fast into the floor, a small bounce
          y: { duration: 1.5, times, ease: ['easeOut', 'easeOut', 'easeIn', 'easeOut', 'easeIn'] },
        }}
      >
        <motion.svg
          width={34 * s}
          height={10 * s}
          viewBox="-17 -5 34 10"
          className="absolute overflow-visible"
          style={{ left: -17 * s, top: -5 * s }}
          initial={{ rotate: TILT }}
          animate={{ rotate: [TILT, -8, 240, 880, 905, 900] }}
          transition={flight}
        >
          <rect x="-12.5" y="-1.4" width="25" height="2.8" rx="1.2" fill={STICK} />
          <rect x="-12.5" y="-1.4" width="7" height="2.8" rx="1.2" fill="#3a3a39" />
          <ellipse cx="-12.5" cy="0" rx="4" ry="3.3" fill={CHAR} />
          {/* still smouldering */}
          <motion.circle
            cx="-12.5"
            cy="0"
            r="1.6"
            fill="#fff"
            initial={{ opacity: 0.9 }}
            animate={{ opacity: [0.9, 0.35, 0.8, 0.3, 0.6, 0] }}
            transition={{ duration: 3, ease: 'easeInOut' }}
            style={{ filter: 'drop-shadow(0 0 2px #fff)' }}
          />
        </motion.svg>

        {/* where it lands: a puff kicked up, then smoke curling off the head (now on the right) */}
        <svg width={60 * s} height={70 * s} viewBox="-30 -64 60 70" className="absolute overflow-visible" style={{ left: -30 * s, top: -64 * s }}>
          {[-9, -4, 4, 9].map((dx, i) => (
            <motion.circle
              key={i}
              cx="0"
              cy="2"
              fill={SMOKE}
              style={{ filter: 'blur(1.2px)' }}
              initial={{ r: 1.5, x: 0, y: 0, opacity: 0 }}
              animate={{ r: 4, x: dx * 1.6, y: -4, opacity: [0, 0.5, 0] }}
              transition={{ duration: 0.8, delay: LAND, ease: 'easeOut' }}
            />
          ))}
          {[0, 0.7, 1.4, 2.1].map((d, i) => (
            <motion.path
              key={i}
              d={i % 2 ? 'M12.5 -1c2.6-2.4-2.8-4.4 0-7.4s-2.6-5 .4-8.8' : 'M12.5 -1c-3-2.6 3-4.6 0-7.6s3-4.8 0-8.4'}
              fill="none"
              stroke={SMOKE}
              strokeWidth="1.3"
              strokeLinecap="round"
              initial={{ pathLength: 0, opacity: 0, x: 0, y: 0 }}
              animate={{ pathLength: 1, opacity: [0, 0.8, 0], x: i % 2 ? -4 : 4, y: -22 }}
              transition={{ duration: 1.7, delay: LAND + 0.15 + d, ease: 'easeOut' }}
            />
          ))}
        </svg>
      </motion.div>
    </motion.div>,
    document.body,
  )
}

/**
 * Light / dark as a match in a black matchbox.
 * Dark theme: an unlit match lies in the box. Click: it winds back and scrapes the striker,
 * the box jolts and the strip flares, sparks fly, it flashes alight and tilts up with a white
 * flame throwing embers, and light spreads over the page from the flame. The flame leans away
 * from the cursor and gutters when you move fast. Click again: it dies in a plume of smoke,
 * the burnt match is flung out onto the page where it lands and smoulders, the drawer slides
 * open, a fresh match pops up, and the drawer closes as the dark spreads.
 * A real switch for assistive tech; with reduced motion it just swaps state.
 */
export function ThemeSwitch({ className = '' }: { className?: string }) {
  const { reduced } = useMotionPref()
  const { theme, setTheme } = useTheme()
  const dark = theme === 'dark'
  const [lit, setLit] = useState(!dark) // light theme = match burning
  const [strikes, setStrikes] = useState(0)
  const [bursts, setBursts] = useState<Burst[]>([])
  const [flung, setFlung] = useState<Flung[]>([])
  const btn = useRef<HTMLButtonElement>(null)
  const box = useRef<SVGSVGElement>(null)
  const slide = useRef<SVGGElement>(null)
  const match = useRef<SVGGElement>(null)
  const tray = useRef<SVGGElement>(null)
  const wind = useRef<SVGGElement>(null)
  const busy = useRef(false)
  const uid = useId().replace(/[^a-zA-Z0-9-]/g, '')
  const hatch = `hatch-${uid}`

  // follow theme changes made elsewhere
  useEffect(() => setLit(!dark), [dark])

  const flameAt = () => {
    const r = btn.current?.getBoundingClientRect()
    if (!r) return { x: innerWidth - 60, y: 40 }
    return { x: r.left + (HEAD.x / 64) * r.width, y: r.top + ((HEAD.y - 4) / 32) * r.height }
  }

  // cursor wind: the flame leans away from the pointer and gutters when it moves fast
  useEffect(() => {
    const el = wind.current
    if (!lit || reduced || !el) return
    let lean = 0, gut = 0, tLean = 0, tGut = 0, raf = 0
    let last = { x: 0, y: 0, t: 0 }
    const move = (e: PointerEvent) => {
      const f = flameAt()
      const dx = e.clientX - f.x
      const dist = Math.hypot(dx, e.clientY - f.y)
      const near = Math.max(0, 1 - dist / 240)
      tLean = -Math.sign(dx) * 24 * near * Math.min(1, Math.abs(dx) / 30)
      const dt = Math.max(1, e.timeStamp - last.t)
      const speed = last.t ? Math.hypot(e.clientX - last.x, e.clientY - last.y) / dt : 0
      tGut = Math.max(tGut, Math.min(1, speed / 2.5) * near)
      last = { x: e.clientX, y: e.clientY, t: e.timeStamp }
    }
    const leave = () => (tLean = 0)
    const tick = () => {
      lean += (tLean - lean) * 0.12
      gut += (tGut - gut) * 0.25
      tGut *= 0.9
      el.style.transform = `rotate(${lean.toFixed(2)}deg) skewX(${(-lean * 0.3).toFixed(2)}deg) scale(${(1 + gut * 0.2).toFixed(3)}, ${(1 - gut * 0.5).toFixed(3)})`
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    addEventListener('pointermove', move, { passive: true })
    document.addEventListener('pointerleave', leave)
    return () => {
      cancelAnimationFrame(raf)
      removeEventListener('pointermove', move)
      document.removeEventListener('pointerleave', leave)
      el.style.transform = ''
    }
  }, [lit, reduced])

  const smoke = (kind: Burst['kind']) => {
    const id = performance.now()
    setBursts((b) => [...b, { id, kind }])
    setTimeout(() => setBursts((b) => b.filter((x) => x.id !== id)), 2400)
  }

  const flip = () => {
    if (busy.current || switching) return
    const next: Theme = dark ? 'light' : 'dark'
    if (reduced) return setTheme(next)
    busy.current = true
    setTimeout(() => (busy.current = false), 1300)

    if (dark) {
      // strike: wind back, scrape across the striker (the box jolts), return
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
      box.current?.animate(
        [
          { transform: 'none' },
          { transform: 'translate(-1.5px, 0.6px) rotate(-3deg)', offset: 0.3 },
          { transform: 'translate(1.2px, -0.4px) rotate(2deg)', offset: 0.55 },
          { transform: 'translate(-0.5px, 0) rotate(-0.8deg)', offset: 0.8 },
          { transform: 'none' },
        ],
        { duration: 460, delay: 140, easing: 'ease-out' },
      )
      setLit(true)
      setTimeout(() => {
        const p = flameAt()
        switchTheme(next, setTheme, p.x, p.y, true)
      }, IGNITE_MS)
    } else {
      // snuff it, fling the burnt match onto the page, refill from the drawer
      const p = flameAt()
      const r = btn.current?.getBoundingClientRect()
      if (r) {
        const s = r.width / 64
        // centre of the tilted match on screen
        setFlung((f) => [...f, { id: performance.now(), x: r.left + 43.6 * s, y: r.top + 14.3 * s, s }])
      }
      smoke('snuff')
      setLit(false)
      const m = match.current
      if (m) {
        m.getAnimations().forEach((a) => a.cancel())
        m.style.opacity = '0'
        setTimeout(() => {
          m.style.opacity = ''
          m.animate(
            [
              { transform: 'translate(15px, 6px)', opacity: 0 },
              { transform: 'translate(15px, -3px)', opacity: 1, offset: 0.3 },
              { transform: 'translate(15px, 0)', opacity: 1, offset: 0.4 },
              { transform: 'translate(0, 0)', opacity: 1 },
            ],
            { duration: 620, easing: 'cubic-bezier(.45,0,.25,1)' },
          )
        }, DRAWER_MS + 200)
      }
      tray.current?.animate(
        [
          { transform: 'translateX(0)' },
          { transform: 'translateX(18px)', offset: 0.3 },
          { transform: 'translateX(18px)', offset: 0.55 },
          { transform: 'translateX(0)' },
        ],
        { duration: 820, delay: DRAWER_MS, easing: 'cubic-bezier(.45,0,.25,1)' },
      )
      switchTheme(next, setTheme, p.x, p.y, true)
    }
  }

  const tr = (s: string) => (reduced ? 'none' : s)
  // once out, tilt, scorch and head colour reset in one step while the match is hidden
  const resetLater = '0s linear 120ms'

  return (
    <button
      ref={btn}
      type="button"
      role="switch"
      aria-checked={dark}
      aria-label="Dark theme"
      title={dark ? 'Strike a match: light theme' : 'Blow it out: dark theme'}
      onClick={flip}
      className={`group relative inline-flex h-8 w-16 shrink-0 cursor-pointer rounded-full origin-center transition-transform duration-300 ease-out hover:scale-[1.4] active:scale-[1.3] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cream ${className}`}
    >
      <svg ref={box} viewBox="0 0 64 32" width="64" height="32" aria-hidden="true" className="pointer-events-none absolute inset-0 size-full overflow-visible">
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

        {/* the drawer, hidden inside the box until it slides out to hand over a fresh match */}
        <g ref={tray}>
          <rect x="33" y="3.5" width="26" height="25" rx="12.5" fill="#1f1f1e" stroke="rgba(255,255,255,0.18)" />
          <line x1="55.5" y1="12" x2="55.5" y2="20" stroke="rgba(255,255,255,0.28)" strokeWidth="1.2" strokeLinecap="round" />
        </g>

        {/* the matchbox */}
        <rect x="0.5" y="0.5" width="63" height="31" rx="15.5" fill="#121212" stroke="rgba(255,255,255,0.14)" />
        {/* striker strip */}
        <rect x="6" y="9" width="16" height="14" rx="4" fill="#1c1c1b" />
        <rect x="6" y="9" width="16" height="14" rx="4" fill={`url(#${hatch})`} opacity="0.9" />
        {/* the strip flares where the head scrapes */}
        {!reduced && strikes > 0 && (
          <motion.rect
            key={`flare-${strikes}`}
            x="6"
            y="12.5"
            width="16"
            height="7"
            rx="3.5"
            fill="#fff"
            filter={`url(#${hatch}-blur)`}
            initial={{ opacity: 0 }}
            animate={{ opacity: [0, 0.7, 0] }}
            transition={{ duration: 0.5, delay: 0.18, times: [0, 0.3, 1] }}
          />
        )}

        {/* firelight on the box */}
        <g style={{ opacity: lit ? 1 : 0, transition: tr(`opacity .5s ${EASE} ${lit ? IGNITE_MS : 0}ms`) }}>
          <circle cx={HEAD.x} cy={HEAD.y - 6} r="20" fill={`url(#${hatch}-glow)`} className={reduced ? '' : 'match-glow'} />
        </g>

        {/* the match */}
        <g ref={match}>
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
                <rect x={HEAD.x} y={HEAD.y - 1.4} width="25" height="2.8" rx="1.2" fill={STICK} />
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
                  style={{ fill: lit ? CHAR : '#b8b8b6', transition: tr(lit ? `fill .3s ease ${IGNITE_MS}ms` : `fill ${resetLater}`) }}
                />

                {/* flame: stays upright against the tilt */}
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
                  {/* blown about by the cursor */}
                  <g ref={wind} style={{ transformBox: 'view-box', transformOrigin: FLAME_ORIGIN }}>
                    {/* hover feeds it */}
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
                    fill={SMOKE}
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

      {flung.map((f) => (
        <FlungMatch key={f.id} x={f.x} y={f.y} s={f.s} onDone={() => setFlung((all) => all.filter((x) => x.id !== f.id))} />
      ))}
    </button>
  )
}
