/*
 * Page background: a night sky over the whole site.
 * 0. a deep wash that is darkest at the top and lifts slightly towards the bottom of the screen,
 * 1. a sparse, still star field (night theme only),
 * 2. the faint `.grain` overlay rendered in App.
 * Nothing here moves; the only animated scenery is the field in the hero.
 */

// Deterministic pseudo-random stars, so the sky is the same on every visit and render.
const STARS = Array.from({ length: 60 }, (_, i) => {
  const r = (n: number) => {
    const x = Math.sin(i * 12.9898 + n * 78.233) * 43758.5453
    return x - Math.floor(x)
  }
  return { x: r(1) * 100, y: r(2) * 70, s: r(3) < 0.12 ? 1.6 : r(3) < 0.5 ? 1.1 : 0.7, o: 0.15 + r(4) * 0.4 }
})

export function PageBackground() {
  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-0">
      <div className="absolute inset-0 bg-[linear-gradient(180deg,color-mix(in_srgb,var(--color-ink)_92%,black)_0%,var(--color-ink)_55%,color-mix(in_srgb,var(--color-ink)_90%,var(--color-field))_100%)]" />
      <svg className="night-only absolute inset-0 size-full" preserveAspectRatio="none">
        {STARS.map((s, i) => (
          <circle key={i} cx={`${s.x}%`} cy={`${s.y}%`} r={s.s} fill="var(--color-cream)" opacity={s.o} />
        ))}
      </svg>
    </div>
  )
}
