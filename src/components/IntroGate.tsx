import { useCallback, useEffect, useRef, useState } from 'react'
import { AnimatePresence, animate, motion, usePresence } from 'motion/react'
import { profile } from '../content/profile'
import { useMotionPref } from '../lib/motion'

const KEY = 'aravinth-intro-seen'
const SOFT = [0.22, 1, 0.36, 1] as const

/** Timeline, in ms from mount. */
const GATHER_AT = 900 // particles start flying to the name (staggered left to right)
const GATHER_MS = 1700 // flight time per particle
const DETAILS_AT = 3300 // role / studies / building fade in
const SOLID_AT = 4900 // the dotted name melts into solid letters
const SOLID_MS = 1100
const REEL_MS = 6400 // then the camera flies through the "M"
const ZOOM_MS = 2000

/** True the first time the home page is opened in this browser session. */
export function shouldShowIntro(pathname: string) {
  if (pathname !== '/') return false
  try {
    return sessionStorage.getItem(KEY) !== '1'
  } catch {
    return false
  }
}

// Facts that settle in under the name. Everything here is verified content.
const facts = [
  { label: 'Role', text: 'AI/ML Engineering Student' },
  { label: 'Studying', text: 'B.Tech CSE (AI & ML), SRM IST Ramapuram' },
  { label: 'Building', text: 'Agri-Yield Pro, SITTO' },
]

/** Where the name sits on screen; shared by the particle canvas and the zoom mask. */
type Layout = {
  w: number
  h: number
  font: string
  size: number
  x: number // left edge of the text
  y: number // baseline
  ox: number // zoom origin: the thickest point of the "M"
  oy: number
  points: { x: number; y: number }[]
  dot: number
}

const clamp01 = (v: number) => Math.min(1, Math.max(0, v))
const easeSine = (p: number) => 0.5 - 0.5 * Math.cos(Math.PI * p)
const easeInOut = (p: number) => (p < 0.5 ? 4 * p * p * p : 1 - (-2 * p + 2) ** 3 / 2)

/** Lays the name out for the current viewport and samples its pixels into particle targets. */
function measure(): Layout {
  const w = window.innerWidth
  const h = window.innerHeight
  const name = profile.name
  const c = document.createElement('canvas')
  const ctx = c.getContext('2d', { willReadFrequently: true })!
  const fontAt = (s: number) => `400 ${s}px 'Bricolage Grotesque', system-ui, sans-serif`
  ctx.font = fontAt(100)
  const at100 = ctx.measureText(name).width
  const size = Math.round(Math.min(220, (w * 0.86 * 100) / at100, h * 0.26))
  const font = fontAt(size)
  ctx.font = font
  const tw = ctx.measureText(name).width
  const x = Math.round((w - tw) / 2)
  const y = Math.round(h * 0.46 + size * 0.32)
  const mStart = x + ctx.measureText(name.slice(0, name.lastIndexOf('M'))).width
  const mEnd = mStart + ctx.measureText('M').width

  c.width = w
  c.height = h
  ctx.font = font
  ctx.fillStyle = '#fff'
  ctx.fillText(name, x, y)
  const data = ctx.getImageData(0, 0, w, h).data
  const filled = (px: number, py: number) => px >= 0 && py >= 0 && px < w && py < h && data[(py * w + px) * 4 + 3] > 128

  // denser for bigger type, but capped so slow phones stay smooth
  let gap = Math.max(3, Math.round(size / 40))
  let points: { x: number; y: number }[] = []
  for (;;) {
    points = []
    for (let py = y - size; py < y + size * 0.3; py += gap)
      for (let px = x; px < x + tw; px += gap) if (filled(px, py)) points.push({ x: px, y: py })
    if (points.length <= 2600) break
    gap++
  }

  // zoom origin: the point inside the "M" farthest from any edge (centre of its thickest stroke)
  let ox = (mStart + mEnd) / 2
  let oy = y - size * 0.35
  let best = -1
  for (let py = Math.round(y - size); py < y; py += 2)
    for (let px = Math.round(mStart); px < mEnd; px += 2) {
      if (!filled(px, py)) continue
      let r = 1
      while (r < 40 && filled(px - r, py) && filled(px + r, py) && filled(px, py - r) && filled(px, py + r)) r++
      if (r > best) {
        best = r
        ox = px
        oy = py
      }
    }

  return { w, h, font, size, x, y, ox, oy, points, dot: Math.max(1.2, gap * 0.55) }
}

