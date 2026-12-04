import { useLayoutEffect, useRef, useState } from 'react'
import { motion, useMotionValue, useScroll, useSpring, useTransform, type MotionValue } from 'motion/react'
import { SMOOTH, useMotionPref } from '../lib/motion'
import { profile, facts } from '../content/profile'
import { FocusCards } from '../components/FocusCards'
import { Journey } from '../components/Journey'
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
import { ButtonLink, IconLink, GitHubIcon, LinkedInIcon } from '../components/ui'

/** One letter of the name: hops on hover, and can be dragged and flung — it springs home. */
function NameLetter({ ch, mx }: { ch: string; mx: MotionValue<number> }) {
  const { reduced } = useMotionPref()
  const [hops, setHops] = useState(0)
  // lift towards the cursor: letters near it rise and brighten, falling off with distance
  const ref = useRef<HTMLSpanElement>(null)
  const centre = useRef(0)
  useLayoutEffect(() => {
    const measure = () => {
      const r = ref.current?.getBoundingClientRect()
      if (r) centre.current = r.left + r.width / 2
    }
    measure()
    document.fonts?.ready.then(measure) // the display font can shift the letters once it loads
    window.addEventListener('resize', measure)
    return () => window.removeEventListener('resize', measure)
  }, [])
  const near = useTransform(mx, (x) => Math.max(0, 1 - Math.abs(x - centre.current) / 170))
  const lift = useSpring(useTransform(near, (n) => `${-n * 14}%`), { stiffness: 260, damping: 20 })
  // while the cursor is over the name, the letters away from it dim a little
  const fade = useTransform(mx, (x) => (x < -9000 ? 1 : 0.5 + Math.max(0, 1 - Math.abs(x - centre.current) / 170) * 0.5))
  return (
    <motion.span
      className="inline-block cursor-grab active:cursor-grabbing"
      variants={{
        hidden: { y: '105%', opacity: 0 },
        show: { y: '0%', opacity: 1, transition: { duration: 1.1, ease: SMOOTH } },
      }}
      drag={!reduced}
      dragSnapToOrigin
      dragElastic={0.6}
      dragTransition={{ bounceStiffness: 300, bounceDamping: 14 }}
      whileDrag={{ scale: 1.12, rotate: -6 }}
      onHoverStart={() => !reduced && setHops((h) => h + 1)}
    >
      <motion.span ref={ref} className="inline-block" style={reduced ? undefined : { y: lift, opacity: fade }}>
        <motion.span key={hops} className="inline-block" initial={false} animate={hops ? { y: [0, '-14%', 0] } : undefined} transition={{ duration: 0.5, ease: SMOOTH }}>
          {ch === ' ' ? ' ' : ch}
        </motion.span>
      </motion.span>
    </motion.span>
  )
}

/*
 * The hero's one big image: crop rows at night, running from the viewer to a horizon where a
 * single lamp glows. The rows draw themselves outward from the horizon once, on load.
 */
const ROWS = 30
const HORIZON_X = 820
function FieldRows() {
  const { reduced } = useMotionPref()
  const rows = Array.from({ length: ROWS + 1 }, (_, i) => -900 + (i * 3000) / ROWS)
  return (
    <svg
      className="pointer-events-none absolute inset-x-0 bottom-0 h-[26vh] min-h-48 w-full overflow-visible"
      viewBox="0 0 1200 320"
      preserveAspectRatio="xMidYMin slice"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="field-fade" x1="0" y1="0" x2="0" y2="320" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="var(--color-field)" stopOpacity="0" />
          <stop offset="0.35" stopColor="var(--color-field)" stopOpacity="0.35" />
          <stop offset="1" stopColor="var(--color-field)" stopOpacity="0.9" />
        </linearGradient>
        <radialGradient id="field-lamp" cx={HORIZON_X} cy="0" r="340" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="var(--color-lamp)" stopOpacity="0.7" />
          <stop offset="0.3" stopColor="var(--color-lamp)" stopOpacity="0.18" />
          <stop offset="1" stopColor="var(--color-lamp)" stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect x="0" y="-420" width="1200" height="840" fill="url(#field-lamp)" />
      <line x1="0" y1="0.5" x2="1200" y2="0.5" stroke="var(--color-field)" strokeOpacity="0.35" />
      <g stroke="url(#field-fade)" strokeWidth="2.5" strokeLinecap="round" fill="none">
        {rows.map((x, i) => (
          <motion.line
            key={i}
            x1={HORIZON_X}
            y1="0"
            x2={x}
            y2="320"
            initial={reduced ? false : { pathLength: 0 }}
            animate={{ pathLength: 1 }}
            transition={{ duration: 1.6, delay: 0.6 + Math.abs(i - ROWS / 2) * 0.03, ease: SMOOTH }}
          />
        ))}
      </g>
      <circle cx={HORIZON_X} cy="0" r="3.5" fill="var(--color-lamp)" />
    </svg>
  )
}

