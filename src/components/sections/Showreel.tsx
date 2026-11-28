import { useRef, useState } from 'react'
import { motion, useScroll, useTransform } from 'motion/react'
import { Heading } from '../Heading'
import { SMOOTH, useMotionPref } from '../../lib/motion'

const SRC = '/videos/portfolio-walkthrough.mp4'

/**
 * A video walk-through of this portfolio. The frame opens up from a smaller rounded card to full
 * width as it scrolls into view; the video loads only its first frame until the visitor presses play.
 */
export function ShowreelSection() {
  const frame = useRef<HTMLDivElement>(null)
  const video = useRef<HTMLVideoElement>(null)
  const [started, setStarted] = useState(false)
  const { reduced: reduce } = useMotionPref()

  const { scrollYProgress } = useScroll({ target: frame, offset: ['start end', 'center center'] })
  const scale = useTransform(scrollYProgress, [0, 1], [0.86, 1])
  const radius = useTransform(scrollYProgress, [0, 1], [48, 24])

  const play = () => {
    setStarted(true)
    video.current?.play().catch(() => {})
  }

  return (
    <section id="showreel" aria-labelledby="showreel-title" className="relative py-24 md:py-32">
      <div className="container-x">
        <Heading pill="Showreel" title="This portfolio, in motion" id="showreel-title">
          A short video tour of the site you are on: how it moves, how it reads and what sits behind each section.
        </Heading>

        <motion.div
          ref={frame}
          style={reduce ? { borderRadius: 24 } : { scale, borderRadius: radius }}
          className="relative mx-auto overflow-hidden bg-black shadow-[0_40px_120px_-40px_rgb(0_0_0/0.55)] ring-1 ring-line"
        >
          <video
            ref={video}
            src={`${SRC}#t=0.5`}
            controls={started}
            playsInline
            controlsList="nodownload"
            onContextMenu={(e) => e.preventDefault()}
            preload="metadata"
            onPause={() => video.current?.ended && setStarted(false)}
            className="block aspect-video w-full bg-black"
            aria-label="Video walk-through of this portfolio"
          >
            Your browser can't play this video.
          </video>

          {!started && (
            <button
              type="button"
              onClick={play}
              className="group absolute inset-0 grid cursor-pointer place-items-center bg-[radial-gradient(ellipse_at_center,rgb(0_0_0/0.15),rgb(0_0_0/0.6))] text-white"
              aria-label="Play the portfolio walk-through video"
            >
              <span className="relative grid place-items-center">
                {!reduce && (
                  <motion.span
                    aria-hidden="true"
                    className="absolute size-24 rounded-full border border-white/60 md:size-32"
                    animate={{ scale: [1, 1.6], opacity: [0.7, 0] }}
                    transition={{ duration: 2.2, repeat: Infinity, ease: SMOOTH }}
                  />
                )}
                <span className="grid size-24 place-items-center rounded-full bg-white text-black shadow-2xl transition-transform duration-500 group-hover:scale-110 md:size-32">
                  <svg viewBox="0 0 24 24" className="ml-1 size-8 md:size-10" fill="currentColor" aria-hidden="true">
                    <path d="M8 5.5v13l11-6.5-11-6.5Z" />
                  </svg>
                </span>
              </span>
              <span className="absolute bottom-5 left-5 font-mono text-xs uppercase tracking-[0.2em] text-white/80 md:bottom-8 md:left-8">
                Play walk-through
              </span>
            </button>
          )}
        </motion.div>
      </div>
    </section>
  )
}
