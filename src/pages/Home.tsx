import { useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { SMOOTH, spring, useMotionPref } from '../lib/motion'
import { profile, facts } from '../content/profile'
import { FocusCards } from '../components/FocusCards'
import { Journey } from '../components/Journey'
import { Tilt3D } from '../components/HeroStage'
import { HeroShowcase } from '../components/HeroShowcase'
import { AboutSection } from '../components/AboutSection'
import { Heading } from '../components/Heading'
import { SkillsSection } from '../components/sections/Skills'
import { ProjectsSection } from '../components/sections/Projects'
import { HackathonsSection } from '../components/sections/Hackathons'
import { CertificatesSection } from '../components/sections/Certificates'
import { ContactSection } from '../components/sections/Contact'
import { DirectionSection } from '../components/sections/Direction'
import { DoorsSection } from '../components/sections/Doors'
import { EducationSection, ExperienceSection, AchievementsSection, BlogSection } from '../components/sections/Records'
import { ButtonLink, IconLink, GitHubIcon, LinkedInIcon, ArrowIcon } from '../components/ui'

const roles = ['machine learning', 'full-stack apps', 'intelligent systems']

/** Cycles through focus areas (click to skip ahead); holds on the first one when motion is reduced. */
function RoleRotator() {
  const { reduced } = useMotionPref()
  const [i, setI] = useState(0)
  useEffect(() => {
    if (reduced) return
    const t = window.setTimeout(() => setI((n) => (n + 1) % roles.length), 2600)
    return () => window.clearTimeout(t)
  }, [reduced, i])
  return (
    <button
      type="button"
      onClick={() => setI((n) => (n + 1) % roles.length)}
      className="relative inline-grid cursor-pointer overflow-hidden justify-items-start shadow-none hover:shadow-none"
      aria-label={`Building ${roles[i]} — show next`}
      title="Click for the next one"
    >
      <span className="invisible col-start-1 row-start-1" aria-hidden="true">intelligent systems</span>
      <AnimatePresence mode="wait" initial={false}>
        <motion.span
          key={roles[i]}
          className="col-start-1 row-start-1 bg-gradient-to-r from-accent to-leaf bg-clip-text text-transparent"
          initial={{ y: '100%', opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: '-100%', opacity: 0 }}
          transition={{ duration: 0.45, ease: [0.2, 0.8, 0.2, 1] }}
        >
          {roles[i]}
        </motion.span>
      </AnimatePresence>
      {/* timer underline */}
      {!reduced && (
        <motion.span key={i} className="col-start-1 row-start-1 h-px w-24 self-end origin-left bg-cream/40" initial={{ scaleX: 0 }} animate={{ scaleX: 1 }} transition={{ duration: 2.6, ease: 'linear' }} aria-hidden="true" />
      )}
    </button>
  )
}

/** One letter of the name: hop and flip on hover, and can be dragged and flung — it springs home. */
function NameLetter({ ch, muted }: { ch: string; muted: boolean }) {
  const { reduced } = useMotionPref()
  const [hops, setHops] = useState(0)
  return (
    <motion.span
      className={`inline-block cursor-grab active:cursor-grabbing ${muted ? 'text-muted' : 'text-cream'}`}
      variants={{
        hidden: { y: '105%', opacity: 0 },
        show: { y: '0%', opacity: 1, transition: { duration: 1.1, ease: SMOOTH } },
      }}
      drag={!reduced}
      dragSnapToOrigin
      dragElastic={0.6}
      dragTransition={{ bounceStiffness: 300, bounceDamping: 14 }}
      whileDrag={{ scale: 1.15, rotate: -8 }}
      onHoverStart={() => !reduced && setHops((h) => h + 1)}
    >
      <motion.span key={hops} className="inline-block" initial={false} animate={hops ? { y: [0, '-18%', 0], rotateX: [0, 360] } : undefined} transition={{ duration: 0.6, ease: SMOOTH }}>
        {ch === ' ' ? ' ' : ch}
      </motion.span>
    </motion.span>
  )
}

/**
 * Dot grid that brightens in a soft circle around the cursor. The cursor position goes
 * straight into CSS variables (once per frame), so moving the mouse never re-renders React.
 */
function CursorGrid() {
  const { reduced } = useMotionPref()
  const el = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (reduced) return
    let raf = 0
    let x = -999
    let y = -999
    const paint = () => {
      raf = 0
      const d = el.current
      if (!d) return
      d.style.setProperty('--gx', `${x}px`)
      d.style.setProperty('--gy', `${y}px`)
      d.style.opacity = y < 0 ? '0' : '1'
    }
    const on = (e: PointerEvent) => {
      if (e.pointerType === 'touch') return
      const r = el.current?.getBoundingClientRect()
      if (!r) return
      x = e.clientX - r.left
      y = e.clientY - r.top > r.height ? -999 : e.clientY - r.top
      if (!raf) raf = requestAnimationFrame(paint)
    }
    window.addEventListener('pointermove', on, { passive: true })
    return () => {
      window.removeEventListener('pointermove', on)
      cancelAnimationFrame(raf)
    }
  }, [reduced])
  if (reduced) return null
  const mask = 'radial-gradient(240px circle at var(--gx, -999px) var(--gy, -999px), black 0%, transparent 100%)'
  return (
    <div
      ref={el}
      className="pointer-events-none absolute inset-0 opacity-0 transition-opacity duration-500"
      style={{
        backgroundImage: 'radial-gradient(color-mix(in srgb, var(--color-cream) 35%, transparent) 1px, transparent 1.3px)',
        backgroundSize: '18px 18px',
        maskImage: mask,
        WebkitMaskImage: mask,
      }}
      aria-hidden="true"
    />
  )
}

