import { useState } from 'react'
import { AnimatePresence, motion, useMotionValueEvent, useScroll, useSpring } from 'motion/react'
import { scrollToTarget } from '../lib/scroll'
import { spring, useMotionPref } from '../lib/motion'

/**
 * Floating "back to top" button. It appears once you're a screen down and scrolling back up (or at the end), and a ring around it
 * fills with how far through the page you are.
 */
export function BackToTop() {
  const { reduced } = useMotionPref()
  const { scrollY, scrollYProgress } = useScroll()
  const ring = useSpring(scrollYProgress, { stiffness: 140, damping: 26 })
  const [show, setShow] = useState(false)
  // only while heading back up (or at the very end), so it never sits over content you're reading
  useMotionValueEvent(scrollY, 'change', (y) => {
    const prev = scrollY.getPrevious() ?? y
    const atEnd = y + window.innerHeight >= document.documentElement.scrollHeight - 40
    if (y < window.innerHeight * 0.9) setShow(false)
    else if (atEnd || y < prev - 4) setShow(true)
    else if (y > prev + 4) setShow(false)
  })

  return (
    <AnimatePresence>
      {show && (
        <motion.button
          type="button"
          onClick={() => scrollToTarget(0)}
          className="group fixed bottom-4 right-4 z-[55] grid size-11 sm:bottom-5 sm:right-5 sm:size-12 cursor-pointer place-items-center rounded-full bg-ink-2/80 text-cream shadow-[0_12px_30px_-12px_rgba(0,0,0,0.6)] ring-1 ring-line backdrop-blur-md md:bottom-8 md:right-8"
          initial={reduced ? { opacity: 0 } : { opacity: 0, scale: 0.6, y: 20 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={reduced ? { opacity: 0 } : { opacity: 0, scale: 0.6, y: 20 }}
          whileHover={reduced ? undefined : { y: -3 }}
          whileTap={{ scale: 0.92 }}
          transition={spring}
          aria-label="Back to top"
        >
          <svg viewBox="0 0 48 48" className="absolute inset-0 size-full -rotate-90" aria-hidden="true">
            <circle cx="24" cy="24" r="21" fill="none" stroke="currentColor" strokeOpacity="0.12" strokeWidth="2" />
            <motion.circle cx="24" cy="24" r="21" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" style={{ pathLength: ring }} />
          </svg>
          <svg viewBox="0 0 24 24" className="size-4 transition-transform duration-300 group-hover:-translate-y-0.5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M12 19V5M5 12l7-7 7 7" />
          </svg>
        </motion.button>
      )}
    </AnimatePresence>
  )
}
