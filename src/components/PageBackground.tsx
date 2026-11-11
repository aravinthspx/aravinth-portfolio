/**
 * Static page background, four quiet layers:
 * 0. three very soft colour fields (indigo, mist, peach) for the glass to pick up,
 * 1. a soft grey glow at the top that fades into white,
 * 2. a very faint line grid (stronger every 4 cells) that fades out towards the edges,
 * 3. paper-like grain (the `.grain` overlay rendered in App).
 * Pure CSS: nothing animates, so it costs nothing to render.
 */
export function PageBackground() {
  const grid = [
    'linear-gradient(to right, color-mix(in srgb, var(--color-cream) 5%, transparent) 1px, transparent 1px)',
    'linear-gradient(to bottom, color-mix(in srgb, var(--color-cream) 5%, transparent) 1px, transparent 1px)',
    'linear-gradient(to right, color-mix(in srgb, var(--color-cream) 2.5%, transparent) 1px, transparent 1px)',
    'linear-gradient(to bottom, color-mix(in srgb, var(--color-cream) 2.5%, transparent) 1px, transparent 1px)',
  ].join(',')
  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-0">
      {/* low-contrast colour fields that give the glass surfaces something to refract */}
      <div className="absolute -right-[10%] -top-[15%] size-[55vmax] rounded-full bg-[radial-gradient(closest-side,rgba(67,56,202,0.10),transparent)]" />
      <div className="absolute -left-[15%] top-[25%] size-[50vmax] rounded-full bg-[radial-gradient(closest-side,rgba(148,178,230,0.16),transparent)]" />
      <div className="absolute -bottom-[20%] right-[10%] size-[45vmax] rounded-full bg-[radial-gradient(closest-side,rgba(245,214,186,0.18),transparent)]" />
      {/* soft glow from the top */}
      <div className="absolute inset-0 bg-[radial-gradient(80%_55%_at_50%_-5%,color-mix(in_srgb,var(--color-cream)_7.5%,transparent),color-mix(in_srgb,var(--color-cream)_2%,transparent)_45%,transparent_75%)]" />
      {/* faint grid, fading out from the top centre */}
      <div
        className="absolute inset-0 [mask-image:radial-gradient(90%_75%_at_50%_0%,black_25%,transparent_80%)]"
        style={{ backgroundImage: grid, backgroundSize: '112px 112px, 112px 112px, 28px 28px, 28px 28px', backgroundPosition: 'center top' }}
      />
    </div>
  )
}
