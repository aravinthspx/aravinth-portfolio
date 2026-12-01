import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react'
import { AnimatePresence, motion, useInView } from 'motion/react'
import { projects, type Project } from '../../content/projects'
import { Heading } from '../Heading'
import { ProjectCard } from '../ProjectCard'
import { ReposStrip } from './Repos'
import { spring, useMotionPref } from '../../lib/motion'

type Filter = 'All' | Project['filters'][number]

const CYCLE = 9 // seconds each project stays featured before the showcase moves on
const EASE = [0.22, 1, 0.36, 1] as const

/** Screenshots shown inside a showcase panel (the real ones only, never mockups). */
const shotsOf = (p: Project) => p.screens.flatMap((s) => (s.image ? [s.image] : [])).slice(0, 3)

export function ProjectsSection() {
  const { reduced } = useMotionPref()
  const [filter, setFilter] = useState<Filter>('All')
  const filters = useMemo<Filter[]>(() => ['All', ...Array.from(new Set(projects.flatMap((p) => p.filters)))], [])
  const shown = projects.filter((p) => filter === 'All' || p.filters.includes(filter))

  const [selected, setSelected] = useState(projects[0].slug)
  const [hovered, setHovered] = useState<string | null>(null)
  const [paused, setPaused] = useState(false)
  const [touched, setTouched] = useState(false) // once the visitor picks a project, stop auto-advancing
  const rail = useRef<HTMLDivElement>(null)
  const inView = useInView(rail, { amount: 0.4 })

  // keep the selection inside the current filter
  const active = shown.find((p) => p.slug === selected) ?? shown[0]
  const open = hovered ?? active?.slug
  const auto = !reduced && !touched && !paused && inView && shown.length > 1

  const go = (step: number) => {
    const i = shown.findIndex((p) => p.slug === active.slug)
    return shown[(i + step + shown.length) % shown.length]
  }

  const pick = (slug: string) => {
    setSelected(slug)
    setTouched(true)
  }

  const onKey = (e: KeyboardEvent) => {
    const step = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0
    if (!step) return
    e.preventDefault()
    const next = go(step)
    pick(next.slug)
    rail.current?.querySelector<HTMLButtonElement>(`[data-slug="${next.slug}"]`)?.focus()
  }

  useEffect(() => setHovered(null), [filter])

  return (
    <section id="projects" aria-labelledby="projects-title" className="relative py-24 md:py-32">
      <div className="container-x">
        <Heading pill="Projects showcase" title="Projects" id="projects-title">
          Team prototypes where I explored how data, interfaces and backend services come together.
        </Heading>

        <div role="group" aria-label="Filter projects" className="mb-10 flex flex-wrap justify-center gap-2">
          {filters.map((f) => {
            const count = f === 'All' ? projects.length : projects.filter((p) => p.filters.includes(f)).length
            const on = f === filter
            return (
              <motion.button
                key={f}
                type="button"
                aria-pressed={on}
                onClick={() => setFilter(f)}
                whileHover={{ y: -2 }}
                whileTap={{ scale: 0.95 }}
                transition={spring}
                className={`relative rounded-full border px-4 py-2 text-sm font-medium transition-colors cursor-pointer ${on ? 'border-accent/60 text-ink' : 'border-line text-cream-2 hover:border-cream-2/40 hover:text-cream'}`}
              >
                {on && <motion.span layoutId="project-filter" className="absolute inset-0 rounded-full bg-accent" transition={spring} aria-hidden="true" />}
                <span className="relative">
                  {f} <span className={on ? 'text-ink/70' : 'text-muted'}>· {count}</span>
                </span>
              </motion.button>
            )
          })}
        </div>

        {/* Showcase rail: every project side by side; hover to peek, click (or arrow keys) to feature it */}
        <div
          ref={rail}
          role="tablist"
          aria-label="Choose a project"
          aria-orientation="horizontal"
          onKeyDown={onKey}
          onMouseEnter={() => setPaused(true)}
          onMouseLeave={() => {
            setPaused(false)
            setHovered(null)
          }}
          onFocus={() => setPaused(true)}
          onBlur={(e) => !e.currentTarget.contains(e.relatedTarget as Node) && setPaused(false)}
          className="mb-8 flex flex-col gap-3 lg:h-[380px] lg:flex-row"
        >
          <AnimatePresence initial={false} mode="popLayout">
            {shown.map((p) => (
              <ShowcasePanel
                key={p.slug}
                project={p}
                number={projects.indexOf(p) + 1}
                expanded={open === p.slug}
                selected={active?.slug === p.slug}
                auto={auto && active?.slug === p.slug}
                reduced={reduced}
                onPeek={() => setHovered(p.slug)}
                onPick={() => pick(p.slug)}
                onCycleEnd={() => setSelected(go(1).slug)}
              />
            ))}
          </AnimatePresence>
        </div>

        {/* Featured project: the full card for whichever panel is selected */}
        <div id="project-feature" role="tabpanel" aria-labelledby={active ? `tab-${active.slug}` : undefined} className="relative">
          <AnimatePresence mode="wait" initial={false}>
            {active && (
              <motion.div
                key={active.slug}
                initial={reduced ? { opacity: 0 } : { opacity: 0, y: 24, filter: 'blur(6px)' }}
                animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
                exit={reduced ? { opacity: 0 } : { opacity: 0, y: -16, filter: 'blur(6px)' }}
                transition={{ duration: reduced ? 0.15 : 0.4, ease: EASE }}
              >
                <ProjectCard project={active} index={projects.indexOf(active)} />
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        <p className="mt-8 text-center text-sm text-muted" aria-live="polite">
          Showing {shown.length} of {projects.length} projects{filter !== 'All' ? ` · ${filter}` : ''}. More projects will be added here as they’re completed.
        </p>
        <ReposStrip />
      </div>
    </section>
  )
}

type PanelProps = {
  project: Project
  number: number
  expanded: boolean
  selected: boolean
  auto: boolean
  reduced: boolean
  onPeek: () => void
  onPick: () => void
  onCycleEnd: () => void
}

function ShowcasePanel({ project: p, number, expanded, selected, auto, reduced, onPeek, onPick, onCycleEnd }: PanelProps) {
  const shots = shotsOf(p)
  const t = reduced ? { duration: 0 } : { type: 'spring', stiffness: 170, damping: 26 } as const

  return (
    <motion.button
      layout={!reduced}
      type="button"
      role="tab"
      id={`tab-${p.slug}`}
      data-slug={p.slug}
      aria-selected={selected}
      aria-controls="project-feature"
      tabIndex={selected ? 0 : -1}
      onMouseEnter={onPeek}
      onClick={() => {
        onPick()
        // on phones the card sits below the rail: bring it into view
        if (window.matchMedia('(max-width: 1023px)').matches)
          document.getElementById('project-feature')?.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' })
      }}
      initial={{ opacity: 0, scale: 0.96 }}
      animate={{ opacity: 1, scale: 1, flexGrow: expanded ? 3.2 : 1 }}
      exit={{ opacity: 0, scale: 0.96 }}
      transition={{ ...t, opacity: { duration: 0.25 } }}
      style={{ flexBasis: 0 }}
      className={`group relative min-h-[96px] min-w-0 cursor-pointer overflow-hidden rounded-3xl border text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cream lg:min-h-0 ${
        selected ? 'border-cream/40' : 'border-line hover:border-cream-2/40'
      } ${expanded ? 'max-lg:min-h-[330px]' : ''} bg-ink-2`}
    >
      {/* screenshots: a fanned stack that spreads when the panel opens */}
      <span aria-hidden="true" className="absolute inset-0">
        {shots.map((s, i) => (
          <motion.img
            key={s.small}
            src={s.small}
            alt=""
            loading="lazy"
            decoding="async"
            className="absolute top-5 left-1/2 w-[58%] max-w-[420px] lg:w-[64%] rounded-xl border border-line object-cover shadow-2xl"
            style={{ aspectRatio: '16 / 9', zIndex: shots.length - i }}
            initial={false}
            animate={
              expanded
                ? { x: `calc(-56% + ${i * 40}px)`, y: i * 16, rotate: i * 3, scale: 1 - i * 0.06, opacity: 1 - i * 0.25 }
                : { x: '-50%', y: 24, rotate: 0, scale: 1.25, opacity: i === 0 ? 0.5 : 0 }
            }
            transition={reduced ? { duration: 0 } : { type: 'spring', stiffness: 140, damping: 22, delay: expanded ? i * 0.05 : 0 }}
          />
        ))}
        {/* shade so the text stays readable over the screenshots */}
        <span className="absolute inset-0 z-10 bg-gradient-to-t from-ink from-25% via-ink/70 via-50% to-transparent" />
        {/* closed panels dim so the open one leads */}
        <motion.span
          className="absolute inset-0 z-10 bg-ink"
          initial={false}
          animate={{ opacity: expanded ? 0 : 0.55 }}
          transition={{ duration: reduced ? 0 : 0.35 }}
        />
      </span>

      {/* label */}
      <span className="relative z-20 flex h-full flex-col justify-end gap-1 p-5 sm:p-6">
        <span className="flex items-center gap-3">
          <span className="font-mono text-[11px] uppercase tracking-wider text-muted">0{number}</span>
          {p.logo && <img src={p.logo} alt="" className="size-6 rounded-md object-contain" />}
          <span className="font-display text-xl font-bold tracking-tight text-cream sm:text-2xl">{p.name}</span>
          <motion.span
            aria-hidden="true"
            className={`ml-auto size-8 shrink-0 place-items-center rounded-full border border-line text-cream ${expanded ? "grid" : "grid lg:hidden"}`}
            animate={{ rotate: expanded ? 0 : -45, opacity: expanded ? 1 : 0.6 }}
            transition={reduced ? { duration: 0 } : spring}
          >
            →
          </motion.span>
        </span>
        <AnimatePresence initial={false}>
          {expanded && (
            <motion.span
              key="more"
              className="block overflow-hidden"
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ duration: reduced ? 0 : 0.3, ease: EASE }}
            >
              <span className="block text-sm text-cream-2">{p.type}</span>
              <span className="mt-3 flex flex-wrap gap-1.5">
                {p.stack.slice(0, 4).map((s) => (
                  <span key={s} className="rounded-full border border-line bg-ink/60 px-2.5 py-0.5 text-[11px] text-cream-2">
                    {s}
                  </span>
                ))}
              </span>
            </motion.span>
          )}
        </AnimatePresence>
      </span>

      {/* progress while the showcase auto-advances; "Featured" marker once chosen */}
      <span aria-hidden="true" className="absolute inset-x-0 bottom-0 z-20 h-[3px] bg-line/60">
        {selected &&
          (auto ? (
            <motion.span
              key="run"
              className="block h-full origin-left bg-cream"
              initial={{ scaleX: 0 }}
              animate={{ scaleX: 1 }}
              transition={{ duration: CYCLE, ease: 'linear' }}
              onAnimationComplete={onCycleEnd}
            />
          ) : (
            <motion.span key="still" layoutId={reduced ? undefined : 'showcase-bar'} className="block h-full bg-cream" />
          ))}
      </span>
    </motion.button>
  )
}
