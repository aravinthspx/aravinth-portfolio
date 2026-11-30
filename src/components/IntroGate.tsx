import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { AnimatePresence, motion, usePresence } from 'motion/react'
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
const SETTLE_MAX = 700 // longest we wait for the site underneath to finish mounting before the zoom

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
  { label: 'Building', text: 'Agri-Yield Pro, SITTO, Aravinth OS' },
]

/** Where the name sits on screen; shared by the particle canvas and the zoom. */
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
const cssVar = (name: string, fallback: string) => getComputedStyle(document.documentElement).getPropertyValue(name).trim() || fallback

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

  // Only rasterise the strip the name occupies (not the whole screen) so the first frame comes quickly.
  const left = Math.max(0, x - 8)
  const top = Math.max(0, Math.round(y - size * 1.1))
  const bw = Math.min(w - left, Math.ceil(tw) + 16)
  const bh = Math.min(h - top, Math.ceil(size * 1.5))
  c.width = bw
  c.height = bh
  ctx.font = font
  ctx.fillStyle = '#fff'
  ctx.fillText(name, x - left, y - top)
  const data = ctx.getImageData(0, 0, bw, bh).data
  const filled = (px: number, py: number) => {
    const lx = px - left
    const ly = py - top
    return lx >= 0 && ly >= 0 && lx < bw && ly < bh && data[(ly * bw + lx) * 4 + 3] > 128
  }

  // denser for bigger type, but capped so slow phones stay smooth
  let gap = Math.max(3, Math.round(size / 40))
  let points: { x: number; y: number }[] = []
  for (;;) {
    points = []
    for (let py = top; py < top + bh; py += gap)
      for (let px = x; px < x + tw; px += gap) if (filled(px, py)) points.push({ x: px, y: py })
    if (points.length <= 2200) break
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
 *
 * Performance: everything per-frame is drawn on canvas or written straight to the DOM through refs.
 * React renders only at the few phase changes, and only transform / opacity are animated in CSS.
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
  const [details, setDetails] = useState(false)
  const canvas = useRef<HTMLCanvasElement>(null)
  const zoomCanvas = useRef<HTMLCanvasElement>(null)
  const counter = useRef<HTMLParagraphElement>(null)
  const bar = useRef<HTMLDivElement>(null)
  const solid = useRef(0) // how solid the name is when the exit starts (0 dots .. 1 letters)
  const leavingRef = useRef(false)
  const skip = useRef<HTMLButtonElement>(null)
  const done = useRef(onEnter)
  useEffect(() => {
    done.current = onEnter
  }, [onEnter])
  const leaving = !isPresent
  leavingRef.current = leaving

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

  // particles + counter + progress bar, all in one rAF loop with no React renders per frame
  useEffect(() => {
    if (!layout || !canvas.current) return
    const cv = canvas.current
    const dpr = Math.min(2, window.devicePixelRatio || 1)
    cv.width = Math.round(layout.w * dpr)
    cv.height = Math.round(layout.h * dpr)
    const ctx = cv.getContext('2d', { alpha: true })!
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    const color = cssVar('--color-cream', '#f4f4f3')
    const rand = (a: number, b: number) => a + Math.random() * (b - a)
    const { w, h } = layout
    const span = w - 2 * layout.x || 1
    const n = layout.points.length + 140
    // flat typed arrays: no per-frame allocation, cache-friendly loop
    const X0 = new Float32Array(n), Y0 = new Float32Array(n), VX = new Float32Array(n), VY = new Float32Array(n)
    const TX = new Float32Array(n), TY = new Float32Array(n), D = new Float32Array(n), A = new Float32Array(n), PH = new Float32Array(n)
    const targets = layout.points.length
    for (let i = 0; i < n; i++) {
      X0[i] = rand(-40, w + 40)
      Y0[i] = rand(-40, h + 40)
      VX[i] = rand(-0.018, 0.018)
      VY[i] = rand(-0.014, 0.01)
      A[i] = rand(0.25, 0.9)
      PH[i] = rand(0, Math.PI * 2)
      if (i < targets) {
        TX[i] = layout.points[i].x
        TY[i] = layout.points[i].y
        D[i] = GATHER_AT + ((TX[i] - layout.x) / span) * 900 + rand(0, 350)
      }
    }
    ctx.fillStyle = color
    ctx.font = layout.font

    const start = performance.now()
    let raf = 0
    let finished = false
    let shownPct = -1
    let shownDetails = false
    const frame = (now: number) => {
      if (leavingRef.current) return // the exit takes over; stop drawing dots underneath it
      const e = now - start
      ctx.clearRect(0, 0, w, h)
      const q = easeSine(clamp01((e - SOLID_AT) / SOLID_MS))
      solid.current = q
      const fadeIn = Math.min(1, e / 600)
      const dotBase = layout.dot * 0.8
      for (let i = 0; i < n; i++) {
        let x = X0[i] + VX[i] * e
        let y = Y0[i] + VY[i] * e
        let a = A[i] * fadeIn
        let s = dotBase
        if (i < targets) {
          if (q >= 1) continue // letters are solid now; their dots are gone
          if (e > D[i]) {
            const k = easeInOut(Math.min(1, (e - D[i]) / GATHER_MS))
            const jitter = k === 1 ? Math.sin(e / 420 + PH[i]) * 0.35 : 0
            x += (TX[i] - x) * k + jitter
            y += (TY[i] - y) * k
            a += (1 - a) * k
            s = layout.dot * (0.8 + 0.2 * k)
          }
          a *= 1 - q
        } else {
          a *= (0.45 + 0.35 * Math.sin(e / 700 + PH[i])) * (1 - q * 0.5)
        }
        if (a <= 0.01) continue
        ctx.globalAlpha = a
        ctx.fillRect(x - s / 2, y - s / 2, s, s)
      }
      if (q > 0) {
        ctx.globalAlpha = q
        ctx.fillText(profile.name, layout.x, layout.y)
      }
      ctx.globalAlpha = 1

      // counter + bar: write to the DOM directly, and only when the number changes
      const pct = Math.min(100, Math.floor((e / REEL_MS) * 100))
      if (pct !== shownPct) {
        shownPct = pct
        if (counter.current) counter.current.textContent = String(pct).padStart(3, '0')
        if (bar.current) bar.current.style.transform = `scaleX(${pct / 100})`
      }
      if (!shownDetails && e >= DETAILS_AT) {
        shownDetails = true
        setDetails(true) // one render for the whole reel
      }
      if (e >= REEL_MS && !finished) {
        finished = true
        done.current()
      }
      raf = requestAnimationFrame(frame)
    }
    raf = requestAnimationFrame(frame)
    return () => cancelAnimationFrame(raf)
  }, [layout])

  // exit: fly through the "M", drawn on a canvas (cheap per frame, unlike an animated SVG mask)
  useLayoutEffect(() => {
    if (isPresent) return
    const cv = zoomCanvas.current
    if (!layout || !cv) {
      safeToRemove?.()
      return
    }
    const { w, h, ox, oy, font, x, y } = layout
    const dpr = Math.min(1.5, window.devicePixelRatio || 1)
    cv.width = Math.round(w * dpr)
    cv.height = Math.round(h * dpr)
    const ctx = cv.getContext('2d')!
    const ink = cssVar('--color-ink', '#0b0b0a')
    const cream = cssVar('--color-cream', '#f4f4f3')
    const q0 = solid.current
    const MAX = Math.log(260)
    ctx.font = font

    const draw = (v: number) => {
      // 1. solid letters turn into windows onto the site (first 40%)
      const reveal = easeSine(clamp01(v / 0.4))
      // 2. the fly-through: exponential scale reads as a constant forward speed; eased at both ends
      const s = Math.exp(MAX * easeInOut(clamp01((v - 0.12) / 0.88)))
      // 3. the sheet itself fades over the last stretch, so the hand-off never pops
      const sheet = 1 - easeSine(clamp01((v - 0.68) / 0.32))

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      ctx.globalCompositeOperation = 'source-over'
      ctx.globalAlpha = 1
      ctx.clearRect(0, 0, w, h)
      if (sheet <= 0.002) return
      ctx.globalAlpha = sheet
      ctx.fillStyle = ink
      ctx.fillRect(0, 0, w, h)
      // punch the name out of the sheet, scaled about the "M"
      ctx.translate(ox, oy)
      ctx.scale(s, s)
      ctx.translate(-ox, -oy)
      ctx.globalCompositeOperation = 'destination-out'
      ctx.globalAlpha = 1
      ctx.fillText(profile.name, x, y)
      // the solid name, matching the particle canvas, fading to reveal the windows
      const fill = q0 * (1 - reveal)
      if (fill > 0.002) {
        ctx.globalCompositeOperation = 'source-over'
        ctx.globalAlpha = fill
        ctx.fillStyle = cream
        ctx.fillText(profile.name, x, y)
      }
    }
    draw(0) // before paint, so the hand-over from the solid sheet never flashes

    // The site mounts underneath on the first exit frames. Hold still until frames are steady again
    // (or SETTLE_MAX passes), then run the zoom on its own clock so a hitch never makes it jump.
    let raf = 0
    let last = performance.now()
    const t0 = last
    let steady = 0
    let zoomStart = 0
    const tick = (now: number) => {
      if (!zoomStart) {
        steady = now - last < 24 ? steady + 1 : 0
        last = now
        if (steady >= 4 || now - t0 > SETTLE_MAX) zoomStart = now
        raf = requestAnimationFrame(tick)
        return
      }
      const v = clamp01((now - zoomStart) / ZOOM_MS)
      draw(v)
      if (v < 1) raf = requestAnimationFrame(tick)
      else safeToRemove?.()
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [isPresent, layout, safeToRemove])

  const showDetails = details && !leaving

  return (
    <div role="dialog" aria-modal="true" aria-label={`${profile.name}, intro`} className="fixed inset-0 z-[70] overflow-hidden text-cream">
      {/* solid sheet while the reel plays; replaced by the zoom canvas on exit */}
      {!leaving && <div className="absolute inset-0 bg-ink" aria-hidden="true" />}
      {leaving && layout && <canvas ref={zoomCanvas} aria-hidden="true" className="absolute inset-0 size-full" />}

      <canvas
        ref={canvas}
        aria-hidden="true"
        className="absolute inset-0 size-full transition-opacity duration-500 will-change-[opacity]"
        style={{ opacity: leaving ? 0 : 1 }}
      />
      <h2 className="sr-only">{profile.name}</h2>

      {/* chrome: top bar, facts, counter. Fades out as the fly-through starts. */}
      <div
        className="pointer-events-none absolute inset-0 transition-[opacity,transform] duration-500 ease-out will-change-[opacity,transform]"
        style={{ opacity: leaving ? 0 : 1, transform: leaving ? 'scale(1.04)' : 'none' }}
      >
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
                variants={{ hide: { opacity: 0, y: 14 }, show: { opacity: 1, y: 0 } }}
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
            <p ref={counter} className="tabular-nums text-muted" aria-live="off">
              000
            </p>
          </div>
          <div className="h-px w-full bg-line" aria-hidden="true">
            <div ref={bar} className="h-full w-full origin-left bg-cream" style={{ transform: 'scaleX(0)' }} />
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