const ease = SMOOTH
const rise = (delay: number) => ({ initial: { opacity: 0, y: 24 }, animate: { opacity: 1, y: 0 }, transition: { duration: 1, delay, ease } })

function Hero() {
  return (
    <section id="home" aria-labelledby="hero-title" className="relative flex min-h-[100svh] flex-col justify-center overflow-hidden pb-16 pt-28 md:pt-32">
      <div className="glow-accent pointer-events-none absolute -left-40 top-1/4 size-[32rem] rounded-full opacity-60 blur-3xl" aria-hidden="true" />
      <CursorGrid />

      <div className="container-x relative grid items-center gap-16 lg:grid-cols-[1.05fr_1fr] lg:gap-12">
        {/* Left: identity and calls to action */}
        <div className="min-w-0 text-center lg:text-left">
          <motion.p {...rise(0)} className="inline-flex items-center gap-2 rounded-full border border-line bg-ink-2/70 px-3 py-1.5 font-mono text-[11px] text-cream-2 backdrop-blur">
            <span className="size-1.5 rounded-full bg-leaf shadow-[0_0_8px_rgba(212,212,212,0.9)]" aria-hidden="true" />
            B.Tech CSE (AI &amp; ML) · SRM IST Ramapuram
          </motion.p>

          <motion.p {...rise(0.1)} className="mt-8 font-mono text-xs uppercase tracking-[0.3em] text-muted">
            <span className="text-accent">&gt;</span> Hello, I’m
          </motion.p>
          <Tilt3D className="mt-3" max={5}>
            <motion.h1
              id="hero-title"
              className="whitespace-nowrap font-display [text-shadow:none] text-[clamp(2.6rem,8vw,5.25rem)] font-bold leading-[0.95] tracking-tight"
              aria-label={profile.name}
              initial="hidden"
              animate="show"
              transition={{ staggerChildren: 0.045, delayChildren: 0.25 }}
            >
              {/* Each letter glides up from behind a mask and comes into focus. */}
              {`${profile.shortName} M`.split('').map((ch, i) => (
                <span key={i} className="inline-block pb-[0.08em] align-bottom [perspective:600px]" aria-hidden="true">
                  <NameLetter ch={ch} muted={ch === 'M' && i > 0} />
                </span>
              ))}
            </motion.h1>
            <motion.span
              className="mx-auto mt-3 block h-px w-full max-w-md origin-left bg-cream/60 lg:mx-0"
              initial={{ scaleX: 0 }}
              animate={{ scaleX: 1 }}
              transition={{ duration: 1.4, delay: 0.9, ease: SMOOTH }}
              aria-hidden="true"
            />
          </Tilt3D>

          <motion.p {...rise(0.3)} className="mt-6 font-display text-xl font-medium text-cream sm:text-2xl">
            AI/ML engineering student{' '}
            <span className="mt-1 flex flex-wrap items-baseline justify-center gap-x-2 lg:justify-start">
              building <RoleRotator />
            </span>
          </motion.p>
          <motion.p {...rise(0.45)} className="mx-auto mt-5 max-w-xl text-base leading-relaxed text-cream-2 sm:text-lg lg:mx-0">
            {profile.intro}
          </motion.p>

          {/* action tray: one glass surface holding the primary, secondary and social actions */}
          <motion.div {...rise(0.6)} className="glass mx-auto mt-9 flex w-fit max-w-full flex-wrap items-center justify-center gap-2 rounded-[var(--radius-xl)] p-2 sm:gap-3 lg:mx-0 lg:justify-start">
            <ButtonLink to="#projects" variant="accent">
              View Projects <ArrowIcon />
            </ButtonLink>
            <ButtonLink to="#contact" variant="ghost">
              Contact Me
            </ButtonLink>
            {profile.resumeUrl && (
              <ButtonLink to={profile.resumeUrl} variant="ghost">
                Download Resume
              </ButtonLink>
            )}
            <span className="mx-1 hidden h-6 w-px bg-line sm:block" aria-hidden="true" />
            <IconLink href={profile.links.github} label="GitHub profile (opens in new tab)">
              <GitHubIcon />
            </IconLink>
            <IconLink href={profile.links.linkedin} label="LinkedIn profile (opens in new tab)">
              <LinkedInIcon />
            </IconLink>
          </motion.div>

          <motion.dl
            className="mt-14 grid grid-cols-2 gap-x-4 gap-y-6 md:grid-cols-4 lg:mt-12 lg:grid-cols-2"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.8, duration: 0.6 }}
          >
            {facts.map((f) => (
              <motion.div
                key={f.label}
                className="group relative overflow-hidden rounded-r-xl border-l-2 border-accent/40 py-1 pl-4 text-left transition-colors hover:border-cream"
                whileHover={{ x: 6 }}
                transition={spring}
              >
                <span className="pointer-events-none absolute inset-0 origin-left scale-x-0 bg-ink-3/70 transition-transform duration-500 [transition-timing-function:cubic-bezier(0.22,1,0.36,1)] group-hover:scale-x-100" aria-hidden="true" />
                <dt className="relative font-mono text-[10px] uppercase tracking-[0.18em] text-muted">{f.label}</dt>
                <dd className="relative mt-1 font-display text-sm font-semibold text-cream sm:text-base">{f.value}</dd>
              </motion.div>
            ))}
          </motion.dl>
        </div>

        {/* Right: real project screens */}
        <motion.div
          className="min-w-0 pb-12"
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.9, delay: 0.25, ease }}
        >
          <HeroShowcase />
        </motion.div>
      </div>

      {/* scroll cue */}
      <motion.a
        href="#about"
        className="group absolute bottom-6 left-1/2 hidden -translate-x-1/2 flex-col items-center gap-2 bg-none font-mono text-[10px] uppercase tracking-[0.2em] text-muted hover:text-cream md:flex"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 1.6 }}
        aria-label="Scroll to About"
      >
        <span className="relative flex h-9 w-5 justify-center rounded-full border border-current pt-1.5">
          <motion.span className="size-1 rounded-full bg-current" animate={{ y: [0, 12, 0], opacity: [1, 0.2, 1] }} transition={{ duration: 1.8, repeat: Infinity, ease: 'easeInOut' }} />
        </span>
        Scroll
      </motion.a>
    </section>
  )
}

function Focus() {
  return (
    <section id="focus" aria-labelledby="focus-title" className="relative py-24 md:py-32">
      <div className="container-x">
        <Heading pill="Knowledge map" title="Current focus" id="focus-title">
          Four areas I’m working on, each tied to a real project or certificate. Pick one to inspect.
        </Heading>
        <FocusCards />
      </div>
    </section>
  )
}

function JourneySection() {
  return (
    <section id="journey" aria-labelledby="journey-title" className="relative py-24 md:py-32">
      <div className="container-x">
        <Heading pill="Constellation · real milestones" title="Learning journey" id="journey-title">
          Each star is a project or a completed programme. Undated project milestones say so.
        </Heading>
        <Journey />
      </div>
    </section>
  )
}

export default function Home() {
  return (
    <>
      <Hero />
      <DoorsSection />
      <AboutSection />
      <Focus />
      <SkillsSection />
      <ProjectsSection />
      <HackathonsSection />
      <CertificatesSection />
      <JourneySection />
      <DirectionSection />
      <ExperienceSection />
      <AchievementsSection />
      <EducationSection />
      <BlogSection />
      <ContactSection />
    </>
  )
}