/**
 * Intro shown once per session on the home page. Black and white:
 * a drifting field of dots gathers, left to right, into the name; the facts settle in below.
 * On the way out the camera flies through the "M": the letters become windows onto the site
 * (already mounting underneath) and the "M" grows until it fills the screen.
 * Escape or "Skip intro" goes straight to the fly-through; with reduced motion the intro is not shown.
 */
export function IntroGate({ open, onEnter }: { open: boolean; onEnter: () => void }) {
  const { reduced } = useMotionPref()

  const enter = useCallback(() => {
    try {
      sessionStorage.setItem(KEY, '1')
    } catch {
      /* storage unavailable */
    }
    onEnter()
  }, [onEnter])

  useEffect(() => {
    if (open && reduced) enter()
  }, [open, reduced, enter])

  return <AnimatePresence>{open && !reduced && <Overlay onEnter={enter} />}</AnimatePresence>
}

function Overlay({ onEnter }: { onEnter: () => void }) {
  const [isPresent, safeToRemove] = usePresence()
  const [layout, setLayout] = useState<Layout | null>(null)
  const [t, setT] = useState(0)
  const canvas = useRef<HTMLCanvasElement>(null)
  const zoomGroup = useRef<SVGGElement>(null)
  const sheetRef = useRef<SVGRectElement>(null)
  const fillRef = useRef<SVGGElement>(null)
  const solid = useRef(0) // how solid the name is when the exit starts (0 dots .. 1 letters)
  const skip = useRef<HTMLButtonElement>(null)
  const done = useRef(onEnter)
  useEffect(() => {
    done.current = onEnter
  }, [onEnter])
  const leaving = !isPresent

  // lock scroll, Escape to skip
  useEffect(() => {
    skip.current?.focus({ preventScroll: true })
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') done.current()
    }
    window.addEventListener('keydown', onKey)
    return () => {
      document.body.style.overflow = prev
      window.removeEventListener('keydown', onKey)
    }
  }, [])

  // lay out once the display font is ready (with a short timeout so a slow font never blocks entry)
  useEffect(() => {
    let alive = true
    const ready = document.fonts?.load ? document.fonts.load('400 100px "Bricolage Grotesque"') : Promise.resolve()
    Promise.race([ready, new Promise((r) => setTimeout(r, 1200))]).then(() => {
      if (alive) setLayout(measure())
    })
    return () => {
      alive = false
    }
  }, [])

  // particles
  useEffect(() => {
    if (!layout || !canvas.current) return
    const cv = canvas.current
    const dpr = Math.min(2, window.devicePixelRatio || 1)
    cv.width = layout.w * dpr
    cv.height = layout.h * dpr
    const ctx = cv.getContext('2d')!
    ctx.scale(dpr, dpr)
    const color = getComputedStyle(document.documentElement).getPropertyValue('--color-cream').trim() || '#f4f4f3'
    const rand = (a: number, b: number) => a + Math.random() * (b - a)
    const { w, h } = layout
    const make = (tx: number | null, ty: number | null) => ({
      x0: rand(-40, w + 40),
      y0: rand(-40, h + 40),
      vx: rand(-0.018, 0.018),
      vy: rand(-0.014, 0.01),
      tx,
      ty,
      delay: tx === null ? 0 : GATHER_AT + ((tx - layout.x) / (w - 2 * layout.x || 1)) * 900 + rand(0, 350),
      a: rand(0.25, 0.9),
      ph: rand(0, Math.PI * 2),
    })
    const parts = [...layout.points.map((p) => make(p.x, p.y)), ...Array.from({ length: 140 }, () => make(null, null))]

    const start = performance.now()
    let raf = 0
    let finished = false
    const frame = (now: number) => {
      const e = now - start
      ctx.clearRect(0, 0, w, h)
      ctx.fillStyle = color
      const q = easeSine(clamp01((e - SOLID_AT) / SOLID_MS))
      solid.current = q
      for (const p of parts) {
        let x = p.x0 + p.vx * e
        let y = p.y0 + p.vy * e
        let a = p.a * Math.min(1, e / 600) 
        let s = layout.dot * 0.8
        if (p.tx !== null && p.ty !== null && e > p.delay) {
          const k = easeInOut(Math.min(1, (e - p.delay) / GATHER_MS))
          const jitter = k === 1 ? Math.sin(e / 420 + p.ph) * 0.35 : 0
          x = x + (p.tx - x) * k + jitter
          y = y + (p.ty - y) * k
          a = a + (1 - a) * k
          s = layout.dot * (0.8 + 0.2 * k)
        } else if (p.tx === null) {
          a *= 0.45 + 0.35 * Math.sin(e / 700 + p.ph)
        }
        // letter dots dissolve into the solid name; background dots dim a little
        a *= p.tx !== null ? 1 - q : 1 - q * 0.5
        if (a <= 0.01) continue
        ctx.globalAlpha = a
        ctx.fillRect(x - s / 2, y - s / 2, s, s)
      }
      if (q > 0) {
        ctx.globalAlpha = q
        ctx.font = layout.font
        ctx.fillText(profile.name, layout.x, layout.y)
      }
      ctx.globalAlpha = 1
      setT(e)
      if (e >= REEL_MS && !finished) {
        finished = true
        done.current()
      }
      raf = requestAnimationFrame(frame)
    }
    raf = requestAnimationFrame(frame)
    return () => cancelAnimationFrame(raf)
  }, [layout])

  // exit: fly through the "M"
  useEffect(() => {
    if (isPresent) return
    const g = zoomGroup.current
    if (!layout || !g) {
      safeToRemove?.()
      return
    }
    const { ox, oy } = layout
    const sheet = sheetRef.current
    const fill = fillRef.current
    const q0 = solid.current
    const MAX = Math.log(260)
    const ctl = animate(0, 1, {
      duration: ZOOM_MS / 1000,
      // the site mounts underneath on the first exit frames; hold still while it does, so the zoom never stutters
      delay: 0.35,
      ease: 'linear',
      onUpdate: (v) => {
        // 1. solid letters turn into windows onto the site (first 40%)
        const reveal = easeSine(clamp01(v / 0.4))
        // 2. the fly-through: exponential scale reads as a constant forward speed; eased at both ends
        const z = easeInOut(clamp01((v - 0.12) / 0.88))
        const s = Math.exp(MAX * z)
        const tf = `translate(${ox} ${oy}) scale(${s}) translate(${-ox} ${-oy})`
        g.setAttribute('transform', tf)
        fill?.setAttribute('transform', tf)
        fill?.setAttribute('opacity', String(q0 * (1 - reveal)))
        // 3. the sheet itself fades over the last stretch, so the hand-off never pops
        sheet?.setAttribute('opacity', String(1 - easeSine(clamp01((v - 0.68) / 0.32))))
      },
      onComplete: () => safeToRemove?.(),
    })
    return () => ctl.stop()
  }, [isPresent, layout, safeToRemove])

  const progress = Math.min(100, Math.round((t / REEL_MS) * 100))
  const showDetails = t >= DETAILS_AT && !leaving

  return (
    <div role="dialog" aria-modal="true" aria-label={`${profile.name}, intro`} className="fixed inset-0 z-[70] overflow-hidden text-cream">
      {/* solid sheet while the reel plays; replaced by the masked sheet on exit */}
      {!leaving && <div className="absolute inset-0 bg-ink" aria-hidden="true" />}

      {/* zoom mask: the sheet with the name cut out of it */}
      {leaving && layout && (
        <svg className="absolute inset-0 size-full" aria-hidden="true">
          <defs>
            <mask id="intro-m-mask" maskUnits="userSpaceOnUse" x="0" y="0" width={layout.w} height={layout.h}>
              <rect width={layout.w} height={layout.h} fill="#fff" />
              <g ref={zoomGroup}>
                <text x={layout.x} y={layout.y} fontFamily="'Bricolage Grotesque', system-ui, sans-serif" fontSize={layout.size} fill="#000">
                  {profile.name}
                </text>
              </g>
            </mask>
          </defs>
          <rect ref={sheetRef} width={layout.w} height={layout.h} fill="var(--color-ink)" mask="url(#intro-m-mask)" />
          {/* the solid name, matching the canvas, which fades to reveal the windows */}
          <g ref={fillRef} opacity={solid.current}>
            <text x={layout.x} y={layout.y} fontFamily="'Bricolage Grotesque', system-ui, sans-serif" fontSize={layout.size} fill="var(--color-cream)">
              {profile.name}
            </text>
          </g>
        </svg>
      )}

      <canvas
        ref={canvas}
        aria-hidden="true"
        className="absolute inset-0 size-full transition-opacity duration-500"
        style={{ opacity: leaving ? 0 : 1 }}
      />
      <h2 className="sr-only">{profile.name}</h2>

      {/* chrome: top bar, facts, counter. Fades out as the fly-through starts. */}
      <div className="pointer-events-none absolute inset-0 transition-[opacity,transform] duration-500 ease-out" style={{ opacity: leaving ? 0 : 1, transform: leaving ? 'scale(1.04)' : 'none' }}>
        <div className="container-x flex items-center gap-3 pt-6 text-sm text-muted sm:pt-8">
          <span className="size-1.5 animate-pulse rounded-full bg-cream" aria-hidden="true" />
          Portfolio
        </div>

        {layout && (
          <motion.ul
            className="absolute inset-x-0 mx-auto grid max-w-3xl gap-x-10 gap-y-3 px-6 text-center sm:grid-cols-3"
            style={{ top: layout.y + layout.size * 0.32 }}
            initial={false}
            animate={showDetails ? 'show' : 'hide'}
            transition={{ staggerChildren: 0.18 }}
          >
            {facts.map((f) => (
              <motion.li
                key={f.label}
                variants={{ hide: { opacity: 0, y: 14, filter: 'blur(6px)' }, show: { opacity: 1, y: 0, filter: 'blur(0px)' } }}
                transition={{ duration: 0.9, ease: SOFT }}
              >
                <span className="block text-xs text-muted">{f.label}</span>
                <span className="mt-0.5 block text-sm text-cream sm:text-base">{f.text}</span>
              </motion.li>
            ))}
          </motion.ul>
        )}

        <div className="absolute inset-x-0 bottom-0">
          <div className="container-x flex items-end justify-between pb-5 text-sm">
            <p className="max-w-[28ch] text-cream-2 transition-opacity duration-700 [@media(max-height:640px)]:hidden" style={{ opacity: showDetails ? 1 : 0 }}>
              {profile.tagline}
            </p>
            <p className="tabular-nums text-muted" aria-live="off">
              {String(progress).padStart(3, '0')}
            </p>
          </div>
          <div className="h-px w-full bg-line" aria-hidden="true">
            <div className="h-full bg-cream" style={{ width: `${progress}%` }} />
          </div>
        </div>
      </div>

      {!leaving && (
        <button
          ref={skip}
          type="button"
          onClick={() => done.current()}
          className="absolute right-4 top-4 z-10 inline-flex min-h-11 items-center gap-2 rounded-full border border-line px-4 py-2 text-sm text-cream-2 transition-colors hover:border-cream hover:text-cream cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cream sm:right-8 sm:top-6"
        >
          Skip intro
          <svg viewBox="0 0 24 24" className="size-3.5" fill="currentColor" aria-hidden="true"><path d="M5 5v14l9-7zM15 5h3v14h-3z" /></svg>
        </button>
      )}
    </div>
  )
}
