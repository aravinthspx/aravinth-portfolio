import { useEffect, useState } from 'react'
import { motion, useMotionValue, useSpring } from 'motion/react'
import { useFinePointer } from '../lib/hooks'
import { useMotionPref } from '../lib/motion'

const INTERACTIVE = 'a, button, [role="button"], summary, label, input, select, textarea, [data-cursor]'

/**
 * Desktop-only cursor companion: a small dot that trails the pointer and swells into a ring over
 * anything clickable. The normal cursor stays visible; nothing here on touch or with reduced motion.
 */
export function CursorFollower() {
  const fine = useFinePointer()
  const { reduced } = useMotionPref()
  const x = useMotionValue(-100)
  const y = useMotionValue(-100)
  const sx = useSpring(x, { stiffness: 500, damping: 40, mass: 0.4 })
  const sy = useSpring(y, { stiffness: 500, damping: 40, mass: 0.4 })
  const [hot, setHot] = useState(false)
  const [down, setDown] = useState(false)
  const [seen, setSeen] = useState(false)

  const on = fine && !reduced

  // feed the pointer position to the hovered `.spot` card for its border spotlight
  useEffect(() => {
    if (!fine) return
    const spot = (e: PointerEvent) => {
      const el = (e.target as Element | null)?.closest?.('.spot') as HTMLElement | null
      if (!el) return
      const r = el.getBoundingClientRect()
      el.style.setProperty('--mx', `${e.clientX - r.left}px`)
      el.style.setProperty('--my', `${e.clientY - r.top}px`)
    }
    window.addEventListener('pointermove', spot, { passive: true })
    return () => window.removeEventListener('pointermove', spot)
  }, [fine])
  useEffect(() => {
    if (!on) return
    const move = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return
      x.set(e.clientX)
      y.set(e.clientY)
      setSeen(true)
      setHot(!!(e.target as Element | null)?.closest?.(INTERACTIVE))
    }
    const press = () => setDown(true)
    const release = () => setDown(false)
    const leave = () => setSeen(false)
    window.addEventListener('pointermove', move, { passive: true })
    window.addEventListener('pointerdown', press)
    window.addEventListener('pointerup', release)
    document.documentElement.addEventListener('pointerleave', leave)
    return () => {
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerdown', press)
      window.removeEventListener('pointerup', release)
      document.documentElement.removeEventListener('pointerleave', leave)
    }
  }, [on, x, y])

  if (!on) return null
  return (
    <motion.div
      className="pointer-events-none fixed left-0 top-0 z-[100] rounded-full border border-white bg-white mix-blend-difference"
      style={{ x: sx, y: sy, translateX: '-50%', translateY: '-50%' }}
      animate={{
        width: hot ? 44 : 8,
        height: hot ? 44 : 8,
        backgroundColor: hot ? 'rgba(255,255,255,0)' : 'rgba(255,255,255,1)',
        opacity: seen ? 1 : 0,
        scale: down ? 0.8 : 1,
      }}
      transition={{ type: 'spring', stiffness: 380, damping: 28 }}
      aria-hidden="true"
    />
  )
}