const ease = SMOOTH
const rise = (delay: number) => ({ initial: { opacity: 0, y: 18 }, animate: { opacity: 1, y: 0 }, transition: { duration: 0.9, delay, ease } })

/** "Scroll" cue at the foot of the hero: a mouse outline whose wheel rolls, gone once you scroll. */
function ScrollCue() {
  const { reduced } = useMotionPref()
  const { scrollY } = useScroll()
  const fade = useTransform(scrollY, [0, 120], [1, 0])
  return (
    <motion.div className="absolute bottom-6 left-1/2 z-[2] hidden -translate-x-1/2 md:block" style={{ opacity: fade }}>
      <motion.a
        href="#projects"
        className="flex flex-col items-center gap-2 font-mono text-[10px] uppercase tracking-[0.3em] text-muted transition-colors hover:text-cream"
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 1.4, duration: 0.8, ease }}
        aria-label="Scroll to the next section"
      >
        <span className="relative flex h-9 w-[22px] justify-center rounded-full border border-current pt-1.5" aria-hidden="true">
          <motion.span
            className="block h-2 w-[3px] rounded-full bg-current"
            animate={reduced ? undefined : { y: [0, 10, 0], opacity: [1, 0, 1] }}
            transition={{ duration: 1.8, repeat: Infinity, ease: 'easeInOut' }}
          />
        </span>
        Scroll
      </motion.a>
    </motion.div>
  )
}

function Hero() {
  const mx = useMotionValue(-9999)
  return (
    <section id="home" aria-labelledby="hero-title" className="relative flex min-h-[100svh] flex-col overflow-hidden pt-28 md:pt-32">
      <div className="container-x relative z-[1] grid flex-1 items-start gap-14 pb-[30vh] lg:grid-cols-[1.1fr_1fr] lg:gap-16">
        {/* Left: who, what, and how to get in touch */}
        <div className="min-w-0">
          <motion.h1
            id="hero-title"
            className="font-display text-[clamp(3.25rem,9vw,6.75rem)] font-normal leading-[0.92] tracking-[-0.035em] text-cream"
            aria-label={profile.name}
            onPointerMove={(e) => e.pointerType !== 'touch' && mx.set(e.clientX)}
            onPointerLeave={() => mx.set(-9999)}
            initial="hidden"
            animate="show"
            transition={{ staggerChildren: 0.04, delayChildren: 0.2 }}
          >
            {profile.name.split('').map((ch, i) => (
              <span key={i} className="inline-block overflow-hidden pb-[0.06em] align-bottom" aria-hidden="true">
                <NameLetter ch={ch} mx={mx} />
              </span>
            ))}
          </motion.h1>

          <motion.p {...rise(0.35)} className="mt-6 max-w-[22ch] font-display text-[clamp(1.6rem,3.4vw,2.5rem)] font-normal leading-[1.15] text-cream-2">
            builds models that help farmers and students make better decisions.
          </motion.p>

          <motion.p {...rise(0.5)} className="mt-6 max-w-[58ch] text-base leading-relaxed text-cream-2 sm:text-lg">
            {profile.intro}
          </motion.p>

          <motion.div {...rise(0.65)} className="mt-9 flex flex-wrap items-center gap-3">
            <ButtonLink to="#projects" variant="accent">
              See my projects
            </ButtonLink>
            <ButtonLink to="#contact" variant="ghost">
              Get in touch
            </ButtonLink>
            {profile.resumeUrl && (
              <ButtonLink to={profile.resumeUrl} variant="ghost">
                Download resume
              </ButtonLink>
            )}
            <span className="flex items-center gap-1 pl-1">
              <IconLink href={profile.links.github} label="GitHub profile (opens in new tab)">
                <GitHubIcon />
              </IconLink>
              <IconLink href={profile.links.linkedin} label="LinkedIn profile (opens in new tab)">
                <LinkedInIcon />
              </IconLink>
            </span>
          </motion.div>

          <motion.dl
            className="mt-12 grid max-w-xl grid-cols-2 gap-x-8 gap-y-5 border-t border-line pt-6"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.85, duration: 0.6 }}
          >
            {facts.map((f) => (
              <div key={f.label}>
                <dt className="text-sm text-muted">{f.label}</dt>
                <dd className="mt-0.5 text-base font-medium text-cream">{f.value}</dd>
              </div>
            ))}
          </motion.dl>
        </div>

        {/* Right: real project screens */}
        <motion.div className="min-w-0 lg:pt-4" initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.9, delay: 0.3, ease }}>
          <HeroShowcase />
        </motion.div>
      </div>

      <FieldRows />
      <ScrollCue />
      {/* the field fades into the night before the next section */}
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-24 bg-gradient-to-b from-transparent to-ink" aria-hidden="true" />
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
      {/* the work first: it is what most visitors came for */}
      <ProjectsSection />
      <DoorsSection />
      <AboutSection />
      <Focus />
      <SkillsSection />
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
