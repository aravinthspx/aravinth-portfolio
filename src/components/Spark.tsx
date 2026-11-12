/**
 * The site's spark mark: a hand-drawn asterisk of uneven rays that turns slowly.
 * Decorative only (hidden from assistive tech); rotation stops with reduced motion.
 */
export function Spark({ className = 'size-3.5', spin = true }: { className?: string; spin?: boolean }) {
  // rays at slightly irregular angles and lengths, so it reads as drawn rather than geometric
  const rays = [
    [0, 11], [43, 9.5], [88, 11.5], [136, 9], [182, 11], [226, 10], [271, 11.5], [316, 9.5],
  ] as const
  return (
    <svg viewBox="-12 -12 24 24" className={`${className} shrink-0 text-accent ${spin ? 'animate-[spin_14s_linear_infinite] motion-reduce:animate-none' : ''}`} aria-hidden="true">
      {rays.map(([deg, len]) => {
        const a = (deg * Math.PI) / 180
        return <line key={deg} x1={Math.cos(a) * 2} y1={Math.sin(a) * 2} x2={Math.cos(a) * len} y2={Math.sin(a) * len} stroke="currentColor" strokeWidth={2.4} strokeLinecap="round" />
      })}
    </svg>
  )
}
